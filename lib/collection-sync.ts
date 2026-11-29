import {validateDeck,normalizeCreatedAt,rulesetOf,type Deck} from './deck';
import {folderName,emptyFolders,variationWouldCycle,type DeckFolder,type FolderCollection} from './folder-model';
import {guidelineCategory,validateGuideline,type GuidelineCategory} from './guidelines';
import {encodeGuideline,guidelineNodes} from './guideline-format';

// A multi-value register per collection item. Causal clocks, not wall-clock
// timestamps, decide whether an edit supersedes another edit. Concurrent deck
// edits are retained under stable conflict-copy IDs on every device.
export type Clock=Record<string,number>;
export type Version={id:string;clock:Clock;at:string;value:unknown};
export type SyncDocument={format:'absolver-pocket-sync';version:1;items:Record<string,Version[]>};
export type Snapshot=Record<string,unknown>;
export const MAX_SYNC_BYTES=4*1024*1024;
export const isId=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
export const emptySync=():SyncDocument=>({format:'absolver-pocket-sync',version:1,items:{}});
export const newSyncId=()=>crypto.randomUUID();
export function stable(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+stable(v)).join(',')+'}';
 return JSON.stringify(value);
}
function object(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid collection data.');
 return value as Record<string,unknown>;
}
function edition(value:unknown){if(value!=='standard'&&value!=='plus')throw new Error('Invalid collection edition.');return value;}
function validKey(key:string){const [kind,id,...extra]=key.split(':');return !extra.length&&(kind==='guide'?guidelineCategory(id):['deck','folder','place','link'].includes(kind)&&isId(id));}
function cleanValue(key:string,value:unknown):unknown{
 if(value===null)return null;
 const v=object(value),[kind,id]=key.split(':');
 if(kind==='deck')return {...validateDeck(v),createdAt:normalizeCreatedAt(v.createdAt)??'1970-01-01T00:00:00.000Z'};
 if(kind==='folder')return {id,name:folderName(v.name),ruleset:edition(v.ruleset)};
 if(kind==='place'){
  if(v.folderId!==null&&!isId(v.folderId))throw new Error('Invalid folder link.');
  return {folderId:v.folderId,ruleset:edition(v.ruleset)};
 }
 if(kind==='link'){
  if(!isId(v.parentId)||v.parentId===id)throw new Error('Invalid variation link.');
  return {parentId:v.parentId,ruleset:edition(v.ruleset)};
 }
 validateGuideline({category:id,body:v.body,revision:0});return {body:v.body};
}
export function parseSyncDocument(input:unknown):SyncDocument{
 const value=object(input);
 if(value.format!=='absolver-pocket-sync'||value.version!==1)throw new Error('This sync data needs a newer version of Absolver Pocket.');
 if(new TextEncoder().encode(JSON.stringify(input)).length>MAX_SYNC_BYTES)throw new Error('This collection is too large to sync. Export a backup and reduce its size.');
 const raw=object(value.items),items:Record<string,Version[]>={};
 if(Object.keys(raw).length>16000)throw new Error('This collection has too many items.');
 for(const [key,versions] of Object.entries(raw)){
  if(!validKey(key)||!Array.isArray(versions)||!versions.length||versions.length>64)throw new Error('Invalid collection history.');
  const seen=new Set<string>();
  items[key]=versions.map(v=>{
   const record=object(v),rawClock=object(record.clock),clock:Clock={};
   if(!isId(record.id)||seen.has(record.id)||!normalizeCreatedAt(record.at)||!Object.keys(rawClock).length||Object.keys(rawClock).length>256)throw new Error('Invalid collection revision.');
   seen.add(record.id);
   for(const [actor,n] of Object.entries(rawClock)){
    if(!isId(actor)||!Number.isSafeInteger(n)||(n as number)<1)throw new Error('Invalid collection history.');clock[actor]=n as number;
   }
   return {id:record.id,clock,at:record.at as string,value:cleanValue(key,record.value)};
  });
 }
 return {format:'absolver-pocket-sync',version:1,items};
}
const covers=(a:Clock,b:Clock)=>Object.entries(b).every(([actor,n])=>(a[actor]??0)>=n);
function mergeVersions(left:Version[],right:Version[]):Version[]{
 const unique=new Map<string,Version>();
 for(const version of [...left,...right]){
  const old=unique.get(version.id);
  if(old&&stable(old)!==stable(version))throw new Error('A collection revision is inconsistent. Keep your backup and try again.');
  unique.set(version.id,version);
 }
 const values=[...unique.values()];
 for(let i=0;i<values.length;i++)for(let j=i+1;j<values.length;j++)if(covers(values[i].clock,values[j].clock)&&covers(values[j].clock,values[i].clock))throw new Error('Conflicting collection history. Your local decks have not been replaced.');
 return values.filter(v=>!values.some(other=>other!==v&&covers(other.clock,v.clock))).sort((a,b)=>a.id.localeCompare(b.id));
}
function winner(versions:Version[]){
 // A deletion wins the original identity; a concurrent edited deck is kept
 // below as a conflict copy. Never revive an old deleted deck on reconnection.
 return versions.find(v=>v.value===null)??[...versions].sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id))[0];
}
export function mergeSync(...documents:SyncDocument[]):SyncDocument{
 const result=emptySync();
 for(const doc of documents)for(const [key,versions] of Object.entries(doc.items))result.items[key]=mergeVersions(result.items[key]??[],versions);
 // Give each losing live deck revision its own permanent identity. A deleted
 // or subsequently edited conflict copy is never recreated by an old replica.
 const copies:Record<string,Version[]>={};
 for(const [key,versions] of Object.entries(result.items)){
  if(!key.startsWith('deck:')||versions.length<2)continue;
  const primary=winner(versions);
  for(const version of versions){
   if(version===primary||version.value===null||stable(version.value)===stable(primary.value))continue;
   const copyKey='deck:'+version.id;
   if(result.items[copyKey])continue;
   const deck=version.value as Deck;
   copies[copyKey]=[{...version,value:{...deck,name:deck.name.slice(0,64)+' (conflict copy)'}}];
   for(const kind of ['place','link']){
    const source=result.items[kind+':'+key.slice(5)];
    if(source&&!result.items[kind+':'+version.id])copies[kind+':'+version.id]=source;
   }
  }
 }
 Object.assign(result.items,copies);return result;
}
export function recordChanges(doc:SyncDocument,before:Snapshot,after:Snapshot,actor:string):SyncDocument{
 const items={...doc.items};
 for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
  if(stable(before[key]??null)===stable(after[key]??null))continue;
  const versions=items[key]??[],clock:Clock={};
  for(const v of versions)for(const [id,n] of Object.entries(v.clock))clock[id]=Math.max(clock[id]??0,n);
  clock[actor]=(clock[actor]??0)+1;
  items[key]=[{id:newSyncId(),clock,at:new Date().toISOString(),value:after[key]??null}];
 }
 return mergeSync({...doc,items});
}
export function materialize(doc:SyncDocument){
 const decks:Deck[]=[],folders:FolderCollection=emptyFolders(),pages:Partial<Record<GuidelineCategory,{body:string;updatedAt:string|null}>>={};
 folders.variations={};folders.removedDecks={};
 for(const [key,versions] of Object.entries(doc.items).sort(([a],[b])=>a.localeCompare(b))){
  const [kind,id]=key.split(':'),version=winner(versions),value=version.value;
  if(kind==='deck'){
   if(value===null)folders.removedDecks[id]=null;
   else decks.push({...value as Deck,deviceId:id,updatedAt:version.at,localVersion:1,syncRevision:version.id,pendingSync:false});
  }
  if(kind==='folder'&&value!==null)folders.folders.push(value as DeckFolder);
  if(kind==='guide'){
   const bodies=[...new Set(versions.map(v=>(v.value as {body:string}|null)?.body??''))].filter(Boolean).sort();
   const body=bodies.length>1?encodeGuideline(bodies.flatMap((text,i)=>[...(i?[{tag:'div' as const,children:['— Conflicting notes kept —']}]:[]),...guidelineNodes(text)])):bodies[0]??'';
   validateGuideline({category:id,body,revision:0});pages[id as GuidelineCategory]={body,updatedAt:version.at};
  }
 }
 const byId=new Map(decks.map(d=>[d.deviceId!,d]));
 for(const [key,versions] of Object.entries(doc.items).sort(([a],[b])=>a.localeCompare(b))){
  const [kind,id]=key.split(':'),value=winner(versions).value,deck=byId.get(id);
  if(!value||!deck)continue;
  if(kind==='place'){
   const p=value as {folderId:string|null;ruleset:'standard'|'plus'};
   folders.placements[id]={folderId:folders.folders.find(f=>f.id===p.folderId&&f.ruleset===rulesetOf(deck))?.id??null,ruleset:rulesetOf(deck)};
  }
  if(kind==='link'){
   const link=value as {parentId:string;ruleset:'standard'|'plus'},parent=byId.get(link.parentId);
   if(parent&&rulesetOf(parent)===rulesetOf(deck)&&parent.weapon===deck.weapon&&!variationWouldCycle(folders,id,link.parentId))folders.variations![id]={parentId:link.parentId,ruleset:rulesetOf(deck)};
  }
 }
 return {decks,folders,pages};
}
