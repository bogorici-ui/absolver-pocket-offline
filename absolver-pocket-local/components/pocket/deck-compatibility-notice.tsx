'use client';

import {AlertTriangle} from 'lucide-react';
import {LABELS,STANCES,slotOrigin,type Deck,type DeckSlotIssue} from '@/lib/deck';

/** Derived from the draft only; no timer, storage write or network request. */
export function DeckCompatibilityNotice({deck,issues,onFix}:{deck:Deck;issues:DeckSlotIssue[];onFix:(slot:number)=>void}) {
 if(!issues.length)return null;
 const first=issues[0];
 let repair=first.slot;
 while(repair%4>0&&!slotOrigin(deck,repair))repair--;
 return <div className="deck-compatibility-notice" role="status">
  <AlertTriangle size={18} aria-hidden="true"/>
  <div><strong>Fix mismatched moves before saving</strong><p>{issues.length} {issues.length===1?'move needs':'moves need'} attention. Your other moves are kept in place.</p><span>{LABELS[STANCES[Math.floor(first.slot/4)]]} · {first.slot%4===3?'Alternate':`Attack ${first.slot%4+1}`}: {first.message}</span></div>
  <button type="button" onClick={()=>onFix(repair)}>Fix sequence</button>
 </div>;
}
