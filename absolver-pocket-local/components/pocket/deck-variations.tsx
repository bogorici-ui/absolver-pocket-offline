'use client';
import {useEffect,useMemo,useState} from 'react';
import {GitBranch,Plus,Link2,Unlink,ArrowRight,LoaderCircle,Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {rulesetOf,type Deck} from '@/lib/deck';
import {DEVICE_EVENT,readDeviceDecks} from '@/lib/device-decks';
import {FOLDER_EVENT,readFolderCollection} from '@/lib/device-folders';
import {emptyFolders,type FolderCollection} from '@/lib/folder-model';
import {visibleCollectionDecks} from '@/lib/collection-copy';
import {deckKey,variationFamily,variationLinkIssue,createDeckVariation,linkDeckVariation} from '@/lib/deck-variations';

export function DeckVariations({source,onClose,onPrepare,onOpen,onChange,onDelete}:{source:Deck;onClose:()=>void;onPrepare:(deck:Deck)=>Promise<Deck>;onOpen:(deck:Deck)=>void;onChange:()=>void;onDelete:(deck:Deck)=>void}){
 const [focus,setFocus]=useState(source),[decks,setDecks]=useState<Deck[]>([]),[collection,setCollection]=useState<FolderCollection>(emptyFolders);
 const [name,setName]=useState(`${source.name.slice(0,68)} · variation`),[candidate,setCandidate]=useState(''),[pending,setPending]=useState<'link'|'unlink'|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const refresh=()=>{try{setDecks(visibleCollectionDecks(readDeviceDecks().filter(d=>!d.deleted)));setCollection(readFolderCollection());}catch(e){setError(e instanceof Error?e.message:'Could not load variations.');}};
  refresh();window.addEventListener(DEVICE_EVENT,refresh);window.addEventListener(FOLDER_EVENT,refresh);window.addEventListener('storage',refresh);
  return()=>{window.removeEventListener(DEVICE_EVENT,refresh);window.removeEventListener(FOLDER_EVENT,refresh);window.removeEventListener('storage',refresh);};
 },[onClose]);
 const key=deckKey(focus),parentId=collection.variations?.[key]?.parentId;
 const family=useMemo(()=>variationFamily(collection,decks,focus),[collection,decks,focus]);
 const options=decks.filter(d=>(key?!variationLinkIssue(collection,d,focus):rulesetOf(d)===rulesetOf(focus)&&d.weapon===focus.weapon)&&collection.variations?.[deckKey(d)]?.parentId!==key).sort((a,b)=>a.name.localeCompare(b.name));
 const selected=options.find(d=>deckKey(d)===candidate);
 const previousParent=selected&&collection.variations?.[deckKey(selected)]?.parentId;
 function select(deck:Deck){setFocus(deck);setName(`${deck.name.slice(0,68)} · variation`);setCandidate('');setPending(null);setError('');}
 async function run(action:'create'|'link'|'unlink'){
  if(busy)return;setBusy(true);setError('');
  try{
   if(action==='unlink'){linkDeckVariation(focus,null);setPending(null);onChange();toast.success('Link removed. Both decks are kept.');return;}
   // Explicit save/create/link actions retain an unsaved source before branching.
   const base=await onPrepare(focus);setFocus(base);
   if(action==='create'){
    const copy=createDeckVariation(base,name);select(copy);onChange();toast.success('Variation saved. You can edit it independently.');onOpen(copy);
   }else{
    if(!selected)throw new Error('Choose a saved deck to link.');
    linkDeckVariation(selected,base);select(base);onChange();toast.success('Variation linked.');
   }
  }catch(e){setError(e instanceof Error?e.message:'Could not save this variation.');}finally{setBusy(false);}
 }
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="variations-dialog" onEscapeKeyDown={e=>{if(busy)e.preventDefault();}} onInteractOutside={e=>{if(busy)e.preventDefault();}}><DialogHeader><DialogTitle><GitBranch size={21}/>Deck variations</DialogTitle><DialogDescription>Saved decks shows one card for the whole family. Open any linked version here, or select one to create or link its next variation. Each version keeps its own moves and notes.</DialogDescription></DialogHeader>
  <div className="variation-current"><span className="eyebrow">SELECTED DECK</span><strong>{focus.name}</strong><button className="secondary-button" disabled={busy} onClick={()=>onOpen(focus)}>Open deck<ArrowRight size={16}/></button></div>
  {error&&<p className="error-text" role="alert">{error}</p>}
  <>
   {family.length>1&&<section className="variation-family" aria-label="Linked deck variations"><h3>Linked versions</h3><ol>{family.map(row=>{
    const parent=decks.find(d=>deckKey(d)===row.parentId);
    return <li key={row.id} style={{paddingInlineStart:Math.min(row.depth,6)*12}}><button type="button" aria-pressed={row.id===key} disabled={busy} onClick={()=>select(row.deck)}><GitBranch size={15}/><span>{row.deck.name}<small>{parent?`From ${parent.name}`:row.parentId?'Linked version':'Original deck'}{row.id===key?' · Selected':''}</small></span></button><button type="button" className="variation-open" aria-label={`Open ${row.deck.name}`} disabled={busy} onClick={()=>onOpen(row.deck)}>Open<ArrowRight size={15}/></button></li>;
   })}</ol></section>}
   <form className="variation-form" onSubmit={e=>{e.preventDefault();void run('create');}}><h3>Create a variation</h3><label htmlFor="variation-name">New deck name</label><input id="variation-name" className="text-input" maxLength={80} value={name} disabled={busy} onChange={e=>setName(e.target.value)}/><button type="submit" className="primary-button" disabled={busy||!name.trim()}>{busy?<LoaderCircle size={17} className="spin"/>:<Plus size={17}/>}Save &amp; create variation</button><p>Save this version, then open a linked copy with the same moves, notes and folder.</p></form>
   <div className="variation-form"><h3>Link an existing deck</h3><label htmlFor="variation-existing">Variation of {focus.name}</label><NativeSelect id="variation-existing" className="choice" value={candidate} disabled={busy||!options.length} onChange={e=>{setCandidate(e.target.value);setPending(null);}}><NativeSelectOption value="">{options.length?'Choose a saved deck':'No other compatible decks'}</NativeSelectOption>{options.map(d=><NativeSelectOption key={deckKey(d)} value={deckKey(d)}>{d.name}</NativeSelectOption>)}</NativeSelect>
    {pending==='link'&&selected?<div className="variation-confirm"><p>Link “{selected.name}” as a variation of “{focus.name}”?{previousParent?' This replaces its earlier parent link and keeps its later variations.':''}</p><div><button className="secondary-button" disabled={busy} onClick={()=>setPending(null)}>Cancel</button><button className="primary-button" disabled={busy} onClick={()=>void run('link')}>Confirm link</button></div></div>:<button type="button" className="secondary-button" disabled={!selected||busy} onClick={()=>setPending('link')}><Link2 size={17}/>Link variation</button>}
    {!key&&<p>Linking first saves the selected deck on this device.</p>}
   </div>
   {parentId&&<div className="variation-form">{pending==='unlink'?<div className="variation-confirm"><p>Remove this deck’s link to its earlier version? This deck will appear separately in Saved decks with its later variations. No decks are deleted.</p><div><button className="secondary-button" disabled={busy} onClick={()=>setPending(null)}>Cancel</button><button className="secondary-button" disabled={busy} onClick={()=>void run('unlink')}>Confirm unlink</button></div></div>:<button className="secondary-button" disabled={busy} onClick={()=>setPending('unlink')}><Unlink size={16}/>Unlink from earlier version</button>}<button className="secondary-button variation-delete" disabled={busy} onClick={()=>onDelete(focus)}><Trash2 size={16}/>Delete selected variation</button></div>}
  </>
 </DialogContent></Dialog>;
}
