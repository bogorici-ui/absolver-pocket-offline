import type {Deck} from './deck';
export const deckSignature=(d:Deck)=>JSON.stringify({name:d.name,weapon:d.weapon,slots:d.slots,...(d.ruleset==='plus'?{ruleset:'plus'}:{}),...(d.notes?{notes:d.notes}:{})});
export function reconcileOpenDeck(current:Deck,savedSignature:string,decks:Deck[]):{deck:Deck;baseline:string;removed:boolean}|null{
 if(!current.deviceId)return null;
 const local=decks.find(d=>d.deviceId===current.deviceId);
 // Incoming saves, imports and sync must never discard the open editor draft.
 // Its original baseline is retained so Save can detect a remote conflict.
 if(deckSignature(current)!==savedSignature)return null;
 if(!local)return {deck:current,baseline:savedSignature,removed:true};
 if(deckSignature(local)!==savedSignature||local.updatedAt!==current.updatedAt||local.syncRevision!==current.syncRevision)return {deck:local,baseline:deckSignature(local),removed:false};
 return null;
}
