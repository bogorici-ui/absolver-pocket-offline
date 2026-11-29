'use client';

import { memo } from 'react';
import { Plus } from 'lucide-react';
import { MoveActions, type MoveControls } from './move-actions';
import { MoveIcon, StanceMark } from './move-icon';
import { LABELS, MODIFIERS, STANCES, movesFor, rulesetOf, slotOrigin, deckSlotIssue, moveHeight, isMoveAvailable, type Deck } from '@/lib/deck';

function DeckTile({deck,index,selected,onSelect,controls,compact,showType}:{deck:Deck;index:number;selected:boolean;onSelect:(slot:number)=>void;controls:MoveControls;compact:boolean;showType:boolean}) {
  const move=movesFor(rulesetOf(deck))[deck.slots[index]??-1];
  const origin=slotOrigin(deck,index);
  const issue=deckSlotIssue(deck,index);
  const label=`${LABELS[STANCES[Math.floor(index/4)]]} ${index%4===3?'alternate':`attack ${index%4+1}`}`;
  return <div className="deck-tile-shell">
   <div className="deck-tile-actions">{move&&<MoveActions move={move} slot={index} controls={controls}/>}</div>
   <button type="button" className={`deck-tile ${move?'occupied':'empty'} ${selected?'selected':''} ${issue?'move-mismatch':''}`} disabled={!origin} aria-invalid={issue?true:undefined} title={issue??undefined} aria-label={`${label}${move?`: ${move.name}`:''}${issue?', mismatched move':''}`} aria-pressed={selected} onClick={()=>onSelect(index)}>
    <span className="deck-tile-top"><span>{index%4===3?'ALT':`0${index%4+1}`}</span>{move&&<strong>{move.frames.startup}F</strong>}</span>
    {move?<>
      <MoveIcon move={move} origin={origin} weapon={deck.weapon}/>
      <span className="deck-tile-name">{move.name}</span>
      {issue&&<span className="move-mismatch-label">{origin?'Mismatch':'Fix previous'}</span>}
      {!isMoveAvailable(move,rulesetOf(deck),deck.weapon)&&<span className="deck-tile-unavailable">Unavailable · under 12F</span>}
      {(compact||showType)&&<span className="deck-tile-type">{moveHeight(move)} · {move.type}</span>}
      {move.modifiers.length>0?<span className="deck-tile-properties" aria-label={`Hit properties: ${move.modifiers.map(p=>MODIFIERS[p]??p).join(', ')}`}>{move.modifiers.map(p=>MODIFIERS[p]??p).join(' · ')}</span>:compact&&<span className="deck-tile-no-properties">{move.propertiesConfirmed===false?'Property unconfirmed':'No special property'}</span>}
      {compact&&<span className="deck-tile-style">{move.style}</span>}
      {compact&&[move.damage,move.staminaDamage,move.staminaCost,move.range].some(value=>value!==undefined)&&<span className="deck-tile-extra-stats">
        {move.damage!==undefined&&<span>Damage <strong>{move.damage}</strong></span>}
        {move.staminaDamage!==undefined&&<span>Stamina damage <strong>{move.staminaDamage}</strong></span>}
        {move.staminaCost!==undefined&&<span>Stamina cost <strong>{move.staminaCost}</strong></span>}
        {move.range!==undefined&&<span>Range <strong>{move.range} m</strong></span>}
      </span>}
    </>:<><Plus className="deck-tile-plus" aria-hidden="true"/><span className="deck-tile-empty">{origin?'Add move':'Choose previous'}</span></>}
  </button></div>;
}

export const DeckRow=memo(function DeckRow({deck,row,onSelect,controls,selectedSlot=null,compact=false,showType=true}:{deck:Deck;row:number;onSelect:(slot:number)=>void;controls:MoveControls;selectedSlot?:number|null;compact?:boolean;showType?:boolean}) {
  const stance=STANCES[row];
  const count=deck.slots.slice(row*4,row*4+4).filter(id=>id!==null).length;
  return <section className={`deck-board-row ${compact?'compact':''}`} aria-label={`${LABELS[stance]} attacks`}>
    {!compact&&<div className="deck-board-row-heading"><h2><StanceMark stance={stance}/>{LABELS[stance]}</h2><span>{count} / 4</span></div>}
    <div className="deck-board-row-layout">
      <div className="deck-board-sequence"><div className="board-column-label">Attack sequence</div><div className="deck-board-chain">{[0,1,2].map(col=><DeckTile key={col} deck={deck} index={row*4+col} selected={selectedSlot===row*4+col} onSelect={onSelect} controls={controls} compact={compact} showType={showType}/>)}</div></div>
      <div className="deck-board-alternate"><div className="board-column-label">Alternate</div><DeckTile deck={deck} index={row*4+3} selected={selectedSlot===row*4+3} onSelect={onSelect} controls={controls} compact={compact} showType={showType}/></div>
    </div>
  </section>;
});

export function DeckBoard({deck,onSelect,controls,showType}:{deck:Deck;onSelect:(slot:number)=>void;controls:MoveControls;showType:boolean}) {
  return <div className="deck-board" aria-label="Combat deck overview">{STANCES.map((stance,row)=><DeckRow key={stance} deck={deck} row={row} onSelect={onSelect} controls={controls} showType={showType}/>)}</div>;
}
