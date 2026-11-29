'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Search, Swords, Library, Layers3, Save, Share2, Download, Upload, Info, X, Check, ArrowRight, ChevronRight, Trash2, Copy, Settings2, AlertCircle, LoaderCircle, CircleHelp, GitBranch, BookOpen, Folder, NotebookPen, WifiOff, Undo2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from '@/components/ui/command';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Toaster, toast } from 'sonner';
import { StanceMark, Art, MoveIcon } from '@/components/pocket/move-icon';
import { FrameTimings } from '@/components/pocket/frame-timings';
import { DeckCompatibilityNotice } from '@/components/pocket/deck-compatibility-notice';
import { EditorSlotStrip, PinnedSlotContext, EndingQuadrantJump } from '@/components/pocket/builder-workspace';
import { GuidelinesScreen } from '@/components/pocket/guidelines-screen';
import { DeckOverviewScreen } from '@/components/pocket/deck-overview-screen';
import { DEFAULT_BUILDER_OPTIONS, readBuilderOptions, type BuilderOptions } from '@/lib/builder-options';
import { MultiChoice } from '@/components/pocket/multi-choice';
import { FeintPunishControls } from '@/components/pocket/feint-punish-filter';
import { feintPreviousKey, matchesFeintPunish, selectFeintPrevious, type FeintPunishFilter, type FeintPunishMatch } from '@/lib/feint-punish';
import { useDesktopLayout } from '@/hooks/use-desktop-layout';
import { PickerScrollContent } from '@/components/pocket/attack-context';
import { OfflineStatus } from '@/components/pocket/offline-status';
import { UpdateAppButton } from '@/components/pocket/update-app-button';
import { writeVerified } from '@/lib/app-update';
import {createMoveHistory,sameDeckMoves} from '@/lib/move-history';
import { DEVICE_KEY, DEVICE_EVENT, readDeviceDecks, saveOnDevice, deleteOnDevice } from '@/lib/device-decks';
import {deckSignature as signature,reconcileOpenDeck} from '@/lib/editor-state';
import { DeckVariations } from '@/components/pocket/deck-variations';
import { deckKey } from '@/lib/deck-variations';
import { SavedDeckCollection } from '@/components/pocket/saved-deck-collection';
import { readFolderCollection, moveDeckToFolder } from '@/lib/device-folders';
import { DeckFolderDialog } from '@/components/pocket/deck-folder-dialog';
import { rememberWorkspace, restoreWorkspace, type WorkspaceTab } from '@/lib/workspace-state';
import { DeckSync } from '@/components/pocket/deck-sync';
import { DeckTransfer } from '@/components/pocket/deck-transfer';
import { exportJson,copyAppText } from '@/lib/app-runtime';
import { DataAccuracyNote } from '@/components/pocket/data-accuracy-note';
import {localPath} from '@/lib/local-path';
import { movesFor, groupMovesByEnding, moveSwapTargets, slotLabel, quadrantNames as QUADRANT_NAMES, availableMovesFor, isMoveAvailable, rulesetOf, BALISTAFREAK_SOURCE, FRAME_DATA_SOURCE, GOJI_FRAME_SOURCE, GOJI_FRAME_SNAPSHOT, STANCES, LABELS, SHORT, MODIFIERS, blankDeck, moveHeight, formatAdv, placedCount, slotOrigin, slotConnections, incomingAttacks, safetyFrameLimit, safetyBase, endStance, hitSide, matchingHitOrigin, matchesMoveCategories, moveSelectionIssue, planMovePlacement, usedMoveSlot, placeMove, removeMove, validateDeck, validateDraft, deckCompatibilityIssues, deckShareUrl, MAX_DECK_NOTES, decodeDeck, sourceNotes, type Deck, type Move, type Stance, type Weapon, type SafetyFilter, type Ruleset } from '@/lib/deck';

