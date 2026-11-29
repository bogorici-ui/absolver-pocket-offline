import type { Deck, Ruleset } from './deck';
export const MAX_FOLDER_NAME=60;
export interface DeckFolder {id:string;name:string;ruleset:Ruleset}
export interface FolderCollection {folders:DeckFolder[];placements:Record<string,{folderId:string|null;ruleset:Ruleset}>;variations?:Record<string,{parentId:string;ruleset:Ruleset}>;removedDecks?:Record<string,string|null>}
export type FolderOperation={id:string}&(
 |{type:'create';folderId:string;name:string;ruleset:Ruleset}
 |{type:'rename';folderId:string;name:string}
 |{type:'delete';folderId:string}
 |{type:'move';deckId:string;folderId:string|null;ruleset:Ruleset}
 |{type:'variation';deckId:string;parentId:string|null;ruleset:Ruleset}
 |{type:'remove-deck';deckId:string}
);
export const emptyFolders=():FolderCollection=>({folders:[],placements:{}});
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export function folderName(value:unknown):string{
 if(typeof value!=='string'||!value.trim()||value.trim().length>MAX_FOLDER_NAME||/[\u0000-\u001f]/.test(value))throw new Error(`Use a folder name between 1 and ${MAX_FOLDER_NAME} characters.`);
 return value.trim();
}
export function validateFolderOperation(value:unknown):FolderOperation{
 if(!value||typeof value!=='object')throw new Error('Invalid folder change.');
 const v=value as Record<string,unknown>;
 if(!uuid(v.id))throw new Error('Invalid folder change identifier.');
 if(v.type!=='move'&&v.type!=='variation'&&v.type!=='remove-deck'&&!uuid(v.folderId))throw new Error('Invalid folder identifier.');
 if(v.type==='create'||v.type==='move'||v.type==='variation')if(v.ruleset!=='standard'&&v.ruleset!=='plus')throw new Error('Invalid game edition.');
 switch(v.type){
  case 'create':return {id:v.id as string,type:v.type,folderId:v.folderId as string,name:folderName(v.name),ruleset:v.ruleset as Ruleset};
  case 'rename':return {id:v.id as string,type:v.type,folderId:v.folderId as string,name:folderName(v.name)};
  case 'delete':return {id:v.id as string,type:v.type,folderId:v.folderId as string};
  case 'remove-deck':
   if(typeof v.deckId!=='string'||!/^[a-z0-9-]{20,60}$/i.test(v.deckId))throw new Error('Invalid deck identifier.');
   return {id:v.id as string,type:v.type,deckId:v.deckId};
  case 'move':
   if(typeof v.deckId!=='string'||!/^[a-z0-9-]{20,60}$/i.test(v.deckId))throw new Error('Save this deck before moving it into a folder.');
   if(v.folderId!==null&&!uuid(v.folderId))throw new Error('Invalid destination folder.');
   return {id:v.id as string,type:v.type,deckId:v.deckId,folderId:v.folderId as string|null,ruleset:v.ruleset as Ruleset};
  case 'variation':
   if(typeof v.deckId!=='string'||!/^[a-z0-9-]{20,60}$/i.test(v.deckId))throw new Error('Save this deck before linking variations.');
   if(v.parentId!==null&&(typeof v.parentId!=='string'||!/^[a-z0-9-]{20,60}$/i.test(v.parentId)||v.parentId===v.deckId))throw new Error('Choose a different saved deck as the parent.');
   return {id:v.id as string,type:v.type,deckId:v.deckId,parentId:v.parentId as string|null,ruleset:v.ruleset as Ruleset};
  default:throw new Error('Unknown folder change.');
 }
}
export function variationWouldCycle(state:FolderCollection,deckId:string,parentId:string):boolean{
 const seen=new Set<string>([deckId]);let current:string|undefined=parentId;
 while(current){if(seen.has(current))return true;seen.add(current);current=state.variations?.[current]?.parentId;}
 return false;
}
// Only IDs and redirects survive deletion, so an old offline link cannot
// recreate a deleted graph node. No deck content or placeholder is retained.
export function survivingDeckParent(state:FolderCollection,id:string|null):string|null{
 const seen=new Set<string>();
 while(id&&Object.hasOwn(state.removedDecks??{},id)){
  if(seen.has(id))return null;seen.add(id);id=state.removedDecks![id];
 }
 return id;
}
// A shared reducer gives offline edits and server replay identical semantics.
// Deleting a folder unfiles its decks; it never deletes deck content.
export function applyFolderOperation(state:FolderCollection,op:FolderOperation):FolderCollection{
 let folders=state.folders.map(f=>({...f}));const placements={...state.placements};
 if(op.type==='remove-deck'){
  const variations={...state.variations},removedDecks={...state.removedDecks};
  const parentId=survivingDeckParent(state,variations[op.deckId]?.parentId??removedDecks[op.deckId]??null);
  delete placements[op.deckId];delete variations[op.deckId];
  removedDecks[op.deckId]=parentId===op.deckId?null:parentId;
  for(const [id,link] of Object.entries(variations))if(link.parentId===op.deckId){
   if(parentId&&parentId!==id)variations[id]={...link,parentId};else delete variations[id];
  }
  return {folders,placements,variations,removedDecks};
 }
 if((op.type==='move'||op.type==='variation')&&Object.hasOwn(state.removedDecks??{},op.deckId))return state;
 if(op.type==='create'&&!folders.some(f=>f.id===op.folderId))folders.push({id:op.folderId,name:op.name,ruleset:op.ruleset});
 if(op.type==='rename')folders=folders.map(f=>f.id===op.folderId?{...f,name:op.name}:f);
 if(op.type==='delete'){
  folders=folders.filter(f=>f.id!==op.folderId);
  for(const [id,p] of Object.entries(placements))if(p.folderId===op.folderId)placements[id]={...p,folderId:null};
 }
 if(op.type==='move'){
  const folder=folders.find(f=>f.id===op.folderId&&f.ruleset===op.ruleset);
  placements[op.deckId]={folderId:folder?.id??null,ruleset:op.ruleset};
 }
 const variations={...state.variations};
 if(op.type==='variation'){
  const parentId=survivingDeckParent(state,op.parentId);
  if(parentId===null)delete variations[op.deckId];
  // Concurrent links are replayed in server order. Reject a cycle without
  // poisoning the collection or preventing later organization changes.
  else if(!variationWouldCycle(state,op.deckId,parentId))variations[op.deckId]={parentId,ruleset:op.ruleset};
 }
 return {folders,placements,...(state.variations||op.type==='variation'?{variations}:{}),...(state.removedDecks?{removedDecks:state.removedDecks}:{})};
}
export function folderForDeck(state:FolderCollection,deck:Deck):DeckFolder|undefined{
 const placement=state.placements[deck.id??deck.deviceId??''];
 return state.folders.find(f=>f.id===placement?.folderId&&f.ruleset===(deck.ruleset??'standard'));
}
