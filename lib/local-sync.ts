import {DEVICE_KEY,DEVICE_EVENT,readDeviceDecks} from './device-decks';
import {FOLDER_KEY,FOLDER_EVENT,readFolderCollection} from './device-folders';
import {GUIDELINES_KEY,GUIDELINES_EVENT,readPersonalGuidelines} from './device-guidelines';
import {validateDeck,normalizeCreatedAt} from './deck';
import {emptySync,isId,newSyncId,stable,parseSyncDocument,recordChanges,mergeSync,materialize,type Snapshot,type SyncDocument} from './collection-sync';

export const SYNC_KEY='absolver-pocket-sync-v1';
export const SYNC_EVENT='absolver-pocket-sync-changed';
type State={version:1;actor:string;doc:SyncDocument;baseline:Snapshot;lastSync:string|null;lastSyncedDoc:string|null;accountId:string|null};
export function readSyncState():State{
 const raw=localStorage.getItem(SYNC_KEY);
 if(!raw)return {version:1,actor:newSyncId(),doc:emptySync(),baseline:{},lastSync:null,lastSyncedDoc:null,accountId:null};
 const value=JSON.parse(raw) as State;
 if(value.version!==1||!isId(value.actor)||!value.baseline||typeof value.baseline!=='object')throw new Error('Could not read sync history. Export a backup before clearing any app data.');
 return {...value,doc:parseSyncDocument(value.doc)};
}
export function currentSnapshot():Snapshot{
 const result:Snapshot={},folders=readFolderCollection();
 for(const d of readDeviceDecks()){
  if(!isId(d.deviceId))throw new Error('A saved deck has an invalid identity. Export a backup before syncing.');
  result['deck:'+d.deviceId]={...validateDeck(d),createdAt:normalizeCreatedAt(d.createdAt)??'1970-01-01T00:00:00.000Z'};
 }
 for(const f of folders.folders)result['folder:'+f.id]=f;
 for(const [id,p] of Object.entries(folders.placements))result['place:'+id]=p;
 for(const [id,p] of Object.entries(folders.variations??{}))result['link:'+id]=p;
 for(const [category,note] of Object.entries(readPersonalGuidelines()))result['guide:'+category]={body:note.body};
 return result;
}
export function writeTransaction(values:Record<string,string>){
 const before=new Map(Object.keys(values).map(key=>[key,localStorage.getItem(key)]));
 try{for(const [key,value] of Object.entries(values))if(localStorage.getItem(key)!==value)localStorage.setItem(key,value);}
 catch(error){
  try{for(const [key,value] of before)if(localStorage.getItem(key)!==value){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}}
  catch{throw new Error('Storage became unavailable. Keep your backup and check Saved decks before retrying.');}
  throw new Error('Device storage is full or unavailable. Your collection was not replaced.',{cause:error});
 }
 for(const event of [DEVICE_EVENT,FOLDER_EVENT,GUIDELINES_EVENT,SYNC_EVENT])window.dispatchEvent(new Event(event));
}
export function captureLocalDocument():SyncDocument{
 const state=readSyncState(),baseline=currentSnapshot();
 const doc=recordChanges(state.doc,state.baseline,baseline,state.actor);
 // History is saved synchronously with the observed snapshot. Another tab can
 // capture later changes without sharing an in-memory clock or losing edits.
 if(stable(doc)!==stable(state.doc)||stable(baseline)!==stable(state.baseline)||!localStorage.getItem(SYNC_KEY)){
  localStorage.setItem(SYNC_KEY,JSON.stringify({...state,doc,baseline}));
  window.dispatchEvent(new Event(SYNC_EVENT));
 }
 return doc;
}
export function applySyncDocument(incoming:SyncDocument){
 const current=captureLocalDocument(),state=readSyncState(),doc=parseSyncDocument(mergeSync(current,parseSyncDocument(incoming)));
 const {decks,folders,pages}=materialize(doc);
 const old=readDeviceDecks(),oldIds=new Set(old.map(d=>d.deviceId)),oldById=new Map(old.map(d=>[d.deviceId,d]));
 const added=decks.filter(d=>!oldIds.has(d.deviceId)).length;
 const updated=decks.filter(d=>oldIds.has(d.deviceId)&&stable(validateDeck(d))!==stable(validateDeck(oldById.get(d.deviceId)!))).length;
 const conflicts=decks.filter(d=>!oldIds.has(d.deviceId)&&d.name.endsWith(' (conflict copy)')).length;
 const removed=old.filter(d=>!decks.some(next=>next.deviceId===d.deviceId)).length;
 const baseline:Snapshot={};
 for(const d of decks)baseline['deck:'+d.deviceId]={...validateDeck(d),createdAt:d.createdAt};
 for(const f of folders.folders)baseline['folder:'+f.id]=f;
 for(const [id,p] of Object.entries(folders.placements))baseline['place:'+id]=p;
 for(const [id,p] of Object.entries(folders.variations??{}))baseline['link:'+id]=p;
 for(const [category,note] of Object.entries(pages))baseline['guide:'+category]={body:note.body};
 writeTransaction({[DEVICE_KEY]:JSON.stringify(decks),[FOLDER_KEY]:JSON.stringify({version:1,collection:folders}),[GUIDELINES_KEY]:JSON.stringify({version:1,pages}),[SYNC_KEY]:JSON.stringify({...state,doc,baseline})});
 return {added,updated,conflicts,removed,unchanged:decks.length-added-updated};
}
export function markSynced(accountId:string,doc:SyncDocument){
 const state=readSyncState();
 localStorage.setItem(SYNC_KEY,JSON.stringify({...state,accountId,lastSync:new Date().toISOString(),lastSyncedDoc:stable(doc)}));
 window.dispatchEvent(new Event(SYNC_EVENT));
}
export function hasPendingChanges(){
 const state=readSyncState();return !state.lastSyncedDoc||stable(state.doc)!==state.lastSyncedDoc||stable(currentSnapshot())!==stable(state.baseline);
}