const draftKey=(ruleset:Ruleset)=>ruleset==='plus'?'absolver-pocket-local-plus-draft-v1':'absolver-pocket-local-draft-v1';
const UPDATE_VIEW_KEY='absolver-pocket-local-update-view-v1';
// Display order only: keep the saved deck's slot/stance indices unchanged.
const PICKER_QUADRANTS:readonly Stance[]=['FRONT_RIGHT','FRONT_LEFT','BACK_RIGHT','BACK_LEFT'];
const pretty=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
function Choice({label,value,onChange,options}:{label:string;value:string;onChange:(s:string)=>void;options:[string,string][]}){
 const desktop=useDesktopLayout();
 const control=<NativeSelect aria-label={label} className="choice" value={value} onChange={e=>onChange(e.target.value)} onKeyDown={e=>e.stopPropagation()}>{options.map(([v,l])=><NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}</NativeSelect>;
 return desktop?<label className="desktop-choice"><span className="desktop-filter-label">{label.replace(/^Filter /,'')}</span>{control}</label>:control;
}
// Own filters above the sheet and tab lifecycles, so changing or reopening a
// slot keeps every selection. The catalog has its own independent filters.
function useMoveFilters(){
 const [query,setQuery]=useState(''),[style,setStyle]=useState('all'),[trait,setTrait]=useState('all'),[sort,setSort]=useState('startup'),[weapon,setWeapon]=useState('all');
 const [heights,setHeights]=useState<string[]>([]),[types,setTypes]=useState<string[]>([]),[endings,setEndings]=useState<string[]>([]);
 const [direction,setDirection]=useState('all'),[catalogStart,setCatalogStart]=useState<Stance|'all'>('all');
 const [frameMode,setFrameMode]=useState('all'),[exact,setExact]=useState(''),[min,setMin]=useState(''),[max,setMax]=useState('');
 const [safety,setSafety]=useState<SafetyFilter>('all');
 const [feintPunish,setFeintPunish]=useState<FeintPunishFilter>('all'),[feintMatch,setFeintMatch]=useState<FeintPunishMatch>('all');
 const [feintPrevious,setFeintPrevious]=useState<string[]>([]);
 const [swordOnly,setSwordOnly]=useState(false);
 const [filtersOpen,setFiltersOpen]=useState(false);
 return useMemo(()=>({query,setQuery,style,setStyle,trait,setTrait,sort,setSort,weapon,setWeapon,heights,setHeights,types,setTypes,endings,setEndings,direction,setDirection,catalogStart,setCatalogStart,frameMode,setFrameMode,exact,setExact,min,setMin,max,setMax,safety,setSafety,feintPunish,setFeintPunish,feintMatch,setFeintMatch,feintPrevious,setFeintPrevious,swordOnly,setSwordOnly,filtersOpen,setFiltersOpen}),[query,style,trait,sort,weapon,heights,types,endings,direction,catalogStart,frameMode,exact,min,max,safety,feintPunish,feintMatch,feintPrevious,swordOnly,filtersOpen]);
}
function restoreMoveFilters(filters:ReturnType<typeof useMoveFilters>,saved:unknown){
 if(!saved||typeof saved!=='object')return;
 const state=filters as unknown as Record<string,unknown>;
 for(const [key,value] of Object.entries(saved)){
  const current=state[key],setter=state[`set${key.charAt(0).toUpperCase()}${key.slice(1)}`];
  if(typeof setter!=='function'||typeof current==='function')continue;
  const valid=Array.isArray(current)?Array.isArray(value)&&value.every(item=>typeof item==='string'):typeof current===typeof value&&['string','boolean'].includes(typeof current);
  if(valid)(setter as (value:unknown)=>void)(value);
 }
}
const MoveBrowser=memo(function MoveBrowser({deck,slot,onInspect,onChoose,onNavigate,onUndo,canUndo=false,colors,showType,preferredPreviousSlot,filters,showSearchBar,showEndingJump=false}:{deck:Deck;slot:number|null;onInspect:(m:Move)=>void;onChoose?:(m:Move)=>void;onNavigate?:(slot:number)=>void;onUndo?:()=>void;canUndo?:boolean;colors:boolean;showType:boolean;preferredPreviousSlot?:number|null;showSearchBar:boolean;showEndingJump?:boolean;filters:ReturnType<typeof useMoveFilters>}){
 const desktop=useDesktopLayout();
 const {query:storedQuery,setQuery,style,setStyle,trait,setTrait,sort,setSort,weapon,setWeapon,heights,setHeights,types,setTypes,endings,setEndings,direction,setDirection,catalogStart,setCatalogStart,frameMode,setFrameMode,exact,setExact,min,setMin,max,setMax,safety,setSafety,feintPunish,setFeintPunish,feintMatch,setFeintMatch,feintPrevious,setFeintPrevious,swordOnly,setSwordOnly,filtersOpen,setFiltersOpen}=filters;
 const query=showSearchBar?storedQuery:'';
 const searchTerm=query.toLowerCase();
 const edition=rulesetOf(deck),catalogWeapon=slot!==null?deck.weapon:weapon==='all'?undefined:weapon as Weapon;
 const MOVES=useMemo(()=>availableMovesFor(edition,catalogWeapon),[edition,catalogWeapon]);
 const STARTUP_FRAMES=useMemo(()=>[...new Set(MOVES.map(m=>m.frames.startup))].sort((a,b)=>a-b),[MOVES]);
 const [safetyPreviousSlot,setSafetyPreviousSlot]=useState<number|null>(preferredPreviousSlot??null);
 const origin=useMemo(()=>slot===null?null:slotOrigin(deck,slot),[deck,slot]);
 const previousAttacks=useMemo(()=>slot===null?[]:incomingAttacks(deck,slot),[deck,slot]);
 const previousAttack=previousAttacks.find(attack=>attack.slot===safetyPreviousSlot)??previousAttacks[0]??null;
 const previousMove=previousAttack?.move??null;
 const selectedFeintPrevious=useMemo(()=>selectFeintPrevious(previousAttacks,slot??-1,feintPrevious),[previousAttacks,slot,feintPrevious]);
 const feintPreviousMoves=useMemo(()=>selectedFeintPrevious.flatMap(attack=>attack.move?[attack.move]:[]),[selectedFeintPrevious]);
 const feintActive=edition==='plus'&&slot!==null&&deck.weapon==='barehands'&&previousAttacks.length>0&&feintPunish!=='all';
 const baseFrames=safetyBase(rulesetOf(deck));
 const safetyLimit=safetyFrameLimit(previousMove,safety,rulesetOf(deck));
 const pool=useMemo(()=>MOVES.filter(m=>slot===null?(weapon==='all'||!!m.stance[weapon as Weapon]):!!origin&&!!endStance(m,deck.weapon,origin)&&(slot%4!==3||endStance(m,deck.weapon,origin)!==origin)),[MOVES,slot,weapon,origin,deck.weapon]);
 const swordFilterActive=slot!==null&&deck.weapon==='sword'&&swordOnly;
 const sortStatField=sort==='damage'?'damage':sort==='range'?'range':sort==='guard-damage'?'staminaDamage':null;
 const sortStatLabel=sort==='range'?'Range':sort==='guard-damage'?'Guard damage':'Damage';
 const filtered=useMemo(()=>pool.filter(m=>(!swordFilterActive||!m.stance.barehands)&&(!searchTerm||`${m.name} ${m.style} ${m.modifiers.map(x=>MODIFIERS[x]??x).join(' ')}`.toLowerCase().includes(searchTerm))&&!!matchingHitOrigin(m,slot===null?weapon as Weapon|'all':deck.weapon,origin??catalogStart,direction,endings)&&(style==='all'||m.style===style)&&matchesMoveCategories(m,heights,types)&&(trait==='all'||m.modifiers.includes(trait))&&(safetyLimit===null||m.frames.startup<=safetyLimit)&&(!feintActive||matchesFeintPunish(m,feintPreviousMoves,feintPunish,feintMatch))&&(frameMode!=='exact'||exact===''||m.frames.startup===Number(exact))&&(frameMode!=='range'||((min===''||m.frames.startup>=Number(min))&&(max===''||m.frames.startup<=Number(max))))).sort((a,b)=>{
  const diff=sortStatField?((b[sortStatField]??-1)-(a[sortStatField]??-1)||a.frames.startup-b.frames.startup):sort==='slowest'?b.frames.startup-a.frames.startup:sort==='hit'?b.frames.advantage.hit-a.frames.advantage.hit:sort==='block'?b.frames.advantage.guard-a.frames.advantage.guard:a.frames.startup-b.frames.startup;
  return diff||a.name.localeCompare(b.name)||a.id-b.id;
 }),[pool,swordFilterActive,searchTerm,slot,weapon,deck.weapon,origin,catalogStart,direction,endings,style,heights,types,trait,safetyLimit,feintActive,feintPreviousMoves,feintPunish,feintMatch,frameMode,exact,min,max,sort,sortStatField]);
 const missingStatCount=sortStatField?filtered.filter(move=>move[sortStatField]===undefined).length:0;
 const hasFilters=swordFilterActive||!!query||style!=='all'||trait!=='all'||sort!=='startup'||weapon!=='all'||heights.length>0||types.length>0||endings.length>0||direction!=='all'||catalogStart!=='all'||frameMode!=='all'||safety!=='all'||feintActive;
 function clearFilters(){setSwordOnly(false);setDirection('all');setCatalogStart('all');setQuery('');setStyle('all');setHeights([]);setTypes([]);setTrait('all');setEndings([]);setFrameMode('all');setExact('');setMin('');setMax('');setWeapon('all');setSafety('all');setFeintPunish('all');setFeintMatch('all');setFeintPrevious([]);setSort('startup');}
 const filterCount=[swordFilterActive,style!=='all',heights.length>0,types.length>0,trait!=='all',direction!=='all',endings.length>0,frameMode!=='all',safety!=='all',feintActive,weapon!=='all',catalogStart!=='all'].filter(Boolean).length;
 const renderMove=(m:Move)=>{
     const fromSlot=slot===null?null:usedMoveSlot(deck,slot,m.id);
     const issue=slot===null?null:moveSelectionIssue(deck,slot,m.id);
     const usedLabel=fromSlot===null?'':`Move from ${slotLabel(fromSlot)}`;
     const shownOrigin=origin??((direction!=='all'||catalogStart!=='all'||endings.length)?matchingHitOrigin(m,weapon as Weapon|'all',catalogStart,direction,endings):undefined);
     const shownWeapon=origin?deck.weapon:weapon!=='all'?weapon as Weapon:shownOrigin&&endStance(m,'barehands',shownOrigin)&&(!endings.length||endings.includes(endStance(m,'barehands',shownOrigin)!))?'barehands':'sword';
     return <CommandItem key={m.id} value={String(m.id)} disabled={!!issue} title={issue??(usedLabel||undefined)} aria-label={`${slot===null?'Inspect':fromSlot!==null?'Move here:':'Equip'} ${m.name}, ${m.frames.startup} frames${fromSlot!==null?`, from ${slotLabel(fromSlot)}`:''}`} onSelect={()=>slot===null?onInspect(m):onChoose?.(m)} className={`move-result move-tile ${issue?'already-used':''}`}>
      <span className="move-tile-top"><span>{pretty(m.style)}</span><strong>{m.frames.startup}<small>F</small></strong></span>
      {shownOrigin?<MoveIcon move={m} origin={shownOrigin} weapon={shownWeapon}/>:<Art move={m} showFeint/>}
      {!shownOrigin&&<span className="catalog-advantages">H {formatAdv(m.frames.advantage.hit)} · B {formatAdv(m.frames.advantage.guard)}</span>}
      <span className="move-result-body"><span className="move-title">{m.name}{m.duplicateName&&<span className="source-flag" title="Multiple source records"><Info size={13}/></span>}</span>{showType&&<span className="move-sub">{moveHeight(m)} · {m.type}</span>}<span className="move-bottom"><span>{m.modifiers.map(t=>MODIFIERS[t]??t).join(' · ')}</span>{fromSlot!==null&&<span className="used-tag">{usedLabel}</span>}</span>{slot===null&&shownOrigin&&<span className="move-sub">From {LABELS[shownOrigin].toLowerCase()}</span>}</span>
     </CommandItem>;
 };
 const grouped=useMemo(()=>origin?groupMovesByEnding(filtered,deck.weapon,origin):null,[filtered,deck.weapon,origin]);
 const results=useMemo(()=>grouped?PICKER_QUADRANTS.map(ending=>{
   const matches=grouped[ending];
   return matches.length>0?<CommandGroup key={ending} className="ending-move-group" data-ending-quadrant={ending} heading={<span className="ending-group-heading"><span>Ends in <StanceMark stance={ending}/><strong>{LABELS[ending]}</strong></span><small>{matches.length} moves</small></span>}>{matches.map(renderMove)}</CommandGroup>:null;
 }):<div className="ungrouped-move-grid">{filtered.map(renderMove)}</div>,[grouped,filtered,deck,slot,origin,direction,catalogStart,endings,weapon,showType,onChoose,onInspect]);
 const swordToggle=slot!==null&&deck.weapon==='sword'?<button type="button" className="sword-only-toggle" aria-label="Sword moves only" aria-pressed={swordOnly} title={swordOnly?'Showing sword moves only. Turn off for all compatible moves.':'Show only moves with a sword in the artwork.'} onClick={()=>setSwordOnly(value=>!value)}><Swords size={16}/><span>Sword only</span></button>:null;
 const filterControls=<>
   {!desktop&&swordToggle&&<div className="mobile-sword-filter">{swordToggle}</div>}
   <div className="filter-grid">
    {slot===null&&<Choice label="Filter weapon" value={weapon} onChange={setWeapon} options={[["all","All weapons"],["barehands","Bare hands"],["sword","Sword-compatible"]]}/>}
    <Choice label="Filter style" value={style} onChange={setStyle} options={[["all","All styles"],...['forsaken','windfall','kahlt','stagger','faejin'].map(s=>[s,pretty(s)] as [string,string])]}/>
    <MultiChoice label="Filter height" allLabel="All heights" values={heights} onChange={setHeights} options={[["high","High"],["mid","Mid"],["low","Low"]]}/>
    <MultiChoice label="Filter attack type" allLabel="All types" values={types} onChange={setTypes} options={[["thrust","Thrust"],["horizontal","Horizontal"],["vertical","Vertical"]]}/>
    <Choice label="Filter property" value={trait} onChange={setTrait} options={[["all","All properties"],...Object.entries(MODIFIERS)]}/>
    <Choice label="Filter hit direction" value={direction} onChange={setDirection} options={[["all","All hit directions"],["Left","Left"],["Right","Right"],["Both","Both"]]}/>
    {slot===null&&<Choice label="Filter starting quadrant" value={catalogStart} onChange={v=>setCatalogStart(v as Stance|'all')} options={[["all","Any starting quadrant"],...STANCES.map(s=>[s,`From ${LABELS[s].toLowerCase()}`] as [string,string])]}/>}
    <MultiChoice label="Filter ending quadrant" allLabel="Any ending quadrant" values={endings} onChange={setEndings} options={STANCES.map(s=>[s,LABELS[s]] as [string,string])} summary={<span className="multi-ending-icons">{endings.map(s=><StanceMark key={s} stance={s as Stance}/>)}</span>}/>
   </div>
   {direction!=='all'&&<p className="direction-filter-note">{slot===null&&catalogStart==='all'?'Matches any valid starting quadrant. ':''}{direction==='Both'?'Hits from both sides.':'Includes moves that hit from both sides.'}</p>}
   <p className="multi-filter-help">Heights, types and endings: select one or more. Matches any selected option in each filter.</p>
   {slot!==null&&<div className="safety-filter">
    {previousAttacks.length>1&&<div className="safety-source">
     <label htmlFor="safety-previous-move">Calculate after</label>
     <NativeSelect id="safety-previous-move" aria-label="Previous move for safety" className="choice" value={String(previousAttack!.slot)} onChange={e=>setSafetyPreviousSlot(Number(e.target.value))} onKeyDown={e=>e.stopPropagation()}>
      {previousAttacks.map(attack=><NativeSelectOption key={attack.slot} value={String(attack.slot)}>{attack.move!.name} · {LABELS[STANCES[Math.floor(attack.slot/4)]]} · {attack.slot%4===3?'Alternate':`Attack ${attack.slot%4+1}`}</NativeSelectOption>)}
     </NativeSelect>
    </div>}
    <NativeSelect aria-label="Safety filter" aria-describedby="safety-filter-help" className="choice" disabled={!previousMove} value={safety} onChange={e=>setSafety(e.target.value as SafetyFilter)} onKeyDown={e=>e.stopPropagation()}>
     <NativeSelectOption value="all">Any safety</NativeSelectOption>
     <NativeSelectOption value="block">Safe on block</NativeSelectOption>
     <NativeSelectOption value="hit">Safe on hit</NativeSelectOption>
     <NativeSelectOption value="frame-trap-hit">Frame trap on hit</NativeSelectOption>
     <NativeSelectOption value="frame-trap-block">Frame trap on block</NativeSelectOption>
     <NativeSelectOption value="confirm">Confirm</NativeSelectOption>
    </NativeSelect>
    <p id="safety-filter-help" className="safety-filter-note" role="status">{
     !previousMove?'Add a move that leads into this slot to use this filter.':
     safetyLimit===null?<>Uses the previous move: <strong>{previousMove.name}</strong>.</>:
     safety==='confirm'?<>After <strong>{previousMove.name}</strong>: startup ≤ <strong>{safetyLimit}F</strong> (higher advantage: hit {formatAdv(previousMove.frames.advantage.hit)}F / block {formatAdv(previousMove.frames.advantage.guard)}F).</>:
     safety==='frame-trap-hit'||safety==='frame-trap-block'?<>After <strong>{previousMove.name}</strong>: startup ≤ <strong>{safetyLimit}F</strong> ({formatAdv(previousMove.frames.advantage[safety==='frame-trap-block'?'guard':'hit'])}F on {safety==='frame-trap-block'?'block':'hit'} + 2F).</>:
     <>After <strong>{previousMove.name}</strong>: startup ≤ <strong>{safetyLimit}F</strong> ({baseFrames}F {safetyLimit<baseFrames?'−':'+'} {Math.abs(safetyLimit-baseFrames)}F on {safety==='block'?'block':'hit'}).</>
    }</p>
   </div>}
   {slot!==null&&edition==='plus'&&<FeintPunishControls slot={slot} weapon={deck.weapon} previous={previousAttacks} selected={selectedFeintPrevious}
    selectedKeys={feintPrevious.filter(key=>previousAttacks.some(attack=>feintPreviousKey(slot,attack)===key))} onPreviousChange={setFeintPrevious}
    value={feintPunish} onChange={setFeintPunish} match={feintMatch} onMatchChange={setFeintMatch}/>}
   <div className="frame-filter">
    <Choice label="Startup frame filter" value={frameMode} onChange={setFrameMode} options={[["all","Any startup frames"],["exact","Exact startup frames"],["range","Startup frame range"]]}/>
    {frameMode==='exact'&&<div className="frame-values"><Choice label="Exact startup frames" value={exact} onChange={setExact} options={[["","Choose frames"],...STARTUP_FRAMES.map(n=>[String(n),`${n} frames`] as [string,string])]}/></div>}
    {frameMode==='range'&&<div className="frame-values frame-bounds"><Choice label="Minimum startup frames" value={min} onChange={value=>{setMin(value);if(value&&max&&Number(value)>Number(max))setMax(value);}} options={[["","Min: Any"],...STARTUP_FRAMES.map(n=>[String(n),`Min: ${n}F`] as [string,string])]}/><span>–</span><Choice label="Maximum startup frames" value={max} onChange={value=>{setMax(value);if(value&&min&&Number(value)<Number(min))setMin(value);}} options={[["","Max: Any"],...STARTUP_FRAMES.map(n=>[String(n),`Max: ${n}F`] as [string,string])]}/></div>}
   </div>
 </>;
 return <div className="move-browser tile-browser">
  <Command shouldFilter={false} className="move-command" data-search-visible={showSearchBar}>
   {showSearchBar&&<CommandInput aria-label="Search moves" placeholder="Search moves…" value={query} onValueChange={setQuery} className="move-search"/>}
   {desktop?<aside className="desktop-filter-panel" tabIndex={0} aria-label="Move filters" onKeyDown={e=>e.stopPropagation()}><div className="desktop-filter-heading"><strong><Settings2 size={17}/>Filters {filterCount>0&&<small>{filterCount}</small>}</strong>{swordToggle}{hasFilters&&<button type="button" onClick={clearFilters}>Reset</button>}</div>{filterControls}</aside>:<Accordion type="single" collapsible value={filtersOpen?'filters':''} onValueChange={value=>setFiltersOpen(value==='filters')} className="move-filter-panel">
    <AccordionItem value="filters"><AccordionTrigger className="move-filter-toggle"><span><Settings2 size={17}/>Filters {filterCount>0&&<small>{filterCount} active</small>}</span></AccordionTrigger><AccordionContent className="move-filter-content">
   {filterControls}
   </AccordionContent></AccordionItem></Accordion>}
   <div className="move-results-toolbar" onKeyDown={e=>e.stopPropagation()}>
    {showEndingJump&&slot!==null&&onNavigate&&<EndingQuadrantJump deck={deck} slot={slot} onNavigate={onNavigate}/>}
    <div className="results-line"><span>{filtered.length} {slot===null?'moves':'compatible'}</span><Choice label="Sort moves" value={sort} onChange={setSort} options={[["startup","Fastest first"],["slowest","Slowest first"],["damage","Highest damage"],["range","Highest range (m)"],["guard-damage","Highest guard damage"],["hit","Highest hit advantage"],["block","Highest block advantage"]]}/></div>
    {slot!==null&&onUndo&&<button type="button" className="secondary-button picker-undo-button" onClick={onUndo} disabled={!canUndo} aria-label="Undo last move change" title={canUndo?'Undo last move change':'No move changes to undo'}><Undo2 size={18}/><span>Undo</span></button>}
    {missingStatCount>0&&<p className="sort-data-note" role="status">{missingStatCount===filtered.length?`${sortStatLabel} data is not listed for these moves yet. Showing fastest first.`:`${sortStatLabel} is not listed for ${missingStatCount} ${missingStatCount===1?'move':'moves'}; these appear last.`}</p>}
   </div>
   {!desktop&&hasFilters&&<button type="button" className="clear-filters active-filter-reset" onClick={clearFilters}>Clear filters</button>}
   <CommandList className="moves-list">
    <CommandEmpty>No matching moves. Try changing your filters.</CommandEmpty>
    {results}
   </CommandList>
  </Command>
 </div>;
});

export default function DeckApp({ruleset='standard'}:{ruleset?:Ruleset}){
 const isPlus=ruleset==='plus',MOVES=movesFor(ruleset),availableMoves=useMemo(()=>availableMovesFor(ruleset),[ruleset]),DRAFT_KEY=draftKey(ruleset);
 const newDeck=(weapon:Weapon='barehands')=>blankDeck(weapon,ruleset);
 const [deck,setDeck]=useState<Deck>(()=>newDeck());const [savedSig,setSavedSig]=useState(()=>signature(deck));const [tab,setTab]=useState('deck');const [slot,setSlot]=useState<number|null>(null);const [inspect,setInspect]=useState<Move|null>(null);const [detailOrigin,setDetailOrigin]=useState<Stance>('FRONT_RIGHT');const [detailWeapon,setDetailWeapon]=useState<Weapon>('barehands');
 const [saved,setSaved]=useState<Deck[]>([]);const [loadError,setLoadError]=useState('');const [saving,setSaving]=useState(false);const [saveError,setSaveError]=useState('');const [ready,setReady]=useState(false);const [share,setShare]=useState(false);const [importOpen,setImportOpen]=useState(false);const [importText,setImportText]=useState('');const [importError,setImportError]=useState('');const [about,setAbout]=useState(false);const [settings,setSettings]=useState(false);const colors=true,showType=true;const [confirm,setConfirm]=useState<{title:string;description:string;actionLabel?:string;action:()=>void;saveBeforeLeaving?:boolean}|null>(null);
 const [guidelinesOpen,setGuidelinesOpen]=useState(false);
 const [notesOpen,setNotesOpen]=useState(false),[folderOpen,setFolderOpen]=useState(false),[toolsOpen,setToolsOpen]=useState(false),[offlineOpen,setOfflineOpen]=useState(false);
 const [variationSource,setVariationSource]=useState<Deck|null>(null);
 const closeVariations=useCallback(()=>setVariationSource(null),[]);
 const [builderOptions,setBuilderOptions]=useState<BuilderOptions>(DEFAULT_BUILDER_OPTIONS);
 const [overviewSelection,setOverviewSelection]=useState<number|null>(null);
 const fittedOverview=tab==='deck'&&slot===null;
 const tabScroll=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(tabScroll.current)tabScroll.current.scrollTop=0;},[tab]);
 function updateBuilderOptions(patch:Partial<BuilderOptions>){setBuilderOptions(value=>({...value,...patch}));}
 const session=useRef(0);const deckRef=useRef(deck);deckRef.current=deck;const sigRef=useRef(savedSig);sigRef.current=savedSig;
 const [moveHistory]=useState(()=>createMoveHistory());
 const [canUndo,setCanUndo]=useState(false);
 const clearMoveHistory=useCallback(()=>{moveHistory.clear();setCanUndo(false);},[moveHistory]);
 const refreshingApp=useRef(false);
 const pickerTitle=useRef<HTMLHeadingElement>(null);
 const [entrySlot,setEntrySlot]=useState<number|null>(null);
 const pickerFilters=useMoveFilters(),catalogFilters=useMoveFilters();
 const deckSignature=useMemo(()=>signature(deck),[deck]);
 const dirty=deckSignature!==savedSig;
 const compatibilityIssues=useMemo(()=>deckCompatibilityIssues(deck),[deck.slots,deck.weapon,deck.ruleset]);
 const saveBlocked=compatibilityIssues.length>0;
 const swapTargets=useMemo(()=>moveSwapTargets(deck,compatibilityIssues),[deck.slots,deck.weapon,deck.ruleset,compatibilityIssues]);
 const [swapSource,setSwapSource]=useState<{slot:number;move:Move}|null>(null);
 const openSwap=useCallback((index:number)=>{
  const current=deckRef.current;
  const move=movesFor(rulesetOf(current))[current.slots[index]??-1];
  if(move)setSwapSource({slot:index,move});
 },[]);
 const destinations=swapSource&&MOVES[deck.slots[swapSource.slot]??-1]===swapSource.move?swapTargets[swapSource.slot]:[];
 function swapWith(target:number){
  if(!swapSource||!destinations.includes(target))return;
  const current=deckRef.current;
  if(current.slots!==deck.slots||current.weapon!==deck.weapon||rulesetOf(current)!==rulesetOf(deck)){
   setSwapSource(null);toast.error('The deck changed. Choose the swap again.');return;
  }
  const slots=[...current.slots],from=swapSource.slot;
  [slots[from],slots[target]]=[slots[target],slots[from]];
  commit({...current,slots});
  setEntrySlot(null);setSwapSource(null);
  toast.success('Moves swapped.');
 }

 const commit=useCallback((next:Deck)=>{moveHistory.record(deckRef.current,next);setCanUndo(moveHistory.canUndo);deckRef.current=next;setDeck(next);setSaveError('');},[moveHistory]);
 const undoMove=useCallback(()=>{
  const restored=moveHistory.undo(deckRef.current);setCanUndo(moveHistory.canUndo);
  if(!restored)return;
  deckRef.current=restored;setDeck(restored);setSaveError('');setInspect(null);setSwapSource(null);setEntrySlot(null);
  if(slot!==null&&!slotOrigin(restored,slot)){const firstSlot=Math.floor(slot/4)*4;setSlot(firstSlot);setOverviewSelection(firstSlot);}
  toast.success('Last move change undone.');
 },[moveHistory,slot]);
 function openDeck(d:Deck){session.current++;clearMoveHistory();deckRef.current=d;setDeck(d);setSavedSig(d.id||d.deviceId?signature(d):signature(newDeck(d.weapon)));setSlot(null);setOverviewSelection(null);setSwapSource(null);setNotesOpen(false);setFolderOpen(false);setTab('deck');setSaveError('');}
 function showImport(){setImportText('');setImportError('');setImportOpen(true);}
 function protect(action:()=>void){if(signature(deckRef.current)!==sigRef.current){setSaveError('');setConfirm({title:'Leave this draft?',description:'Save this deck before continuing, or leave without saving your changes.',actionLabel:'Leave without saving',saveBeforeLeaving:true,action});}else action();}
 async function saveDraftAndContinue(){
  const pending=confirm;if(!pending?.saveBeforeLeaving||saving)return;
  try{await saveDeck();setConfirm(null);pending.action();}catch{/* Keep the draft and prompt open; saveDeck provides the error. */}
 }
 const openSlot=useCallback((nextSlot:number)=>{setEntrySlot(null);setSlot(nextSlot);setOverviewSelection(nextSlot);},[]);
 const jumpToSlot=useCallback((nextSlot:number,editingDeck:Deck=deckRef.current,previousSlot:number|null=slot)=>{
  if(!slotOrigin(editingDeck,nextSlot))return;
  setEntrySlot(previousSlot);setInspect(null);setSlot(nextSlot);setOverviewSelection(nextSlot);
  requestAnimationFrame(()=>pickerTitle.current?.focus({preventScroll:true}));
 },[slot]);
 useEffect(()=>{
  try{const prefs=JSON.parse(localStorage.getItem('absolver-pocket-local-settings')??'{}');setBuilderOptions(readBuilderOptions(prefs.builderOptions));}catch{}
  const params=new URLSearchParams(location.search);
  if(params.has('guidelines'))setGuidelinesOpen(true);
  const restored=restoreWorkspace(ruleset,location.search);
  if(restored.resumePlus){location.replace(localPath('')+'?edition=plus');return;}
  let resume=null;
  if(!params.has('deck'))try{resume=JSON.parse(sessionStorage.getItem(UPDATE_VIEW_KEY)??'null');}catch{}
  const resumeView=resume?.ruleset===ruleset||['deck','moves','saved'].includes(params.get('tab')??'');
  setTab(resumeView?restored.tab:'deck');
  if(params.has('deck')){
   try{const d=decodeDeck(location.href,ruleset);if(rulesetOf(d)!==ruleset){location.replace(`${localPath('')}?${new URLSearchParams({...Object.fromEntries(params),edition:rulesetOf(d)})}${location.hash}`);return;}setDeck(d);toast.success('Deck link opened. Save it to keep a copy.');window.history.replaceState(null,'',localPath('')+'?edition='+ruleset);}catch(e){setSaveError(e instanceof Error?e.message:'Could not open that deck link.');}
  }else{
   try{const data=JSON.parse(localStorage.getItem(DRAFT_KEY)??'null');if(data?.deck){const clean=validateDraft(data.deck);if(rulesetOf(clean)!==ruleset)throw new Error("Different game edition");setDeck({...data.deck,...clean});setSavedSig(typeof data.savedSig==='string'?data.savedSig:signature(newDeck()));if(restored.slot!==null&&slotOrigin(clean,restored.slot)){setOverviewSelection(restored.slot);if(resumeView)setSlot(restored.slot);}}}catch{}
   try{
    if(resume?.ruleset===ruleset){
     restoreMoveFilters(pickerFilters,resume.pickerFilters);restoreMoveFilters(catalogFilters,resume.catalogFilters);
     if(Number.isInteger(resume.overviewSelection)&&resume.overviewSelection>=0&&resume.overviewSelection<16)setOverviewSelection(resume.overviewSelection);
     if(Number.isInteger(resume.entrySlot)&&resume.entrySlot>=0&&resume.entrySlot<16)setEntrySlot(resume.entrySlot);
     sessionStorage.removeItem(UPDATE_VIEW_KEY);
    }
   }catch{/* An invalid view snapshot must not block the saved draft. */}
  }
  if(params.has('tab')||params.has('guidelines')){params.delete('tab');params.delete('guidelines');if(!params.has('deck'))window.history.replaceState(null,'',`${location.pathname}${params.size?'?'+params:''}${location.hash}`);}
  setReady(true);
 },[]);
 useEffect(()=>{if(!ready)return;try{localStorage.setItem(DRAFT_KEY,JSON.stringify({deck,savedSig}));}catch{}},[deck,savedSig,ready]);
 useEffect(()=>{if(ready)rememberWorkspace(ruleset,tab as WorkspaceTab,slot);},[ruleset,tab,slot,ready]);
 useEffect(()=>{if(!ready)return;try{localStorage.setItem('absolver-pocket-local-settings',JSON.stringify({colors,showType,builderOptions}));}catch{}},[colors,showType,builderOptions,ready]);
 useEffect(()=>{if(!dirty)return;const handle=(e:BeforeUnloadEvent)=>{if(refreshingApp.current)return;e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',handle);return()=>window.removeEventListener('beforeunload',handle);},[dirty]);
 function prepareAppReload(){
  if(!ready)throw new Error('Wait for your deck to finish opening, then try again.');
  try{
   writeVerified(localStorage,DRAFT_KEY,{deck:deckRef.current,savedSig:sigRef.current});
   writeVerified(localStorage,'absolver-pocket-local-settings',{colors,showType,builderOptions});
   rememberWorkspace(ruleset,tab as WorkspaceTab,slot);
   const view=restoreWorkspace(ruleset,`?edition=${ruleset}`);
   if(view.tab!==tab||view.slot!==(tab==='deck'?slot:null))throw new Error('Could not preserve the current view.');
   writeVerified(sessionStorage,UPDATE_VIEW_KEY,{ruleset,pickerFilters,catalogFilters,overviewSelection,entrySlot});
  }catch{throw new Error('Could not preserve your draft and editing position. Free some device storage or export your deck before trying again. The app has not been reloaded.');}
  refreshingApp.current=true;
 }
 const refreshDevice=useCallback(()=>{
  try{const all=readDeviceDecks();const visible=all.filter(d=>!d.deleted&&rulesetOf(d)===ruleset).sort((a,b)=>(b.updatedAt??'').localeCompare(a.updatedAt??''));setSaved(previous=>JSON.stringify(previous)===JSON.stringify(visible)?previous:visible);setLoadError('');
   const current=deckRef.current,resolved=reconcileOpenDeck(current,sigRef.current,all);
   if(resolved){
    const next=resolved.removed?blankDeck(current.weapon,ruleset):resolved.deck;
    if(resolved.removed){session.current++;clearMoveHistory();setSlot(null);setOverviewSelection(null);setSwapSource(null);setEntrySlot(null);setInspect(null);setNotesOpen(false);setFolderOpen(false);setVariationSource(null);}
    else if(!sameDeckMoves(current,next))clearMoveHistory();
    deckRef.current=next;sigRef.current=resolved.removed?signature(next):resolved.baseline;setSavedSig(sigRef.current);setDeck(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
   }
  }catch(e){setLoadError(e instanceof Error?e.message:'Could not read device storage.');}
 },[ruleset,clearMoveHistory]);
 useEffect(()=>{
  if(!ready)return;
  const refresh=()=>refreshDevice();
  const storage=(event:StorageEvent)=>{if(event.key===DEVICE_KEY||event.key===null)refreshDevice();};
  window.addEventListener(DEVICE_EVENT,refresh);window.addEventListener('storage',storage);
  refreshDevice();
  return()=>{window.removeEventListener(DEVICE_EVENT,refresh);window.removeEventListener('storage',storage);};
 },[ready,refreshDevice]);
 async function saveDeck(asCopy=false){
  const current=deckRef.current,token=session.current;setSaving(true);setSaveError('');
  try{
   if(deckCompatibilityIssues(current).length)throw new Error('Fix mismatched moves before saving. Your draft is kept on this device.');
   const local=saveOnDevice(current,asCopy);
   if(session.current===token){deckRef.current={...current,...local};sigRef.current=signature(local);setDeck(local);setSavedSig(signature(local));}
   toast.success(local.deviceId!==current.deviceId&&current.deviceId&&!asCopy?'A newer saved version was kept. Your draft was saved as a conflict copy.':'Deck saved on this device.');
   void navigator.storage?.persist?.().catch(()=>{});
   refreshDevice();return local;
  }catch(e){setSaveError(e instanceof Error?e.message:'Could not save. Export a JSON backup.');throw e;}finally{setSaving(false);}
 }

 function changeWeapon(weapon:Weapon){
  const current=deckRef.current;if(weapon===current.weapon)return;
  const action=()=>commit({...deckRef.current,weapon,slots:Array(16).fill(null)});
  if(placedCount(current))setConfirm({title:'Change deck weapon?',description:'Switching weapons clears this deck’s moves.',action});else action();
 }
 async function assignDeckFolder(folderId:string|null){
  if(folderId&&!readFolderCollection().folders.some(folder=>folder.id===folderId&&folder.ruleset===ruleset))throw new Error('Choose a folder from this game edition.');
  const local=await saveDeck();
  moveDeckToFolder(local,folderId);
  toast.success(folderId?'Deck saved in folder.':'Deck saved in Unfiled.');
 }

 async function prepareVariation(source:Deck):Promise<Deck>{
  const current=deckRef.current;
  if(deckKey(source)===deckKey(current))return await saveDeck();
  const local=readDeviceDecks().find(d=>deckKey(d)===deckKey(source)&&!d.deleted);
  if(!local)throw new Error('This deck was removed. Reopen Variations.');
  return local;
 }
 const inspectMove=useCallback((m:Move)=>{const current=deckRef.current;setInspect(m);const w=m.stance[current.weapon]?current.weapon:m.stance.barehands?'barehands':'sword';setDetailWeapon(w);setDetailOrigin(slot!==null?slotOrigin(current,slot)!:Object.keys(m.stance[w]||{})[0] as Stance);},[slot]);
 const equipMove=useCallback((m:Move)=>{
  if(slot===null)return;
  try{
   const previous=deckRef.current,editedSlot=slot;
   if(previous.slots[editedSlot]===m.id){setInspect(null);return;}
   const next=planMovePlacement(previous,editedSlot,m.id);
   const apply=()=>{
    const current=deckRef.current;
    if(signature(current)!==signature(previous)){toast.error('The deck changed. Choose the move again.');return;}
    const updated={...current,slots:next.deck.slots};
    commit(updated);setInspect(null);
    toast.success(`${m.name} ${next.fromSlot===null?'added':'moved'}.${deckCompatibilityIssues(updated).length?' Other moves kept. Fix mismatches before saving.':''}`);
   };
   if(next.fromSlot!==null){
    const replaced=MOVES[previous.slots[editedSlot]??-1];
    setInspect(null);
    setConfirm({title:`Move ${m.name} here?`,description:`Move it from ${slotLabel(next.fromSlot)} to ${slotLabel(editedSlot)}. Its old slot will be emptied.${replaced?` This replaces ${replaced.name}.`:''} Other moves stay in place; any mismatches must be fixed before saving.`,actionLabel:'Move here',action:apply});
   }else apply();
  }catch(e){toast.error(e instanceof Error?e.message:'Could not place that move.');}
 },[slot,MOVES,commit,jumpToSlot]);
 const clearSlot=useCallback((index:number)=>{
  const previous=deckRef.current;if(previous.slots[index]===null)return;
  const next=removeMove(previous,index);
  const apply=()=>{
   const current=deckRef.current;if(signature(current)!==signature(previous)){toast.error('The deck changed. Tap Remove again.');return;}
   commit({...current,slots:next.slots});setInspect(null);
   if(slot!==null&&!slotOrigin(next,slot)){setSlot(index);setEntrySlot(null);}
   toast.success('Attack removed.');
  };
  apply();
 },[slot,commit]);
 const moveControls=useMemo(()=>({swapTargets,onRemove:clearSlot,onSwap:openSwap}),[swapTargets,clearSlot,openSwap]);
 const shareLink=useMemo(()=>ready&&share&&!saveBlocked?deckShareUrl({...deck,name:deck.name.trim()||'Untitled deck'},location.origin):'',[ready,share,deck,saveBlocked]);
 async function copyText(text:string){try{await copyAppText(text);toast.success('Copied to clipboard.');}catch{toast.error('Copy is unavailable here. Select the link and copy it.');}}
 async function downloadDeck(){try{await exportJson(`${deck.name.replace(/[^a-z0-9-]+/gi,'-')||'absolver-deck'}.json`,{...validateDeck({...deck,name:deck.name.trim()||'Untitled deck'}),source:FRAME_DATA_SOURCE,formatVersion:3});}catch(e){toast.error(e instanceof Error?e.message:'Could not export this deck.');}}
 function importDeck(){try{const d=decodeDeck(importText,ruleset);if(rulesetOf(d)!==ruleset)throw new Error('Open the Absolver Plus page to import this Plus deck.');setImportOpen(false);protect(()=>{openDeck(d);toast.success('Deck imported. Save it to keep a copy.');});}catch(e){setImportError(e instanceof Error?e.message:'Could not read this deck.');}}
 async function deleteDeck(d:Deck){
  try{
   deleteOnDevice(d);setSaved(a=>a.filter(x=>deckKey(x)!==deckKey(d)));
   if(deckKey(deckRef.current)===deckKey(d))openDeck(newDeck(d.weapon));
   toast.success('Deck deleted from this device.');refreshDevice();
  }catch(e){toast.error(e instanceof Error?e.message:'Could not delete this deck.');}
 }
 function confirmDeleteDeck(d:Deck){setVariationSource(null);setConfirm({title:`Delete “${d.name}”?`,description:'This permanently removes this deck. Its linked variations move to its earlier version, or become separate families if there is no earlier version. Their moves and notes are kept.',actionLabel:'Delete deck',action:()=>void deleteDeck(d)});}
 function confirmDeleteCurrentDeck(){
  const current=deckRef.current;
  if(deckKey(current)){confirmDeleteDeck(current);return;}
  setConfirm({title:`Delete “${current.name.trim()||'Untitled deck'}”?`,description:'This clears the current unsaved draft and opens an empty deck.',actionLabel:'Delete deck',action:()=>{openDeck(newDeck(current.weapon));toast.success('Draft deleted.');}});
 }
 // Expose the same editor actions to supported agent browsers.
 useEffect(()=>{
  type ModelTool={name:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean};execute:(v:unknown)=>unknown};
  const ctx=(document as Document&{modelContext?:{registerTool:(t:ModelTool,o:{signal:AbortSignal})=>unknown}}).modelContext;
  if(!ctx?.registerTool)return;const lifecycle=new AbortController();
  const tools:ModelTool[]=[
   {name:'read_combat_deck',description:'Read the current visible combat deck and its move records.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>({deck:deckRef.current,moves:deckRef.current.slots.map(id=>id===null?null:MOVES[id])})},
   {name:'place_combat_move',description:'Place one move in the visible draft. Does not save. Other slots are preserved. Incompatible drafts cannot be saved until their sequences are repaired.',inputSchema:{type:'object',properties:{slot:{type:'integer',minimum:0,maximum:15},moveId:{type:'integer',minimum:0,maximum:MOVES.length-1}},required:['slot','moveId'],additionalProperties:false},annotations:{readOnlyHint:false},execute:async(input)=>{const v=input as {slot:number;moveId:number};if(!Number.isInteger(v?.slot)||!Number.isInteger(v?.moveId)||v.slot<0||v.slot>15)throw new Error('Invalid slot or move.');const result=placeMove(deckRef.current,v.slot,v.moveId);commit(result.deck);setTab('deck');await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));return {deck:deckRef.current,saved:false};}}
  ];for(const tool of tools){try{void Promise.resolve(ctx.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch{}}return()=>lifecycle.abort();
 },[commit]);

 if(!ready)return <main className="app-opening" role="status" aria-busy="true">Opening deck…</main>;
 if(guidelinesOpen)return <div className="guidelines-app-shell"><Toaster richColors theme="dark" position="top-center"/><OfflineStatus visible={false}/><GuidelinesScreen ruleset={ruleset} onBack={()=>setGuidelinesOpen(false)}/></div>;
 return <div className={`app-shell ${colors?'use-colors':''} ${fittedOverview?'overview-app-shell':slot!==null?'editor-app-shell':'tabbed-app-shell'}`}>
  <Toaster richColors theme="dark" position="top-center"/>
  <Tabs value={tab} onValueChange={setTab} className={fittedOverview||slot!==null?'app-tabs-screen':'app-tabs'}>
   <div className="tab-scroll-area" ref={tabScroll}>
    {!fittedOverview&&slot===null&&<>
  <header className="topbar"><a className="brand" href={localPath('')} onClick={e=>e.preventDefault()} aria-label="Absolver Pocket"><img src={localPath('/favicon.svg')} alt=""/><span>ABSOLVER<small>{isPlus?'POCKET · PLUS':'POCKET'}</small></span></a><div className="top-actions"><button className="icon-button" aria-label="Display settings" onClick={()=>setSettings(true)}><Settings2 size={19}/></button><button className="icon-button" aria-label="About and data sources" onClick={()=>setAbout(true)}><Info size={20}/></button><UpdateAppButton beforeReload={prepareAppReload}/></div></header>
  <div className={tab==='saved'?'collection-header':'edition-header'}>
  <nav className="edition-switch" aria-label="Game edition"><a href={localPath('')+'?edition=standard'} aria-current={!isPlus?'page':undefined}>Standard</a><a href={localPath('')+'?edition=plus'} aria-current={isPlus?'page':undefined}>Absolver Plus</a></nav>
   {tab==='saved'&&<div className="collection-tools">
    <DeckSync onChange={refreshDevice}/><DeckTransfer onChange={refreshDevice}/>
   </div>}
  </div>
  {isPlus&&<div className="plus-intro"><h1>Absolver Plus deck builder</h1><p>Bare-hand &amp; sword decks</p></div>}
    </>}
    <OfflineStatus visible={!fittedOverview&&slot===null} open={offlineOpen} onOpenChange={setOfflineOpen}/>
    {fittedOverview?<DeckOverviewScreen deck={deck} onUndo={undoMove} canUndo={canUndo} controls={moveControls} issues={compatibilityIssues} selectedSlot={overviewSelection} layout={builderOptions.overviewLayout} onSelect={setOverviewSelection} onEdit={openSlot} onLayout={overviewLayout=>updateBuilderOptions({overviewLayout})} onOptions={()=>setSettings(true)} onNotes={()=>setNotesOpen(true)} onFolder={()=>setFolderOpen(true)} onTools={()=>setToolsOpen(true)} onNameChange={name=>setDeck(d=>({...d,name}))} onNameBlur={()=>{if(!deckRef.current.name.trim())setDeck(d=>({...d,name:'Untitled deck'}));}} onWeaponChange={changeWeapon} status={dirty?'Unsaved changes':deck.deviceId?'Saved on device':'New draft'} onSave={()=>void saveDeck().catch(()=>{})} onSaveCopy={()=>void saveDeck(true).catch(()=>{})} onSavedDecks={()=>setTab('saved')} onVariations={()=>setVariationSource(deckRef.current)} onGuidelines={()=>setGuidelinesOpen(true)} onImport={showImport} onShare={()=>setShare(true)} onNew={()=>protect(()=>openDeck(newDeck(deck.weapon)))} onDelete={confirmDeleteCurrentDeck} saving={saving} saveError={saveError} updateAction={<UpdateAppButton beforeReload={prepareAppReload}/>}/>:slot===null?<>
  <DataAccuracyNote/>
   <TabsContent value="moves" className="catalog-page"><div className="page-heading"><div><span className="eyebrow">THE MOVE LIBRARY</span><h1>Move library</h1></div><span className="count-badge">{availableMoves.length} available moves</span></div><p className="page-description">{isPlus?"Bare-hand and sword stats come from the recorded Plus move panels. Open a move to see historical contact and feint timings in 30 FPS units.":"121 bare-hand records and 76 sword records."} Tap a move to inspect its stats and stance transitions.</p><MoveBrowser deck={deck} slot={null} onInspect={inspectMove} colors={colors} showType={showType} filters={catalogFilters} showSearchBar={builderOptions.showSearchBar}/></TabsContent>
   <TabsContent value="saved" className="saved-page"><div className="page-heading"><div><span className="eyebrow">YOUR COLLECTION</span><h1>Saved decks</h1></div><button className="primary-button" onClick={()=>protect(()=>openDeck(newDeck()))}><Plus size={17}/>New deck</button></div>

    {loadError&&<div className="error-banner" role="status"><Info size={17}/><div>{loadError}</div></div>}
    <SavedDeckCollection decks={saved} ruleset={ruleset} loading={false} onBuilder={()=>setTab('deck')} onChange={refreshDevice} onConfirm={setConfirm} onOpen={d=>protect(()=>openDeck(d))} onDuplicate={d=>protect(()=>openDeck({...validateDeck(d),name:`${d.name.slice(0,72)} (copy)`}))} onVariations={setVariationSource} onDelete={confirmDeleteDeck}/>
   </TabsContent>
    </>:null}
   </div>
   {!fittedOverview&&slot===null&&<div className="nav-wrap"><TabsList className="main-nav"><TabsTrigger value="deck"><Layers3 size={18}/>Deck builder</TabsTrigger><TabsTrigger value="moves"><Swords size={18}/>All moves<span className="nav-count">{availableMoves.length}</span></TabsTrigger><TabsTrigger value="saved"><Library size={18}/>Saved decks</TabsTrigger></TabsList><span className="nav-note">{isPlus?"Absolver Plus":"absolver.dev · mobile edition"}</span></div>}
  </Tabs>
  {!fittedOverview&&<Sheet open={slot!==null} onOpenChange={open=>{if(!open){setOverviewSelection(slot);setSlot(null);setInspect(null);}}}><SheetContent className={`picker-sheet board-editor ${colors?'use-colors':''} connections-pinned`} side="right">
    <SheetHeader>
     <div className="editor-heading"><button type="button" className="overview-button" onClick={()=>{setOverviewSelection(slot);setSlot(null);setInspect(null);}}>Back to overview</button><SheetTitle ref={pickerTitle} tabIndex={-1}>{slot===null?'Choose an attack':`${LABELS[STANCES[Math.floor(slot/4)]]} · ${slot%4===3?'Alternate':`Attack ${slot%4+1}`}`}</SheetTitle><div className="editor-header-actions"><button type="button" className="editor-options-button icon-button" aria-label="Builder options" onClick={()=>setSettings(true)}><Settings2 size={17}/></button><UpdateAppButton beforeReload={prepareAppReload}/></div></div>
     <nav className="desktop-editor-actions" aria-label="Deck actions">
      <button type="button" className="primary-button" disabled={saving||saveBlocked||!deck.name.trim()} onClick={()=>void saveDeck().catch(()=>{})}>{saving?<LoaderCircle className="spin" size={16}/>:<Save size={16}/>}Save deck</button>
      <button type="button" className="secondary-button" onClick={()=>{setOverviewSelection(slot);setSlot(null);setTab('saved');}}><Library size={16}/>Saved decks</button>
      <button type="button" className="secondary-button" onClick={()=>setNotesOpen(true)}><NotebookPen size={16}/>Notes</button>
      <button type="button" className="secondary-button" onClick={()=>setFolderOpen(true)}><Folder size={16}/>Folder</button>
      <button type="button" className="secondary-button" onClick={showImport}><Upload size={16}/>Import</button>
      <button type="button" className="secondary-button" onClick={()=>setShare(true)}><Share2 size={16}/>Share</button>
      <button type="button" className="secondary-button" onClick={()=>protect(()=>openDeck(newDeck(deck.weapon)))}><Plus size={16}/>New</button>
      <button type="button" className="secondary-button" onClick={()=>setVariationSource(deckRef.current)}><GitBranch size={16}/>Variations</button>
      <button type="button" className="secondary-button" onClick={()=>setGuidelinesOpen(true)}><BookOpen size={16}/>Guidelines</button>
      <button type="button" className="secondary-button deck-delete-button" disabled={saving} onClick={confirmDeleteCurrentDeck}><Trash2 size={16}/>Delete deck</button>
     </nav>
     <SheetDescription>{slot!==null&&slotOrigin(deck,slot)?`Starts in ${LABELS[slotOrigin(deck,slot)!].toLowerCase()}${slot%4===3?' · Must change stance':''}. Choose a move for this slot. Tap another card or a route shortcut to navigate.`:'Choose an attack for this slot.'}</SheetDescription>
     {slot!==null&&<div className="editor-navigation"><EditorSlotStrip deck={deck} slot={slot} onSelect={jumpToSlot} controls={moveControls}/><div className="picker-slot-navigation"><label htmlFor="edit-quadrant">Jump to quadrant</label><NativeSelect id="edit-quadrant" aria-label="Jump to quadrant" className="choice" value={String(Math.floor(slot/4))} onChange={e=>jumpToSlot(Number(e.target.value)*4)}>
      {QUADRANT_NAMES.map((name,row)=><NativeSelectOption key={row} value={String(row)}>{name}</NativeSelectOption>)}
     </NativeSelect></div></div>}
    </SheetHeader>
    {slot!==null&&<div className="editor-body">
     <PinnedSlotContext deck={deck} slot={slot} onNavigate={jumpToSlot}/>
     <PickerScrollContent key={`${slot}-${deck.weapon}`} initialEnding={slotConnections(deck,slot).ending}>
      <DeckCompatibilityNotice deck={deck} issues={compatibilityIssues} onFix={jumpToSlot}/>
      <MoveBrowser deck={deck} slot={slot} onInspect={inspectMove} onChoose={equipMove} onNavigate={jumpToSlot} onUndo={undoMove} canUndo={canUndo} colors={colors} showType={showType} preferredPreviousSlot={entrySlot} filters={pickerFilters} showSearchBar={builderOptions.showSearchBar} showEndingJump/>
     </PickerScrollContent>
    </div>}
  </SheetContent></Sheet>}
  {swapSource&&<Dialog open onOpenChange={open=>{if(!open)setSwapSource(null);}}><DialogContent className="move-swap-dialog">
   <DialogHeader><DialogTitle>Swap {swapSource.move.name}</DialogTitle><DialogDescription>Choose a move to exchange with {slotLabel(swapSource.slot)}.</DialogDescription></DialogHeader>
   <div className="swap-destinations">{destinations.length?destinations.map(target=><button type="button" key={target} onClick={()=>swapWith(target)}><span>{slotLabel(target)}</span><strong>{MOVES[deck.slots[target]!].name}</strong></button>):<p>No compatible swaps for this move.</p>}</div>
   <button type="button" className="secondary-button" onClick={()=>setSwapSource(null)}>Cancel</button>
  </DialogContent></Dialog>}
  {variationSource&&<DeckVariations onDelete={confirmDeleteDeck} source={variationSource} onClose={closeVariations} onPrepare={prepareVariation} onOpen={d=>{setVariationSource(null);if(deckKey(d)===deckKey(deckRef.current))setTab('deck');else protect(()=>openDeck(d));}} onChange={refreshDevice}/>}
  <Dialog open={inspect!==null} onOpenChange={open=>{if(!open)setInspect(null);}}><DialogContent className="move-dialog">{inspect&&<><DialogHeader><span className="eyebrow">{pretty(inspect.style)} · {moveHeight(inspect)} {inspect.type}</span><DialogTitle>{inspect.name}</DialogTitle><DialogDescription className="sr-only">Move statistics and stance transitions for the selected game edition.</DialogDescription></DialogHeader><div className="detail-art"><Art move={inspect}/>{inspect.duplicateName&&<span className="record-badge">Source record #{inspect.id+1}</span>}</div><div className="stat-strip"><div><small>STARTUP</small><strong>{inspect.frames.startup}<em>F</em></strong></div><div><small>HIT ADV.</small><strong>{formatAdv(inspect.frames.advantage.hit)}<em>F</em></strong></div><div><small>BLOCK ADV.</small><strong>{formatAdv(inspect.frames.advantage.guard)}<em>F</em></strong></div></div><FrameTimings move={inspect}/>{(isPlus||inspect.standardStatsFromPlus||inspect.balistafreak)&&<div className="plus-damage-stats"><div><small>Damage</small><strong>{inspect.damage??'Not listed'}</strong></div>{(isPlus||inspect.staminaDamage!==undefined)&&<div><small>Stamina damage</small><strong>{inspect.staminaDamage??'Not listed'}</strong></div>}<div><small>Stamina cost</small><strong>{inspect.staminaCost??'Not listed'}</strong></div>{inspect.range!==undefined&&<div><small>Range</small><strong>{inspect.range} m</strong></div>}</div>}<div className="trait-row">{inspect.modifiers.length?inspect.modifiers.map(m=><span className={`trait trait-${m}`} key={m}>{MODIFIERS[m]??m}</span>):<span className="muted">{inspect.propertiesConfirmed===false?'Property unconfirmed':'No special properties listed'}</span>}</div><div className="transition-heading"><span>STANCE TRANSITIONS</span>{slot===null&&<Choice label="Inspect weapon" value={detailWeapon} onChange={w=>{setDetailWeapon(w as Weapon);setDetailOrigin(Object.keys(inspect.stance[w as Weapon]||{})[0] as Stance);}} options={(['barehands','sword'] as Weapon[]).filter(w=>!!inspect.stance[w]).map(w=>[w,w==='sword'?'Sword':'Bare hands'])}/>}</div><div className="transitions">{Object.entries(inspect.stance[slot!==null?deck.weapon:detailWeapon]||{}).map(([start,end])=><div key={start} className={`transition ${start===(slot!==null?slotOrigin(deck,slot):detailOrigin)?'active':''}`}><StanceMark stance={start as Stance}/><ArrowRight size={15}/><StanceMark stance={end as Stance}/><small className={colors?`side-${hitSide(inspect,start as Stance).toLowerCase()}`:''}>{hitSide(inspect,start as Stance)} hit</small></div>)}</div>{sourceNotes(inspect).length>0&&<details className="source-notes"><summary><Info size={14}/>Source notes</summary>{sourceNotes(inspect).map(n=><p key={n}>{n}</p>)}</details>}{slot!==null?<button className="primary-button equip-button" disabled={!!moveSelectionIssue(deck,slot,inspect.id)} onClick={()=>equipMove(inspect)}>{moveSelectionIssue(deck,slot,inspect.id)??<><Plus size={18}/>Use this move</>}</button>:<button className="secondary-button equip-button" onClick={()=>{setInspect(null);setTab('deck');}}>Choose a slot in your deck<ArrowRight size={17}/></button>}</>}</DialogContent></Dialog>
  <Dialog open={share} onOpenChange={setShare}><DialogContent><DialogHeader><DialogTitle>Take your deck with you</DialogTitle><DialogDescription>Copy a snapshot link, or export a backup. A link includes the deck’s current moves, name and creator-written notes.</DialogDescription></DialogHeader>{saveBlocked&&<p className="error-text" role="status">Fix mismatched moves before sharing or exporting this deck. Your draft is kept on this device.</p>}<label className="field-label" htmlFor="share-link">Deck link</label><input id="share-link" className="text-input" value={shareLink} readOnly onFocus={e=>e.target.select()}/><button className="primary-button" disabled={!shareLink} onClick={()=>void copyText(shareLink)}><Copy size={17}/>Copy link</button><button className="secondary-button" disabled={saveBlocked} onClick={downloadDeck}><Download size={17}/>Export deck JSON</button><p className="muted small">Anyone with this link can open this deck snapshot. Your saved collection stays private. The link keeps the selected game edition.</p></DialogContent></Dialog>
  <Dialog open={importOpen} onOpenChange={setImportOpen}><DialogContent><DialogHeader><DialogTitle>Import a combat deck</DialogTitle><DialogDescription>Paste an absolver.dev link, an Absolver Pocket link, a deck code, or exported JSON. Imported moves use this page’s game edition. Plus links preserve their Plus stats.</DialogDescription></DialogHeader><textarea className="text-input import-area" aria-label="Deck link or JSON" value={importText} onChange={e=>{setImportText(e.target.value);setImportError('');}} placeholder="https://absolver.dev/?deck=…"/>{importError&&<p role="alert" className="error-text">{importError}</p>}<button className="primary-button" disabled={!importText.trim()} onClick={importDeck}><Upload size={17}/>Import deck</button></DialogContent></Dialog>
  <Dialog open={notesOpen} onOpenChange={setNotesOpen}><DialogContent className="deck-notes-dialog"><DialogHeader><DialogTitle>Deck notes</DialogTitle><DialogDescription>Add your game plan, mix-ups, feints, and tips for this deck.</DialogDescription></DialogHeader>
   <label className="sr-only" htmlFor="deck-notes">Deck notes</label><Textarea id="deck-notes" className="deck-notes-input" rows={8} maxLength={MAX_DECK_NOTES} value={deck.notes??''} onChange={e=>setDeck(d=>({...d,notes:e.target.value}))} placeholder="How do you use this deck?" aria-describedby="deck-notes-count"/>
   <span id="deck-notes-count" className="muted small">{(deck.notes??'').length.toLocaleString()} / {MAX_DECK_NOTES.toLocaleString()}</span>
   {saveError&&<p role="alert" className="error-text">{saveError}</p>}
   <div className="folder-dialog-actions"><button type="button" className="secondary-button" onClick={()=>setNotesOpen(false)}>Done</button><button type="button" className="primary-button" disabled={saving||saveBlocked||!deck.name.trim()} onClick={()=>void saveDeck().then(()=>setNotesOpen(false)).catch(()=>{})}>{saving?<LoaderCircle className="spin" size={16}/>:<Save size={16}/>}Save notes</button></div>
  </DialogContent></Dialog>
  {folderOpen&&<DeckFolderDialog deck={deck} onClose={()=>setFolderOpen(false)} onAssign={assignDeckFolder}/>}
  <Dialog open={toolsOpen} onOpenChange={setToolsOpen}><DialogContent className="deck-tools-dialog"><DialogHeader><DialogTitle>Deck tools</DialogTitle><DialogDescription>Switch editions, browse moves, and manage your deck collection.</DialogDescription></DialogHeader>
   <nav className="edition-switch" aria-label="Game edition"><a href={localPath('')+'?edition=standard'} aria-current={!isPlus?'page':undefined}>Standard</a><a href={localPath('')+'?edition=plus'} aria-current={isPlus?'page':undefined}>Absolver Plus</a></nav>
   <button type="button" className="secondary-button" onClick={()=>{setToolsOpen(false);setTab('moves');}}><Swords size={18}/>All moves <span>{availableMoves.length}</span></button>
   <div className="deck-tools-sync"><DeckSync onChange={refreshDevice}/><DeckTransfer onChange={refreshDevice}/></div>
   <button type="button" className="secondary-button" onClick={()=>{setToolsOpen(false);setOfflineOpen(true);}}><WifiOff size={18}/>Offline setup</button>
   <button type="button" className="secondary-button" onClick={()=>{setToolsOpen(false);setAbout(true);}}><Info size={18}/>Data notes &amp; sources</button>
   <DataAccuracyNote/>
  </DialogContent></Dialog>
  <Dialog open={settings} onOpenChange={setSettings}><DialogContent className="builder-settings"><DialogHeader><DialogTitle>Builder &amp; display options</DialogTitle><DialogDescription>Your search-bar preference is remembered on this device for both editions.</DialogDescription></DialogHeader>
   <label className="switch-row builder-option"><span><strong>Show search bar</strong><small>Search moves by name in the editor and move library. Turn off to give the move list more space; search text is ignored while hidden.</small></span><Switch aria-label="Show search bar" checked={builderOptions.showSearchBar} onCheckedChange={showSearchBar=>updateBuilderOptions({showSearchBar})}/></label>
   <button type="button" className="primary-button" onClick={()=>setSettings(false)}>Done</button>
  </DialogContent></Dialog>
  <Dialog open={about} onOpenChange={setAbout}><DialogContent className="about-dialog"><DialogHeader><DialogTitle>Absolver, in your pocket.</DialogTitle><DialogDescription>A mobile adaptation of Morklympious’s absolver.dev deck editor.</DialogDescription></DialogHeader><div className="about-section plus-data-notes"><h3>Frame data · 30 FPS</h3><p>Move stats use balistafreak’s 1.24 Downfall sheets. Vanilla hit/block advantages use the original vanilla catalogue. Plus keeps its existing hit/block advantages and high/mid/low targets. All Plus data for the original 11F group—Ankle Stamp, Heel to Knee, Jumped Light Kick, Spin Elbow and Wrist Jab—stays unchanged. Damage and moves absent from these sheets keep their earlier values.</p><p>The move details show historical measurements separately. j0ker measured vanilla startup in meditation. Goji recorded point-blank contact when guard stamina fell or the target reacted. All timings use 30 FPS units and retain half-frames. Impact-to-goldlink timing has ±0.5F uncertainty. The historical Plus test build is unspecified.</p><p><a href={BALISTAFREAK_SOURCE} target="_blank" rel="noreferrer">balistafreak’s Ab-Science Sheets ↗</a> · <a href={FRAME_DATA_SOURCE} target="_blank" rel="noreferrer">j0ker’s workbook ↗</a> · <a href={GOJI_FRAME_SOURCE} target="_blank" rel="noreferrer">Goji’s Hand sheet ↗</a></p>{isPlus&&<><h3>Plus records</h3><p>Nine legacy 10F moves are excluded from bare-hand selection. Driving Palm has a recorded startup and no historical contact measurement. The November 19 panels remain the source for sword hit/block advantage and hit targets. Back Thrust’s stats are transcribed, but it needs a verified ending quadrant and hit direction before it can be added to the builder.</p><p><a href={localPath('/source/plus-video-2026-10-13.json')} target="_blank" rel="noreferrer">Recorded bare-hand panels ↗</a> · <a href={localPath('/source/plus-sword-video-2026-11-19.json')} target="_blank" rel="noreferrer">Recorded sword panels ↗</a> · <a href={GOJI_FRAME_SNAPSHOT} target="_blank" rel="noreferrer">Goji timing records ↗</a></p></>}</div><div className="about-section"><h3>The original move data</h3><p>197 records from absolver.dev’s live standard-game API, retrieved September 25, 2026 (UTC): 121 bare-hand records and 76 sword records. The source contains 194 unique names. Duplicate names and inconsistent fields are retained and flagged. This is a source snapshot, not an independent verification of every in-game stat.</p><p>Only moves available for the selected weapon and starting stance appear in a slot. Alternates must change stance. The same named move cannot appear twice in a deck.</p></div><div className="about-section"><h3>Use it on your phone</h3><p>Open this app in Safari on your iPhone, choose Share → Add to Home Screen, and enable Open as Web App if shown. Open the installed app online once and wait for “Ready offline”. Both game editions, move data and artwork are stored for offline use. Your decks save on this device. Use Saved decks → Sync decks for optional Google Drive sync when available, or Transfer or back up your decks to merge a backup manually. Export a backup before clearing browser or app data.</p></div><div className="about-section"><h3>Reading move icons</h3><p>Left, Right, or Both shows the hit side for the current starting stance. Left and Right filters also include Both. In All moves, choose a starting quadrant to narrow the direction results. The highlighted quarter shows the ending stance: top is front, bottom is back. F uses 30 FPS throughout the app. Feint labels show the feint point; — means unlisted and None means the source marks the move as unable to feint. H is advantage on hit; B is advantage on block. Move cards show the edition’s current startup. Move details also show historical timing measurements when available. Hit directions follow balistafreak’s sheet for updated moves and the original sources for preserved moves.</p><div className="quadrant-key">{STANCES.map(s=><span key={s}><StanceMark stance={s}/>{LABELS[s]}</span>)}</div></div><div className="about-section"><h3>Credits & sources</h3><p>Absolver Pocket adaptation and ongoing updates: Coovlen.</p><p>Original editor, move artwork and source logic: Morklympious, MIT license. Absolver belongs to Sloclap. This is an unofficial fan tool.</p><div className="source-links"><a href="https://absolver.dev" target="_blank" rel="noreferrer">Original editor ↗</a><a href="https://github.com/Morklympious/absolver-deck-editor" target="_blank" rel="noreferrer">Source repository ↗</a><a href={localPath('/source/LICENSE.txt')} target="_blank">MIT license</a><a href={localPath('/source/barehands.json')} target="_blank">Bare-hand data</a><a href={localPath('/source/sword.json')} target="_blank">Sword data</a></div></div></DialogContent></Dialog>
  <AlertDialog open={!!confirm} onOpenChange={open=>{if(!open&&!saving)setConfirm(null);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm?.title}</AlertDialogTitle><AlertDialogDescription>{confirm?.description}</AlertDialogDescription></AlertDialogHeader>{confirm?.saveBeforeLeaving&&saveBlocked&&<p className="error-text" role="status">Fix mismatched moves before saving. Cancel to return to your draft.</p>}{confirm?.saveBeforeLeaving&&saveError&&<p className="error-text" role="alert">{saveError}</p>}<AlertDialogFooter><AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel><AlertDialogAction disabled={saving} onClick={()=>{const action=confirm?.action;setConfirm(null);action?.();}}>{confirm?.actionLabel??'Continue'}</AlertDialogAction>{confirm?.saveBeforeLeaving&&<button type="button" className="primary-button" disabled={saving||saveBlocked||!deck.name.trim()} aria-busy={saving} onClick={()=>void saveDraftAndContinue()}>{saving?<LoaderCircle className="spin" size={16}/>:<Save size={16}/>} {saving?'Saving…':'Save deck & continue'}</button>}</AlertDialogFooter></AlertDialogContent></AlertDialog>
 </div>;
}
