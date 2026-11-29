import type {Deck} from './deck';
import {saveOnDevice} from './device-decks';
import {moveDeckToFolder} from './device-folders';
export function needsCollectionCopy(_deck:Deck,_scope?:string){return false;}
export function visibleCollectionDecks(decks:Deck[]){return decks;}
export function copyOrMoveToFolder(source:Deck,folderId:string|null):{deck:Deck;copied:boolean}{
 const deck=source.deviceId?source:saveOnDevice(source);moveDeckToFolder(deck,folderId);return {deck,copied:false};
}
