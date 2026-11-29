'use client';
import {useRef,useState} from 'react';
import {Download,Upload} from 'lucide-react';
import {toast} from 'sonner';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {createDeckBackup,parseDeckBackup,importDeckBackup,MAX_BACKUP_BYTES,type DeckBackup} from '@/lib/deck-backup';
import {exportJson} from '@/lib/app-runtime';

export function DeckTransfer({onChange}:{onChange:()=>void}){
 const input=useRef<HTMLInputElement>(null),[backup,setBackup]=useState<DeckBackup|null>(null),[busy,setBusy]=useState(false);
 async function exportAll(){
  try{setBusy(true);await exportJson(`absolver-pocket-backup-${new Date().toISOString().slice(0,10)}.json`,createDeckBackup());}
  catch(e){toast.error(e instanceof Error?e.message:'Could not export your decks.');}finally{setBusy(false);}
 }
 async function readFile(file:File){
  try{if(file.size>MAX_BACKUP_BYTES)throw new Error('Choose a backup smaller than 10 MB.');setBackup(parseDeckBackup(await file.text()));}
  catch(e){toast.error(e instanceof Error?e.message:'Could not read this backup.');}
 }
 function importAll(asCopies=false){
  if(!backup)return;
  try{const result=importDeckBackup(backup,asCopies),notes=backup.guidelines?.some(note=>note.body);setBackup(null);onChange();toast.success(`${result.added} added, ${result.updated} updated, ${result.unchanged} unchanged.${result.conflicts?` ${result.conflicts} conflict copies kept.`:''}${result.removed?` ${result.removed} saved deletions applied.`:''}${notes?' Guideline notes included.':''}`);}
  catch(e){toast.error(e instanceof Error?e.message:'Could not import your decks.');}
 }
 return <>
  <details className="collection-tool"><summary><Download size={14}/><span>Transfer or back up your decks</span></summary><div className="collection-menu"><button className="secondary-button" disabled={busy} title="Includes decks, folders, variations and guideline notes" onClick={()=>void exportAll()}><Download size={17}/>Export all decks</button><button className="secondary-button" onClick={()=>input.current?.click()}><Upload size={17}/>Import backup</button></div><input ref={input} type="file" accept=".json,application/json" hidden aria-label="Choose a deck collection backup" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void readFile(file);}}/></details>
  <Dialog open={!!backup} onOpenChange={open=>{if(!open)setBackup(null);}}><DialogContent><DialogHeader><DialogTitle>Import this collection?</DialogTitle><DialogDescription>{backup?.decks.length??0} saved decks, with folders and variation links from both game editions. {backup?.sync?'Matching decks are updated using their edit history. Older backups cannot overwrite newer edits. Conflicting edits are kept as copies; newer saved deletions also apply.':'This older backup has no sync history. Exact matches are skipped, and different decks are added without overwriting existing ones.'}{backup?.guidelines?.length?' Guideline notes are included; conflicting notes are kept.':''}</DialogDescription></DialogHeader><div className="deck-transfer-actions"><button className="secondary-button" onClick={()=>setBackup(null)}>Cancel</button><button className="secondary-button" onClick={()=>importAll(true)}>Restore as new copies</button><button className="primary-button" onClick={()=>importAll()}>Merge backup</button></div></DialogContent></Dialog>
 </>;
}
