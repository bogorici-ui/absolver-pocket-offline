import type {Deck} from './deck';
export const deckSignature=(d:Deck)=>JSON.stringify({name:d.name,weapon:d.weapon,slots:d.slots,...(d.ruleset==='plus'?{ruleset:'plus'}:{}),...(d.notes?{notes:d.notes}:{})});
export function reconcileOpenDeck(current:Deck,savedSignature:string,decks:Deck[]):{deck:Deck;baseline:string;removed:boolean}|null{
 if(!current.deviceId)return null;
 const local=decks.find(d=>d.deviceId===current.deviceId);
 if(!local)return {deck:current,baseline:savedSignature,removed:true};
 if(deckSignature(current)===savedSignature||deckSignature(local)!==savedSignature)return {deck:local,baseline:deckSignature(local),removed:false};
 return null;
}
