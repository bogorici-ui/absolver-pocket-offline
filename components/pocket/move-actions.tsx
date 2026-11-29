'use client';

import {ArrowLeftRight,Trash2} from 'lucide-react';
import {slotLabel,type Move} from '@/lib/deck';

export interface MoveControls {
  swapTargets:number[][];
  onSwap:(slot:number)=>void;
  onRemove:(slot:number)=>void;
}

export function MoveActions({move,slot,controls}:{move:Move;slot:number;controls:MoveControls}){
  const location=slotLabel(slot);
  return <div className="move-card-actions">
    {controls.swapTargets[slot].length>0&&<button type="button" title="Swap moves" aria-label={`Swap ${move.name} from ${location}`} onClick={()=>controls.onSwap(slot)}><ArrowLeftRight size={16}/></button>}
    <button type="button" className="move-delete" title="Delete move" aria-label={`Delete ${move.name} from ${location}`} onClick={()=>controls.onRemove(slot)}><Trash2 size={16}/></button>
  </div>;
}
