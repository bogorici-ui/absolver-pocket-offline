import {rulesetOf,normalizeCreatedAt,type Deck,type Ruleset} from './deck';
import {folderForDeck,type FolderCollection} from './folder-model';

// A name search spans the whole edition. Clearing it restores the folder view.
export function filterSavedDecks(decks:Deck[],ruleset:Ruleset,collection:FolderCollection,view:string,query:string):Deck[]{
 const words=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return decks.filter(deck=>{
  if(rulesetOf(deck)!==ruleset)return false;
  if(words.length)return words.every(word=>deck.name.toLocaleLowerCase().includes(word));
  const folder=folderForDeck(collection,deck);
  return view==='all'||(view==='unfiled'?!folder:folder?.id===view);
 });
}
export type SavedDeckSort='recent'|'newest'|'oldest'|'az';
export const isSavedDeckSort=(value:unknown):value is SavedDeckSort=>['recent','newest','oldest','az'].includes(String(value));
export function sortSavedDecks(decks:Deck[],sort:SavedDeckSort):Deck[]{
 const name=(a:Deck,b:Deck)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base',numeric:true})||(a.id??a.deviceId??'').localeCompare(b.id??b.deviceId??'');
 const time=(deck:Deck)=>{const value=normalizeCreatedAt(sort==='recent'?deck.updatedAt:deck.createdAt);return value?Date.parse(value):null;};
 return [...decks].sort((a,b)=>{
  if(sort==='az')return name(a,b);
  const at=time(a),bt=time(b);
  // Unknown creation dates stay last in either direction, never become "new".
  if(at===null||bt===null)return at===bt?name(a,b):at===null?1:-1;
  return (sort==='oldest'?at-bt:bt-at)||name(a,b);
 });
}
