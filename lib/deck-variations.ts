import {rulesetOf,validateDeck,type Deck} from './deck';
import {newDeviceId,DEVICE_KEY,DEVICE_EVENT,readDeviceDecks,saveOnDevice} from './device-decks';
import {FOLDER_KEY,FOLDER_EVENT,readFolderCollection,moveDeckToFolder,queueOrganizationOperation} from './device-folders';
import {folderForDeck,variationWouldCycle,type FolderCollection} from './folder-model';

export const deckKey=(deck:Deck)=>deck.id??deck.deviceId??'';
export function variationLinkIssue(collection:FolderCollection,child:Deck,parent:Deck):string|null{
 if(!deckKey(child)||!deckKey(parent))return 'Save both decks before linking them.';
 if(rulesetOf(child)!==rulesetOf(parent)||child.weapon!==parent.weapon)return 'Choose a deck from the same edition and weapon.';
 if(variationWouldCycle(collection,deckKey(child),deckKey(parent)))return 'A deck cannot be a variation of itself or one of its later variations.';
 return null;
}
export function linkDeckVariation(child:Deck,parent:Deck|null){
 const all=readDeviceDecks().filter(d=>!d.deleted);
 const saved=(d:Deck)=>all.find(local=>deckKey(local)===deckKey(d));
 if(!saved(child)||(parent&&!saved(parent)))throw new Error('A deck was removed. Reopen Variations and try again.');
 if(parent){const issue=variationLinkIssue(readFolderCollection(),child,parent);if(issue)throw new Error(issue);}
 queueOrganizationOperation({id:newDeviceId(),type:'variation',deckId:deckKey(child),parentId:parent?deckKey(parent):null,ruleset:rulesetOf(child)});
}
// Saving the new copy, its folder and its link is a single synchronous local
// operation. Roll back these stores if any write fails.
export function createDeckVariation(parent:Deck,name:string):Deck{
 const base=readDeviceDecks().find(d=>deckKey(d)===deckKey(parent)&&!d.deleted);
 if(!base)throw new Error('Save this deck before creating a variation.');
 const clean=validateDeck({...base,name});
 const before=new Map([DEVICE_KEY,FOLDER_KEY].map(key=>[key,localStorage.getItem(key)]));
 try{
  const copy=saveOnDevice(clean,true);
  const folder=folderForDeck(readFolderCollection(),base);if(folder)moveDeckToFolder(copy,folder.id);
  linkDeckVariation(copy,base);return copy;
 }catch(error){
  try{for(const [key,value] of before){if(value===null)localStorage.removeItem(key);else if(localStorage.getItem(key)!==value)localStorage.setItem(key,value);}}
  catch{throw new Error('Storage became unavailable. Check Saved decks before trying again; the original deck is kept.');}
  throw error;
 }finally{window.dispatchEvent(new Event(DEVICE_EVENT));window.dispatchEvent(new Event(FOLDER_EVENT));}
}
export type VariationRow={id:string;deck:Deck;depth:number;parentId?:string};
export function variationFamily(collection:FolderCollection,decks:Deck[],selected:Deck):VariationRow[]{
 const key=deckKey(selected);if(!key)return [];
 const entries=new Map(decks.filter(d=>!d.deleted&&rulesetOf(d)===rulesetOf(selected)&&d.weapon===selected.weapon).map(d=>[deckKey(d),d]));if(selected.deleted)entries.delete(key);else entries.set(key,selected);
 const links=Object.entries(collection.variations??{}).filter(([,link])=>link.ruleset===rulesetOf(selected));
 const parents=new Map(links.map(([id,link])=>[id,link.parentId]));
 let root=key;const ancestors=new Set([root]);
 while(parents.has(root)){const parent=parents.get(root)!;if(ancestors.has(parent))break;ancestors.add(parent);root=parent;}
 const children=new Map<string,string[]>();
 for(const [id,link] of links)children.set(link.parentId,[...(children.get(link.parentId)??[]),id]);
 for(const list of children.values())list.sort((a,b)=>(entries.get(a)?.createdAt??'').localeCompare(entries.get(b)?.createdAt??'')||(entries.get(a)?.name??a).localeCompare(entries.get(b)?.name??b));
 const rows:VariationRow[]=[],seen=new Set<string>(),stack=[{id:root,depth:0}];
 while(stack.length){
  const row=stack.pop()!;if(seen.has(row.id))continue;seen.add(row.id);
  const deck=entries.get(row.id);
  // Traverse missing versions to retain every surviving branch, but never
  // render an empty/deleted card or reserve an indentation level for it.
  if(deck)rows.push({...row,deck,parentId:parents.get(row.id)});
  for(const id of [...(children.get(row.id)??[])].reverse())stack.push({id,depth:row.depth+(deck?1:0)});
 }
 return rows;
}
