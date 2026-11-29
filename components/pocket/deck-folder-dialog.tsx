'use client';

import {useEffect,useState} from 'react';
import {FolderPlus,LoaderCircle} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {rulesetOf,type Deck} from '@/lib/deck';
import {emptyFolders,folderForDeck,MAX_FOLDER_NAME,type FolderCollection} from '@/lib/folder-model';
import {createFolder,readFolderCollection,FOLDER_EVENT,folderScope} from '@/lib/device-folders';

export function DeckFolderDialog({deck,onClose,onAssign}:{deck:Deck;onClose:()=>void;onAssign:(folderId:string|null)=>Promise<void>}){
 const [collection,setCollection]=useState<FolderCollection>(emptyFolders);
 const [selected,setSelected]=useState(''),[newName,setNewName]=useState(''),[creating,setCreating]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const ruleset=rulesetOf(deck);
 useEffect(()=>{
  let scope:string|undefined,initialized=false;
  const refresh=()=>{
   try{
    const next=readFolderCollection(),nextScope=folderScope();
    setCollection(next);
    if(!initialized||scope!==nextScope){setSelected(folderForDeck(next,deck)?.id??'');initialized=true;scope=nextScope;}
    else setSelected(value=>next.folders.some(folder=>folder.id===value&&folder.ruleset===ruleset)?value:'');
   }catch(cause){setError(cause instanceof Error?cause.message:'Could not load folders.');}
  };
  refresh();window.addEventListener(FOLDER_EVENT,refresh);window.addEventListener('storage',refresh);
  return()=>{window.removeEventListener(FOLDER_EVENT,refresh);window.removeEventListener('storage',refresh);};
 },[deck.id,deck.deviceId,ruleset]);
 async function submit(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   let folderId=selected||null;
   if(creating){folderId=createFolder(newName,ruleset);setSelected(folderId);setCreating(false);setNewName('');}
   await onAssign(folderId);onClose();
  }catch(cause){setError(cause instanceof Error?cause.message:'Could not save this deck in the folder.');}
  finally{setBusy(false);}
 }
 const folders=collection.folders.filter(folder=>folder.ruleset===ruleset).sort((a,b)=>a.name.localeCompare(b.name));
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="folder-dialog"><DialogHeader><DialogTitle>Deck folder</DialogTitle><DialogDescription>Save this deck and its notes in a folder.</DialogDescription></DialogHeader>
  <form onSubmit={e=>{e.preventDefault();void submit();}}>
   <label className="field-label" htmlFor="current-deck-folder">Folder</label>
   <NativeSelect id="current-deck-folder" className="choice" value={selected} disabled={busy||creating} onChange={e=>setSelected(e.target.value)}><NativeSelectOption value="">Unfiled</NativeSelectOption>{folders.map(folder=><NativeSelectOption key={folder.id} value={folder.id}>{folder.name}</NativeSelectOption>)}</NativeSelect>
   {creating?<div className="new-deck-folder"><label className="field-label" htmlFor="new-deck-folder-name">New folder name</label><input id="new-deck-folder-name" className="text-input" value={newName} maxLength={MAX_FOLDER_NAME} autoFocus disabled={busy} onChange={e=>setNewName(e.target.value)} placeholder="e.g. Faejin pressure"/><button type="button" className="secondary-button" disabled={busy} onClick={()=>setCreating(false)}>Use existing folder</button></div>:<button type="button" className="secondary-button new-folder-button" disabled={busy} onClick={()=>setCreating(true)}><FolderPlus size={17}/>New folder</button>}
   {error&&<p className="error-text" role="alert">{error}</p>}
   <div className="folder-dialog-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={busy||(creating&&!newName.trim())||!deck.name.trim()}>{busy?<><LoaderCircle size={17} className="spin"/>Saving…</>:creating?'Create folder & save deck':'Save deck in folder'}</button></div>
  </form>
 </DialogContent></Dialog>;
}
