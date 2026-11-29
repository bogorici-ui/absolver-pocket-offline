import type {Deck} from './deck';

type MoveSnapshot=Pick<Deck,'weapon'|'ruleset'|'slots'>;
const snapshot=(deck:MoveSnapshot):MoveSnapshot=>({weapon:deck.weapon,ruleset:deck.ruleset,slots:[...deck.slots]});
const sameContext=(a:MoveSnapshot,b:MoveSnapshot)=>a.weapon===b.weapon&&(a.ruleset??'standard')===(b.ruleset??'standard');
export const sameDeckMoves=(a:MoveSnapshot,b:MoveSnapshot)=>sameContext(a,b)&&a.slots.length===b.slots.length&&a.slots.every((move,index)=>move===b.slots[index]);

/** Move edits only. Never restore saved identity, sync metadata, names or notes. */
export function createMoveHistory(limit=50){
 let entries:{before:MoveSnapshot;after:MoveSnapshot}[]=[];
 return {
  get canUndo(){return entries.length>0;},
  clear(){entries=[];},
  record(current:Deck,next:Deck){
   // A weapon/edition change starts a separate editing context, not an undo step.
   if(!sameContext(current,next)){entries=[];return;}
   const last=entries.at(-1);
   if(last&&!sameDeckMoves(last.after,current))entries=[];
   if(sameDeckMoves(current,next))return;
   entries.push({before:snapshot(current),after:snapshot(next)});
   if(entries.length>limit)entries.splice(0,entries.length-limit);
  },
  undo(current:Deck):Deck|null{
   const last=entries.at(-1);
   if(!last)return null;
   // An externally loaded move change must not be overwritten by stale history.
   if(!sameDeckMoves(last.after,current)){entries=[];return null;}
   entries.pop();
   return {...current,slots:[...last.before.slots]};
  }
 };
}
