'use client';

import {memo,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ArrowRight, Plus} from 'lucide-react';
import {MoveActions,type MoveControls} from './move-actions';
import {Art,StanceMark} from './move-icon';
import type {BuilderOptions} from '@/lib/builder-options';
import {LABELS,MODIFIERS,STANCES,SHORT,quadrantNames,slotLabel as locationName,type DeckSlotIssue,endStance,endingQuadrantSlot,formatAdv,formatFeint,hitSide,incomingAttacks,moveHeight,movesFor,rulesetOf,slotConnections,slotOrigin,deckSlotIssue,type Deck,type DeckAttack,type Move,type Stance,type Weapon} from '@/lib/deck';

export {quadrantNames} from '@/lib/deck';

export function EndingQuadrantJump({deck,slot,onNavigate}:{deck:Deck;slot:number;onNavigate:(slot:number)=>void}) {
 const target=endingQuadrantSlot(deck,slot);
 if(target===null)return null;
 return <button type="button" className="ending-quadrant-jump" aria-label={`Edit ${locationName(target)} in this move's ending quadrant`} onClick={()=>onNavigate(target)}><span>Move ends in</span><StanceMark stance={STANCES[target/4]}/><strong>{quadrantNames[target/4]}</strong><span>Go to attack 1</span><ArrowRight size={16}/></button>;
}

export function MoveRouteShortcuts({deck,slot,onNavigate}:{deck:Deck;slot:number;onNavigate:(slot:number)=>void}) {
 const previous=incomingAttacks(deck,slot);
 return <div className="move-route-shortcuts" aria-label="Previous move shortcuts">
  <div className="incoming-shortcuts">
   <span className="incoming-shortcuts-label">Leads into this move <span>{previous.length}</span></span>
   {previous.length?<div className="incoming-shortcuts-list" role="group" aria-label="Moves leading into the selected slot">{previous.map(attack=>{
    const move=attack.move!;
    return <button type="button" key={attack.slot} className="incoming-move-jump" aria-label={`Edit ${locationName(attack.slot)}: ${move.name}, leads into this move`} onClick={()=>onNavigate(attack.slot)}>
     <Art move={move}/><span className="incoming-jump-detail"><small><StanceMark stance={STANCES[Math.floor(attack.slot/4)]}/>{locationName(attack.slot)}</small><strong>{move.name}</strong><span>{move.frames.startup}F · H {formatAdv(move.frames.advantage.hit)} · B {formatAdv(move.frames.advantage.guard)}</span></span>
    </button>;
   })}</div>:<p>No moves in this deck lead into this slot yet.</p>}
  </div>
 </div>;
}

