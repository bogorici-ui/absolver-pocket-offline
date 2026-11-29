import {rulesetOf,normalizeCreatedAt,type Deck} from './deck';
import type {FolderCollection} from './folder-model';
import {filterSavedDecks,sortSavedDecks,type SavedDeckSort} from './saved-deck-search';

const keyOf=(deck:Deck)=>deck.id??deck.deviceId??'';
export type SavedDeckFamily={deck:Deck;members:Deck[]};

// This is a view over visible decks, not a data migration. Keep original folder
// placements and links so unlinking restores an independent saved-deck card.
export function savedDeckFamilies(decks:Deck[],collection:FolderCollection,canLink:(deck:Deck)=>boolean=()=>true):SavedDeckFamily[]{
 const live=decks.filter(d=>!d.deleted),entries=new Map(live.map(d=>[keyOf(d),d]));
 const roots=new Map<string,string>(),groups=new Map<string,SavedDeckFamily>();
 for(const deck of live){
  const key=keyOf(deck),edition=rulesetOf(deck),prefix=`${edition}:${deck.weapon}:`;
  if(!key||!canLink(deck)){groups.set(`independent:${groups.size}`,{deck,members:[deck]});continue;}
  const path:string[]=[],seen=new Set<string>();let current=key,root=key;
  while(true){
   const cached=roots.get(prefix+current);if(cached!==undefined){root=cached;break;}
   // Defensive handling of corrupt/legacy links: never loop or lose a deck.
   if(seen.has(current)){root=path.slice(path.indexOf(current)).sort()[0];break;}
   seen.add(current);path.push(current);root=current;
   const link=collection.variations?.[current];if(!link||link.ruleset!==edition)break;
   const parent=entries.get(link.parentId);
   if(parent&&(!canLink(parent)||rulesetOf(parent)!==edition||parent.weapon!==deck.weapon))break;
   current=link.parentId;
  }
  for(const id of path)roots.set(prefix+id,root);
  const groupKey=prefix+root,group=groups.get(groupKey);
  if(group)group.members.push(deck);else groups.set(groupKey,{deck,members:[deck]});
 }
 for(const [groupKey,group] of groups){
  const original=group.members.find(d=>groupKey===`${rulesetOf(d)}:${d.weapon}:${keyOf(d)}`);
  // A removed original remains in the relationship graph. Show its oldest
  // surviving version instead, keeping all remaining branches reachable.
  group.deck=original??sortSavedDecks(group.members,'oldest')[0];
 }
 return [...groups.values()];
}

export function filterSavedDeckFamilies(families:SavedDeckFamily[],ruleset:ReturnType<typeof rulesetOf>,collection:FolderCollection,view:string,query:string){
 return families.filter(f=>filterSavedDecks(query.trim()?f.members:[f.deck],ruleset,collection,view,query).length>0);
}
export function sortSavedDeckFamilies(families:SavedDeckFamily[],sort:SavedDeckSort):SavedDeckFamily[]{
 const byCard=new Map<Deck,SavedDeckFamily>();
 for(const family of families){
  let card=family.deck;
  if(sort==='recent'){
   const updatedAt=family.members.reduce<string|undefined>((latest,d)=>{
    const date=normalizeCreatedAt(d.updatedAt);return date&&(!latest||date>latest)?date:latest;
   },undefined);
   card={...card,updatedAt};
  }
  byCard.set(card,family);
 }
 return sortSavedDecks([...byCard.keys()],sort).map(card=>byCard.get(card)!);
}
