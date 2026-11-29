import {localPath} from '@/lib/local-path';
'use client';

import {useEffect,useRef,type ReactNode} from 'react';
import {Settings2,Save,Library,NotebookPen,LoaderCircle,Upload,Share2,Plus,GitBranch,BookOpen,Folder,MoreHorizontal,Trash2,MessageSquare,Undo2} from 'lucide-react';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import type {MoveControls} from './move-actions';
import {FullDeckOverview} from './builder-workspace';
import {DeckCompatibilityNotice} from './deck-compatibility-notice';
import type {BuilderOptions} from '@/lib/builder-options';
import {rulesetOf,placedCount,type Weapon,type DeckSlotIssue,type Deck} from '@/lib/deck';
import {createOverviewRotation} from '@/lib/overview-orientation';

/** A normal app screen, not a dialog or a layer over the regular builder. */
export function DeckOverviewScreen({deck,selectedSlot,layout,onSelect,onEdit,onLayout,onOptions,onNotes,onFolder,onTools,onNameChange,onNameBlur,onWeaponChange,status,onSave,onSaveCopy,onSavedDecks,onImport,onShare,onNew,onDelete,onUndo,canUndo,onVariations,onGuidelines,saving=false,saveError='',updateAction,controls,issues}:{
 deck:Deck;
 selectedSlot:number|null;
 layout:BuilderOptions['overviewLayout'];
 onSelect:(slot:number)=>void;
 onEdit:(slot:number)=>void;
 onLayout:(layout:BuilderOptions['overviewLayout'])=>void;
 onOptions:()=>void;
 onNotes:()=>void;
 onFolder:()=>void;
 onTools:()=>void;
 onNameChange:(name:string)=>void;
 onNameBlur:()=>void;
 onWeaponChange:(weapon:Weapon)=>void;
 status:string;
 onSave:()=>void;
 onSaveCopy:()=>void;
 onSavedDecks:()=>void;
 onImport:()=>void;
 onShare:()=>void;
 onNew:()=>void;
 onDelete:()=>void;
 onUndo:()=>void;
 canUndo:boolean;
 onVariations?:()=>void;
 onGuidelines?:()=>void;
 saving?:boolean;
 saveError?:string;
 updateAction?:ReactNode;
 controls:MoveControls;
 issues:DeckSlotIssue[];
}) {
 const rotation=useRef<ReturnType<typeof createOverviewRotation>|null>(null);
 useEffect(()=>{
  if(!window.matchMedia('(pointer: coarse)').matches)return;
  const root=document.documentElement;
  const session=createOverviewRotation({
   orientation:screen.orientation as ScreenOrientation&{lock?:(orientation:'landscape')=>Promise<void>},
   isFullscreen:()=>!!document.fullscreenElement,
   requestFullscreen:root.requestFullscreen?()=>root.requestFullscreen():undefined,
   exitFullscreen:document.exitFullscreen?()=>document.exitFullscreen():undefined
  });
  rotation.current=session;
  return()=>{rotation.current=null;void session.release();};
 },[]);
 useEffect(()=>{if(layout!=='landscape'&&layout!=='classic')void rotation.current?.release();},[layout]);
 function changeLayout(next:BuilderOptions['overviewLayout']){
  onLayout(next);
  if(next==='landscape'||next==='classic')void rotation.current?.request();else void rotation.current?.release();
 }
 return <div className="overview-screen-frame" data-layout={layout}><main className="deck-overview-screen" aria-labelledby="deck-overview-title">
  <header className="full-overview-header">
   <div className="editor-heading">
    <h1 id="deck-overview-title">{rulesetOf(deck)==='plus'?'Plus':'Standard'} overview</h1>
    <input className="overview-deck-name" aria-label="Deck name" title="Edit deck name" maxLength={80} value={deck.name} onChange={e=>onNameChange(e.target.value)} onFocus={e=>e.target.select()} onBlur={onNameBlur} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>
    <nav className="edition-switch overview-edition-switch" aria-label="Game edition"><a href={localPath('')+'?edition=standard'} aria-current={rulesetOf(deck)==='standard'?'page':undefined}>Standard</a><a href={localPath('')+'?edition=plus'} aria-current={rulesetOf(deck)==='plus'?'page':undefined}>Absolver Plus</a></nav>
    <div className="overview-header-actions"><button type="button" className="icon-button" aria-label="Deck tools" onClick={onTools}><MoreHorizontal size={20}/></button><button type="button" className="icon-button" aria-label="Builder options" onClick={onOptions}><Settings2 size={18}/></button>{updateAction}</div>
   </div>
   <div className="overview-layout-bar">
    <label htmlFor="overview-layout">Layout</label>
    <NativeSelect id="overview-layout" aria-label="Overview layout" className="choice" value={layout} onChange={e=>changeLayout(e.target.value as BuilderOptions['overviewLayout'])}>
     <NativeSelectOption value="auto">Auto · rotate your phone</NativeSelectOption>
     <NativeSelectOption value="portrait">Portrait · four rows</NativeSelectOption>
     <NativeSelectOption value="landscape">Landscape · 2 × 2</NativeSelectOption>
     <NativeSelectOption value="classic">Game layout · strings &amp; alternates</NativeSelectOption>
    </NativeSelect>
    <label htmlFor="overview-weapon">Weapon</label>
    <NativeSelect id="overview-weapon" aria-label="Deck weapon" className="choice" value={deck.weapon} onChange={e=>onWeaponChange(e.target.value as Weapon)}>
     <NativeSelectOption value="barehands">Bare hands</NativeSelectOption>
     <NativeSelectOption value="sword">Sword</NativeSelectOption>
    </NativeSelect>
    <span className="overview-deck-status">{placedCount(deck)} / 16 moves · {status}</span>
   </div>
   {saveError&&<div className="overview-save-error" role="alert"><p>{saveError}</p><div className="error-actions"><button disabled={saving||issues.length>0} onClick={onSave}>Retry</button><button disabled={saving||issues.length>0} onClick={onSaveCopy}>Save as new copy</button></div></div>}
   <DeckCompatibilityNotice deck={deck} issues={issues} onFix={onEdit}/>
  </header>
  <FullDeckOverview deck={deck} controls={controls} issues={issues} selectedSlot={selectedSlot} onSelect={onSelect} onEdit={onEdit} layout={layout} actions={<>
   <button type="button" className="primary-button" onClick={onSave} disabled={saving||!deck.name.trim()||issues.length>0} title={issues.length?'Fix mismatched moves before saving':undefined} aria-busy={saving}>{saving?<LoaderCircle className="spin" size={20}/>:<Save size={20}/>}<span>{saving?'Saving…':'Save deck'}</span></button>
   <button type="button" className="overview-button" onClick={onSavedDecks}><Library size={20}/><span>Saved decks</span></button>
   <button type="button" className="overview-button" onClick={onNotes}><NotebookPen size={20}/><span>Notes</span></button>
   <button type="button" className="overview-button" onClick={onFolder}><Folder size={20}/><span>Folder</span></button>
   <button type="button" className="overview-button overview-utility-button" onClick={onImport}><Upload size={20}/><span>Import</span></button>
   <button type="button" className="overview-button overview-utility-button" onClick={onShare}><Share2 size={20}/><span>Share</span></button>
   <button type="button" className="overview-button overview-utility-button" onClick={onNew}><Plus size={20}/><span>New</span></button>
   {onVariations&&<button type="button" className="overview-button overview-utility-button" onClick={onVariations}><GitBranch size={20}/><span>Variations</span></button>}
   <button type="button" className="overview-button overview-utility-button" onClick={onUndo} disabled={!canUndo} aria-label="Undo last move change" title={canUndo?'Undo last move change':'No move changes to undo'}><Undo2 size={20}/><span>Undo</span></button>
   {onGuidelines&&<button type="button" className="overview-button overview-utility-button" onClick={onGuidelines}><BookOpen size={20}/><span>Guidelines</span></button>}
   <button type="button" className="overview-button overview-utility-button deck-delete-button" onClick={onDelete} disabled={saving}><Trash2 size={20}/><span>Delete deck</span></button>
  </>}/>
 </main></div>;
}