/** Complete statistics for the pinned editor rails. */
export function MoveFacts({move,origin,weapon}:{move:Move;origin:Stance;weapon:Weapon}) {
 const ending=endStance(move,weapon,origin);
 const stats=[['Startup',`${move.frames.startup}F`],['Feint',formatFeint(move)],['Hit',`${formatAdv(move.frames.advantage.hit)}F`],['Block',`${formatAdv(move.frames.advantage.guard)}F`],['Damage',move.damage??'—'],['Guard dmg',move.staminaDamage??'—'],['Cost',move.staminaCost??'—'],['Range',move.range===undefined?'—':`${move.range} m`]];
 return <div className="move-facts">
  <strong className="facts-name">{move.name}</strong>
  <div className="facts-art-line"><Art move={move}/><div><span className="facts-direction" data-side={hitSide(move,origin)}>{hitSide(move,origin)}</span>{ending&&<span className="facts-ending"><StanceMark stance={ending} label={`Ends in ${LABELS[ending]}`}/><span>{SHORT[ending]}</span></span>}</div></div>
  <div className="facts-type">{moveHeight(move)} · {move.type}</div>
  <div className="facts-properties">{move.modifiers.length?move.modifiers.map(p=>MODIFIERS[p]??p).join(' · '):move.propertiesConfirmed===false?'Property unconfirmed':'No special property'}</div>
  <dl className="facts-numbers">{stats.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  <span className="facts-style">{move.style}</span>
 </div>;
}

export const EditorSlotStrip=memo(function EditorSlotStrip({deck,slot,onSelect,controls}:{deck:Deck;slot:number;onSelect:(slot:number)=>void;controls:MoveControls}) {
 const moves=movesFor(rulesetOf(deck)),start=Math.floor(slot/4)*4;
 return <div className="editor-slot-strip" aria-label="Current quadrant sequence and alternate">{[0,1,2,3].map(column=>{
  const index=start+column,move=moves[deck.slots[index]??-1];
  const issue=deckSlotIssue(deck,index);
  return <div className="strip-slot" key={index}>
   {move&&<MoveActions move={move} slot={index} controls={controls}/>}
   <button type="button" disabled={!slotOrigin(deck,index)} className={`${slot===index?'active':''} ${issue?'move-mismatch':''}`} aria-invalid={issue?true:undefined} title={issue??undefined} aria-pressed={slot===index} aria-label={`Edit ${locationName(index)}${move?`: ${move.name}`:''}${issue?', mismatched move':''}`} onClick={()=>onSelect(index)}><small>{column===3?'ALT':`0${column+1}`}{move&&<span>{move.frames.startup}F</span>}</small><strong>{move?.name??'Add move'}</strong>{issue&&<span className="move-mismatch-label">{slotOrigin(deck,index)?'Mismatch':'Fix previous'}</span>}</button>
  </div>;
 })}</div>;
});

function ConnectionCard({attack,deck,label,onNavigate,current=false}:{attack:DeckAttack;deck:Deck;label:string;onNavigate:(slot:number)=>void;current?:boolean}) {
 const issue=deckSlotIssue(deck,attack.slot);
 const content=<><span className="connection-location">{label}</span>{issue&&<span className="move-mismatch-label">Mismatch · fix before saving</span>}{attack.move?<MoveFacts move={attack.move} origin={attack.origin} weapon={deck.weapon}/>:<span className="connection-empty"><Plus size={22}/><StanceMark stance={attack.origin}/>Add move</span>}</>;
 return current?<div className="connection-mini-card current">{content}</div>:<button type="button" className="connection-mini-card" aria-label={`Edit ${locationName(attack.slot)}${attack.move?`: ${attack.move.name}`:''}`} onClick={()=>onNavigate(attack.slot)}>{content}</button>;
}

export const PinnedSlotContext=memo(function PinnedSlotContext({deck,slot,onNavigate}:{deck:Deck;slot:number;onNavigate:(slot:number)=>void}) {
 const previous=incomingAttacks(deck,slot),{current}=slotConnections(deck,slot);
 // Compare the choices after the incoming move, not after the move being edited.
 // Openers/alternates may have several incoming routes; show every destination
 // once, keeping its source names so the relationship stays clear.
 const next=new Map<number,{attack:DeckAttack;sequence:boolean;sources:string[]}>();
 const extensions=new Map<number,DeckAttack>();
 for(const from of previous){
  const routes=slotConnections(deck,from.slot);
  for(const [attack,sequence] of [[routes.nextSequence,true],[routes.nextAlternate,false]] as const){
   if(!attack)continue;
   const existing=next.get(attack.slot),source=from.move!.name;
   if(existing){if(!existing.sources.includes(source))existing.sources.push(source);}
   else next.set(attack.slot,{attack,sequence,sources:[source]});
  }
  if(routes.sequenceExtension)extensions.set(routes.sequenceExtension.slot,routes.sequenceExtension);
 }
 return <div className="pinned-connections" aria-label="Previous move, current edit and follow-ups from previous moves">
  <section className="connection-lane previous"><h3>Previous <span>{previous.length}</span></h3><div className="connection-lane-scroll" tabIndex={0} aria-label="Previous move stats">{previous.length?previous.map(attack=><ConnectionCard key={attack.slot} attack={attack} deck={deck} label={locationName(attack.slot)} onNavigate={onNavigate}/>):<p className="connection-message">No incoming moves yet.</p>}</div></section>
  <section className="connection-lane current"><h3>Editing</h3><div className="connection-lane-scroll" tabIndex={0} aria-label="Current move stats">{current&&<ConnectionCard current attack={current} deck={deck} label={locationName(slot)} onNavigate={onNavigate}/>}</div></section>
  <section className="connection-lane next"><h3>After previous <ArrowRight size={13}/></h3><div className="connection-lane-scroll" tabIndex={0} aria-label="Next move stats from previous moves">{[...next.values()].map(({attack,sequence,sources})=><ConnectionCard key={attack.slot} attack={attack} deck={deck} label={`${sequence?'Sequence · ':''}${locationName(attack.slot)}${previous.length>1?` · After ${sources.join(', ')}`:''}`} onNavigate={onNavigate}/>)}{!next.size&&<p className="connection-message">No previous move yet. Add a move that leads into this slot to see its follow-ups.</p>}{[...extensions.values()].filter(attack=>!next.has(attack.slot)).map(attack=><button key={attack.slot} type="button" className="connection-extension" onClick={()=>onNavigate(attack.slot)}><Plus size={14}/>Extend previous string: {locationName(attack.slot)}</button>)}</div></section>
 </div>;
});

/** Only the essential details belong on the whole-deck screen. */
export const OverviewMoveSummary=memo(function OverviewMoveSummary({move,origin,compact=false}:{move:Move;origin:Stance|null;compact?:boolean}) {
 const side=origin?hitSide(move,origin):'—',target=moveHeight(move);
 return <div className="overview-move-summary">
  <Art move={move} showFeint/>
  <strong className="overview-move-name">{move.name}</strong>
  <div className="overview-move-target"><span className="facts-direction" data-side={side} aria-label={`Hit direction: ${side}`}>{side}</span><span aria-label={`Hit target: ${target}`}>{target}</span>{compact&&<span className="overview-move-type" aria-label={`Attack type: ${move.type}`}>{move.type}</span>}</div>
  {!compact&&<span className="overview-move-type" aria-label={`Attack type: ${move.type}`}>{move.type}</span>}
  <dl className="overview-advantages">
   <div aria-label={`Hit advantage ${formatAdv(move.frames.advantage.hit)} frames`}><dt>H</dt><dd>{formatAdv(move.frames.advantage.hit)}</dd></div>
   <div aria-label={`Block advantage ${formatAdv(move.frames.advantage.guard)} frames`}><dt>B</dt><dd>{formatAdv(move.frames.advantage.guard)}</dd></div>
  </dl>
 </div>;
});

// Fit the measured board without clipping names. Remeasure only on resize.
export function FitBoardCanvas({children,layout}:{children:ReactNode;layout:BuilderOptions['overviewLayout']}) {
 const viewport=useRef<HTMLDivElement>(null),canvas=useRef<HTMLDivElement>(null);
 const [fit,setFit]=useState({scale:1,width:480,height:720,wide:false,ready:false});
 useEffect(()=>{
  const host=viewport.current!,board=canvas.current!;
  const phonePortrait=window.matchMedia('(max-width: 720px) and (orientation: portrait)');
  const desktop=window.matchMedia('(min-width: 1024px)');
  let frame:number|null=null,active=true;
  const setWidth=(value:number)=>{
   if(board.style.width!==`${value}px`)board.style.width=`${value}px`;
  };
  const measure=()=>{
   if(!active||document.visibilityState==='hidden'||frame!==null)return;
   frame=requestAnimationFrame(()=>{
    frame=null;if(!active||document.visibilityState==='hidden')return;
    const availableWidth=host.clientWidth,availableHeight=host.clientHeight;
    if(!availableWidth||!availableHeight)return;
    const wide=layout==='landscape'||(layout==='auto'&&availableWidth/availableHeight>1.45);
    const classic=layout==='classic';
    const compactDesktop=desktop.matches&&(classic||layout==='portrait');
    const fillWidth=!compactDesktop&&(desktop.matches||(phonePortrait.matches&&!wide&&!classic));
    if(board.dataset.wide!==String(wide))board.dataset.wide=String(wide);

    // Keep the desktop game and four-row layouts compact. Mobile keeps its
    // existing sizing, and the other desktop layouts still fill their width.
    const baseWidth=classic?1120:wide?960:480;
    setWidth(baseWidth);
    const scale=Math.min(compactDesktop?1:Infinity,availableWidth/baseWidth,availableHeight/Math.max(1,board.offsetHeight));
    const width=fillWidth?availableWidth/scale:baseWidth;
    if(fillWidth)setWidth(width);
    const height=board.offsetHeight;
    setFit(old=>old.width===width&&old.height===height&&old.scale===scale&&old.wide===wide&&old.ready?old:{scale,width,height,wide,ready:true});
   });
  };
  const observer=new ResizeObserver(measure);observer.observe(host);observer.observe(board);measure();
  phonePortrait.addEventListener('change',measure);
  desktop.addEventListener('change',measure);
  document.fonts?.ready.then(measure);
  document.addEventListener('visibilitychange',measure);
  return()=>{active=false;observer.disconnect();if(frame!==null)cancelAnimationFrame(frame);phonePortrait.removeEventListener('change',measure);desktop.removeEventListener('change',measure);document.removeEventListener('visibilitychange',measure);};
 },[layout]);
 return <div className="fit-board-viewport" ref={viewport}><div className="fit-board-size" style={{width:fit.width*fit.scale,height:fit.height*fit.scale}}><div ref={canvas} className="fit-board-canvas" data-wide={fit.wide} data-layout={layout} style={{width:fit.width,transform:`scale(${fit.scale})`,visibility:fit.ready?'visible':'hidden'}}>{children}</div></div></div>;
}

export function FullDeckOverview({deck,selectedSlot,onSelect,onEdit,layout,actions,controls,issues:compatibilityIssues}:{deck:Deck;selectedSlot:number|null;onSelect:(slot:number)=>void;onEdit:(slot:number)=>void;layout:BuilderOptions['overviewLayout'];actions?:ReactNode;controls:MoveControls;issues:DeckSlotIssue[]}) {
 const lastTap=useRef<{slot:number;time:number}|null>(null);
 const pointerType=useRef('mouse');
 function activate(index:number,event:{detail:number;timeStamp:number}){
  // Mouse uses the native double-click event and the user's OS timing.
  // Keep double-tap for touch/pen and direct Enter/Space editing.
  const previous=lastTap.current;
  const touch=pointerType.current==='touch'||pointerType.current==='pen';
  if(event.detail===0||(touch&&previous?.slot===index&&event.timeStamp-previous.time<=400)){
   lastTap.current=null;onEdit(index);
  }else{lastTap.current=touch?{slot:index,time:event.timeStamp}:null;onSelect(index);}
 }
 // Build routes only when moves change. Tapping through the overview reuses
 // the same graph and memoized artwork/stat blocks.
 const routes=useMemo(()=>{
  const connections=Array.from({length:16},(_,index)=>slotConnections(deck,index));
  const issues:(string|null)[]=Array(16).fill(null);
  for(const issue of compatibilityIssues)issues[issue.slot]=issue.message;
  const previous:number[][]=Array.from({length:16},()=>[]);
  const next=connections.map(({current,nextSequence,nextAlternate,sequenceExtension},from)=>{
   const targets=[nextSequence,nextAlternate].filter(a=>a&&!issues[a.slot]);
   if(current?.move&&!issues[from])for(const target of new Set([...targets,sequenceExtension].flatMap(a=>a?[a.slot]:[])))if(connections[target].current&&!issues[target])previous[target].push(from);
   return [...new Set(targets.flatMap(a=>a?[a.slot]:[]))];
  });
  return {connections,previous,next,issues};
 },[deck.slots,deck.weapon,deck.ruleset,compatibilityIssues]);
 const next=selectedSlot===null?[]:routes.next[selectedSlot];
 const previous=selectedSlot===null?[]:routes.previous[selectedSlot];
 const selected=selectedSlot===null?null:movesFor(rulesetOf(deck))[deck.slots[selectedSlot]??-1];
 const classic=layout==='classic';
 function renderSlot(index:number){
  const column=index%4,{current,ending}=routes.connections[index],move=movesFor(rulesetOf(deck))[deck.slots[index]??-1],origin=current?.origin??null,issue=routes.issues[index],isNext=!issue&&next.includes(index),isPrevious=previous.includes(index);
  const endingLabel=ending?`${move!.name} ends in ${quadrantNames[STANCES.indexOf(ending)].toLowerCase()}`:undefined;
  const card=<div key={index} className="overview-card-wrap">
    {move&&<MoveActions move={move} slot={index} controls={controls}/>}
    <button type="button" className={`full-deck-card ${selectedSlot===index?'selected':''} ${isPrevious?'previous-possible':''} ${isNext?'next-possible':''} ${column===3?'alternate':''} ${issue?'move-mismatch':''}`} data-slot-index={index} disabled={!origin} aria-invalid={issue?true:undefined} title={issue??undefined} aria-pressed={selectedSlot===index} aria-describedby="overview-tap-help overview-keyboard-help" aria-label={`${locationName(index)}: ${move?.name??'Empty'}${isNext?', next possible move':''}${isPrevious?', leads into selected move':''}${issue?', mismatched move':''}${ending?`, ends in ${quadrantNames[STANCES.indexOf(ending)].toLowerCase()}`:''}`} onPointerDown={event=>{pointerType.current=event.pointerType;}} onClick={event=>activate(index,event)} onDoubleClick={()=>{lastTap.current=null;onEdit(index);}}><span className="full-card-position"><span className="overview-position-label">{ending&&<StanceMark stance={ending} className="overview-move-ending" label={endingLabel}/>}<span>{column===3?'ALT':`0${column+1}`}</span></span>{(isPrevious||isNext)&&<strong className="overview-route-badge" data-previous={isPrevious}>{isPrevious?(isNext?'Prev/next':'Prev'):'Next'}</strong>}{move&&<span className="overview-startup" aria-label={`Startup ${move.frames.startup} frames`}>{move.frames.startup}F</span>}</span>{issue&&<span className="move-mismatch-label">{origin?'Mismatch':'Fix previous'}</span>}{move?<OverviewMoveSummary move={move} origin={origin} compact={classic}/>:<span className="full-card-empty"><Plus/><span>{origin?'Empty slot':'Choose previous'}</span></span>}</button>
  </div>;
  if(!classic)return card;
  return <div key={index} className={`classic-move-step${column===3?' classic-alternate':''}`}>
   {column===3&&<span className="classic-stance"><StanceMark stance={STANCES[Math.floor(index/4)]} label={`Alternate starts in ${LABELS[STANCES[Math.floor(index/4)]].toLowerCase()}`}/></span>}
   {card}
   <span className="classic-stance classic-ending">{ending?<StanceMark stance={ending} label={`${move!.name} ends in ${LABELS[ending].toLowerCase()}`}/>:<span className="classic-unknown-stance" aria-hidden="true"/>}</span>
  </div>;
 }
 return <div className="full-deck-overview">
  <div className="overview-key"><span className="selected-key">Selected</span><span className="previous-key">Leads in</span><span className="next-key">Next possible</span><span id="overview-tap-help">Tap to trace · Double-tap to edit</span><span id="overview-keyboard-help" className="sr-only">Use Enter or Space to edit a focused card.</span></div>
  <div className="overview-board-area"><FitBoardCanvas layout={layout}>{classic&&<div className="classic-board-labels" aria-hidden="true"><span>Attack sequences</span><span>Alternates</span></div>}<div className="full-deck-grid">{STANCES.map((stance,row)=><section key={stance} className="full-deck-quadrant" data-quadrant={SHORT[stance]} aria-label={`${LABELS[stance]} overview`}><h2><StanceMark stance={stance}/>{quadrantNames[row]}<small>01 → 02 → 03 · ALT</small></h2><div className="full-quadrant-cards">{[0,1,2,3].map(column=>renderSlot(row*4+column))}</div></section>)}</div></FitBoardCanvas>{actions&&<nav className="overview-side-actions" aria-label="Deck actions">{actions}</nav>}</div>
  <footer className="full-overview-footer"><div aria-live="polite"><strong>{selected?.name??(selectedSlot===null?'Select a move':`${locationName(selectedSlot)} · Empty`)}</strong><span>{selectedSlot!==null?`${locationName(selectedSlot)} · ${previous.length} incoming · ${next.length} next`:'Its incoming moves, next sequence and alternate will light up.'}</span></div></footer>
  <p className="full-overview-legend">Card grid: ending quadrant · Feint: feint point (30 FPS) · H: advantage on hit · B: advantage on block · High / Mid / Low: hit target</p>
 </div>;
}
