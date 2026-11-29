import {validateDeck,normalizeCreatedAt,rulesetOf,type Deck,type Ruleset} from './deck';
import {DEVICE_KEY,DEVICE_EVENT,readDeviceDecks,saveOnDevice} from './device-decks';
import {FOLDER_KEY,FOLDER_EVENT,readFolderCollection,createFolder,moveDeckToFolder} from './device-folders';
import {folderName,folderForDeck} from './folder-model';
import {visibleCollectionDecks} from './collection-copy';
import {deckKey,linkDeckVariation} from './deck-variations';
import {GUIDELINES_KEY,GUIDELINES_EVENT,readPersonalGuidelines,savePersonalGuideline} from './device-guidelines';
import {guidelineCategory,validateGuideline,type GuidelineCategory} from './guidelines';
import {encodeGuideline,guidelineNodes} from './guideline-format';

export const MAX_BACKUP_BYTES=10*1024*1024;
type BackupFolder={name:string;ruleset:Ruleset};
type BackupDeck={deck:Deck;folder:string|null};
type BackupGuideline={category:GuidelineCategory;body:string};
export type DeckBackup={format:'absolver-pocket-collection';version:1;exportedAt:string;folders:BackupFolder[];decks:BackupDeck[];variations?:{deck:number;parent:number}[];guidelines?:BackupGuideline[]};
export function createDeckBackup():DeckBackup{
 const folders=readFolderCollection();
 const saved=visibleCollectionDecks(readDeviceDecks().filter(d=>!d.deleted)),indices=new Map(saved.map((d,i)=>[deckKey(d),i]));
 const variations=Object.entries(folders.variations??{}).flatMap(([id,link])=>{const deck=indices.get(id),parent=indices.get(link.parentId);return deck!==undefined&&parent!==undefined?[{deck,parent}]:[];});
 const guidelines=Object.entries(readPersonalGuidelines()).map(([category,note])=>({category:category as GuidelineCategory,body:note.body}));
 return {format:'absolver-pocket-collection',version:1,exportedAt:new Date().toISOString(),folders:folders.folders.map(f=>({name:f.name,ruleset:f.ruleset})),decks:saved.map(d=>({deck:{...validateDeck(d),createdAt:normalizeCreatedAt(d.createdAt)},folder:folderForDeck(folders,d)?.name??null})),...(variations.length?{variations}:{}),guidelines};
}
export function parseDeckBackup(text:string):DeckBackup{
 if(new TextEncoder().encode(text).length>MAX_BACKUP_BYTES)throw new Error('Choose a backup smaller than 10 MB.');
 let value;try{value=JSON.parse(text);}catch{throw new Error('This is not a valid JSON backup.');}
 if(value?.format!=='absolver-pocket-collection'||value.version!==1||!Array.isArray(value.decks)||!Array.isArray(value.folders))throw new Error('Choose a collection backup made with Export all decks. Use the builder’s Import for a single deck.');
 if(value.decks.length>2000||value.folders.length>1000)throw new Error('This backup has too many decks or folders.');
 const folders:BackupFolder[]=value.folders.map((f:BackupFolder)=>{
  if(!f||!['standard','plus'].includes(f.ruleset))throw new Error('Invalid folder edition.');
  return {name:folderName(f.name),ruleset:f.ruleset};
 });
 const decks:BackupDeck[]=value.decks.map((entry:BackupDeck)=>{
  const deck=validateDeck(entry?.deck),createdAt=normalizeCreatedAt(entry?.deck?.createdAt);
  const folder=entry.folder===null?null:folderName(entry.folder);
  if(folder&&!folders.some(f=>f.name===folder&&f.ruleset===rulesetOf(deck)))throw new Error('A deck refers to a missing folder.');
  return {deck:{...deck,...(createdAt?{createdAt}:{})},folder};
 });
 const variations:{deck:number;parent:number}[]=[];
 if(value.variations!==undefined){
  if(!Array.isArray(value.variations)||value.variations.length>decks.length)throw new Error('Invalid variation links in this backup.');
  const parents=new Map<number,number>();
  for(const link of value.variations){
   if(!link||!Number.isInteger(link.deck)||!Number.isInteger(link.parent)||!decks[link.deck]||!decks[link.parent]||parents.has(link.deck))throw new Error('Invalid variation link in this backup.');
   const child=decks[link.deck].deck,parent=decks[link.parent].deck;
   if(rulesetOf(child)!==rulesetOf(parent)||child.weapon!==parent.weapon)throw new Error('Variation links must use the same edition and weapon.');
   parents.set(link.deck,link.parent);variations.push({deck:link.deck,parent:link.parent});
  }
  for(const [child,parent] of parents){const seen=new Set([child]);let next:number|undefined=parent;while(next!==undefined){if(seen.has(next))throw new Error('Variation links cannot contain a loop.');seen.add(next);next=parents.get(next);}}
 }
 const guidelines:BackupGuideline[]=[];
 if(value.guidelines!==undefined){
  if(!Array.isArray(value.guidelines)||value.guidelines.length>6)throw new Error('Invalid guideline notes in this backup.');
  const seen=new Set<GuidelineCategory>();
  for(const note of value.guidelines){
   if(!note||!guidelineCategory(note.category)||seen.has(note.category))throw new Error('Invalid guideline category in this backup.');
   validateGuideline({category:note.category,body:note.body,revision:0});seen.add(note.category);
   guidelines.push({category:note.category,body:note.body});
  }
 }
 return {format:'absolver-pocket-collection',version:1,exportedAt:typeof value.exportedAt==='string'?value.exportedAt:'',folders,decks,...(variations.length?{variations}:{}),...(value.guidelines!==undefined?{guidelines}:{})};
}
// Validate everything before writing; imports add independent copies without
// copying internal identifiers or changing existing deck content.
export function importDeckBackup(backup:DeckBackup):number{
 const clean=parseDeckBackup(JSON.stringify(backup));
 // Preserve notes already on this device. Different imported notes are appended
 // with their rich formatting, and an old/empty backup cannot erase any notes.
 const existing=readPersonalGuidelines();
 const guidelines=(clean.guidelines??[]).filter(note=>note.body&&note.body!==existing[note.category]?.body).map(note=>{
  const old=existing[note.category]?.body;
  const body=old?encodeGuideline([...guidelineNodes(old),{tag:'div',children:[{tag:'br',children:[]}]},{tag:'div',children:['— Imported notes —']},...guidelineNodes(note.body)]):note.body;
  validateGuideline({category:note.category,body,revision:0});return {...note,body};
 });
 const before=new Map([DEVICE_KEY,FOLDER_KEY,GUIDELINES_KEY].map(key=>[key,localStorage.getItem(key)]));
 try{
  for(const f of clean.folders){
   if(!readFolderCollection().folders.some(old=>old.ruleset===f.ruleset&&old.name.toLocaleLowerCase()===f.name.toLocaleLowerCase()))createFolder(f.name,f.ruleset);
  }
  const imported:Deck[]=[];
  for(const entry of clean.decks){
   const local=saveOnDevice(entry.deck);
   imported.push(local);
   const folder=entry.folder?readFolderCollection().folders.find(f=>f.ruleset===rulesetOf(local)&&f.name.toLocaleLowerCase()===entry.folder!.toLocaleLowerCase()):null;
   if(folder)moveDeckToFolder(local,folder.id);
  }
  for(const link of clean.variations??[])linkDeckVariation(imported[link.deck],imported[link.parent]);
  for(const note of guidelines)savePersonalGuideline(note.category,note.body);
  return clean.decks.length;
 }catch(error){
  try{for(const [key,value] of before){if(value===null)localStorage.removeItem(key);else if(localStorage.getItem(key)!==value)localStorage.setItem(key,value);}}
  catch{throw new Error('Storage became unavailable during import. Some copies may have been added. Keep your backup file and check Saved decks before retrying.');}
  throw error;
 }finally{window.dispatchEvent(new Event(DEVICE_EVENT));window.dispatchEvent(new Event(FOLDER_EVENT));window.dispatchEvent(new Event(GUIDELINES_EVENT));}
}
