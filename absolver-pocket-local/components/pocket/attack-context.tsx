import { useEffect, useRef, type ReactNode } from 'react';
import { StanceMark } from './move-icon';
import { Pencil } from 'lucide-react';
import { LABELS, STANCES, formatAdv, formatFeint, hitSide, moveHeight, slotConnections, incomingAttacks, type Deck, type DeckAttack, type Stance } from '@/lib/deck';

export function PickerScrollContent({children,initialEnding}:{children:ReactNode;initialEnding:Stance|null}) {
  const panel=useRef<HTMLDivElement>(null);
  const openingEnding=useRef(initialEnding);
  useEffect(()=>{
    // Wait for the command list's initial selection, then scroll this panel
    // only. Slot changes remount it; equipping/filtering must not steal scroll.
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
      const scrollport=panel.current;if(!scrollport)return;
      const group=openingEnding.current?scrollport.querySelector<HTMLElement>(`[data-ending-quadrant="${openingEnding.current}"]`):null;
      const top=group?scrollport.scrollTop+group.getBoundingClientRect().top-scrollport.getBoundingClientRect().top-scrollport.clientTop:0;
      scrollport.scrollTo({top,behavior:'instant'});
    });});
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <div className="picker-scroll-content" ref={panel}>{children}</div>;
}

function AttackStats({attack,label,onNavigate}:{attack:DeckAttack;label:string;onNavigate?:(slot:number)=>void}) {
  const {move,origin}=attack;
  const destination=`${LABELS[STANCES[Math.floor(attack.slot/4)]]} ${attack.slot%4===3?'alternate':`attack ${attack.slot%4+1}`}`;
  return <section className={`attack-context-card ${move?'':'empty'} ${onNavigate?'editable':''}`} aria-label={label}>
    <div className="attack-context-caption"><p className="attack-context-label">{label}</p>{onNavigate&&<span className="attack-context-edit" aria-hidden="true"><Pencil size={12}/>Edit</span>}</div>
    <div className="attack-context-heading"><StanceMark stance={origin}/><strong>{move?.name??'No move selected'}</strong></div>
    {move&&<dl className="attack-context-stats">
      <div><dt>Startup</dt><dd>{move.frames.startup}F</dd></div>
      <div><dt>Feint</dt><dd>{formatFeint(move)}</dd></div>
      <div><dt>On hit</dt><dd>{formatAdv(move.frames.advantage.hit)}F</dd></div>
      <div><dt>On block</dt><dd>{formatAdv(move.frames.advantage.guard)}F</dd></div>
      <div><dt>Direction</dt><dd>{hitSide(move,origin)}</dd></div>
      <div><dt>Type</dt><dd>{move.type}</dd></div>
      <div><dt>Height</dt><dd>{moveHeight(move)}</dd></div>
    </dl>}
    {onNavigate&&<button className="attack-context-jump" type="button" aria-label={`Edit ${destination}${move?`: ${move.name}`:': empty slot'}`} onClick={()=>onNavigate(attack.slot)}/>}
  </section>;
}

export function PickerSlotContext({deck,slot,onNavigate}:{deck:Deck;slot:number;onNavigate:(slot:number)=>void}) {
  const {current,ending,nextSequence,nextAlternate,sequenceExtension}=slotConnections(deck,slot);
  const previous=incomingAttacks(deck,slot);
  return <div className="picker-connections">
    {previous.length>0?<section className="previous-attacks" aria-label="Previous moves">
      <h3 className="previous-attacks-heading">Previous moves <span>{previous.length}</span></h3>
      <div className={`previous-attacks-grid ${previous.length===1?'single':''}`}>
        {previous.map(attack=><AttackStats key={attack.slot} attack={attack} label={`${LABELS[STANCES[Math.floor(attack.slot/4)]]} · ${attack.slot%4===3?'Alternate':`Attack ${attack.slot%4+1}`}`}/>)}
      </div>
    </section>:<p className="empty-connections">No moves in this deck lead into this slot yet.</p>}
    {current?.move?<>
      <div className="picker-current-move">
        <span>Current: <strong>{current.move.name}</strong></span>
      </div>
      {ending&&<div className="next-attacks-heading"><strong>Next possible attacks</strong><span>From <StanceMark stance={ending}/></span></div>}
      <div className="next-attacks-grid">
        {nextSequence&&<AttackStats attack={nextSequence} label={`Sequence · Attack ${nextSequence.slot%4+1}`} onNavigate={onNavigate}/>}
        {nextAlternate&&<AttackStats attack={nextAlternate} label="Alternate" onNavigate={onNavigate}/>}
      </div>
      {sequenceExtension&&<button type="button" className="secondary-button" onClick={()=>onNavigate(sequenceExtension.slot)}>Add attack {sequenceExtension.slot%4+1} to this sequence</button>}
    </>:<p className="empty-connections">Choose a move to see its next attacks.</p>}
  </div>;
}
