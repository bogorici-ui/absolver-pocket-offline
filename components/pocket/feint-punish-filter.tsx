'use client';

import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { MultiChoice } from '@/components/pocket/multi-choice';
import { slotLabel, type DeckAttack, type Weapon } from '@/lib/deck';
import { FEINT_PUNISH_DEFENSES, FEINT_PUNISH_SOURCE, feintPreviousKey, feintPunishRange, type FeintPunishFilter, type FeintPunishMatch } from '@/lib/feint-punish';

export function FeintPunishControls({slot,weapon,previous,selected,selectedKeys,onPreviousChange,value,onChange,match,onMatchChange}:{
  slot:number;weapon:Weapon;previous:DeckAttack[];selected:DeckAttack[];selectedKeys:string[];
  onPreviousChange:(keys:string[])=>void;value:FeintPunishFilter;onChange:(value:FeintPunishFilter)=>void;
  match:FeintPunishMatch;onMatchChange:(value:FeintPunishMatch)=>void;
}) {
  const supported=weapon==='barehands';
  const active=supported&&previous.length>0&&value!=='all';
  return <div className="safety-filter feint-punish-filter">
    <div className="safety-source">
      <label htmlFor="feint-punish-class">Feint punish range</label>
      <NativeSelect id="feint-punish-class" aria-label="Feint punish range" aria-describedby="feint-punish-help" className="choice" disabled={!supported||!previous.length} value={value} onChange={event=>onChange(event.target.value as FeintPunishFilter)} onKeyDown={event=>event.stopPropagation()}>
        <NativeSelectOption value="all">Any feint punish range</NativeSelectOption>
        {FEINT_PUNISH_DEFENSES.map(defense=><NativeSelectOption key={defense.id} value={defense.id}>{defense.id==='universal'?defense.label:`Against ${defense.label}`}</NativeSelectOption>)}
        <NativeSelectOption value="faejin" disabled>Faejin — window not measured</NativeSelectOption>
        <NativeSelectOption value="stagger" disabled>Stagger — window not measured</NativeSelectOption>
      </NativeSelect>
    </div>
    {active&&<>
      {previous.length>1&&<div className="safety-source">
        <MultiChoice label="Previous moves to feint" allLabel="All previous moves" values={selectedKeys} onChange={onPreviousChange}
          selectionHelp={`Must fit ${match==='all'?'every':'at least one'} selected previous move`} selectionJoin={match==='all'?' and ':' or '}
          options={previous.map(attack=>[feintPreviousKey(slot,attack),`${attack.move!.name} · ${slotLabel(attack.slot)}`])}/>
      </div>}
      {selected.length>1&&<div className="safety-source">
        <NativeSelect aria-label="Match selected previous moves" className="choice" value={match} onChange={event=>onMatchChange(event.target.value as FeintPunishMatch)} onKeyDown={event=>event.stopPropagation()}>
          <NativeSelectOption value="all">Fits every selected previous move</NativeSelectOption>
          <NativeSelectOption value="any">Fits any selected previous move</NativeSelectOption>
        </NativeSelect>
      </div>}
      {value==='universal'&&<p className="safety-filter-note">Matches all measured class windows together. Faejin/Stagger are ignored, so results are not verified against those classes.</p>}
      <div role="status" aria-label="Feint punish impact ranges">
        {selected.map(attack=>{
          const move=attack.move!,range=feintPunishRange(move,value);
          return <p className="safety-filter-note" key={attack.slot}>Feint <strong>{move.name}</strong>: {range?<>follow-up impact <strong>&gt; {range.minExclusive}F and &lt; {range.maxExclusive}F</strong>.</>:move.feintTiming?.status==='unavailable'?'this move cannot feint.':'no timing in the guide; no matches for this route.'}</p>;
        })}
      </div>
    </>}
    <p id="feint-punish-help" className="safety-filter-note">
      {!supported?'The guide covers Plus bare hands only. This filter is inactive for swords.':!previous.length?'Add a move that leads into this slot to use feint punish ranges.':active?'30 FPS. Uses the guide’s measured impact, which can differ from displayed startup. Practice candidates, not confirmed punishes.':'Choose the defending class to find follow-ups after feinting the previous move.'}
    </p>
    {active&&<details className="safety-filter-note"><summary>Timing assumptions</summary><p>Immediate goldlink; defense starts 3F before the bait would hit. Boundaries are excluded, and both ends of a disputed timing must fit. Spacing and reaction timing still need testing. Faejin and Stagger have no measured recovery window in this guide.</p><a href={FEINT_PUNISH_SOURCE} target="_blank" rel="noreferrer">Open the source guide</a></details>}
  </div>;
}
