'use client';

import {useEffect,useRef,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {IS_NATIVE_APP} from '@/lib/app-runtime';
import {refreshToLatest,type UpdatePhase} from '@/lib/app-update';

export function UpdateAppButton({beforeReload}:{beforeReload:()=>void}){
 const [open,setOpen]=useState(false),[phase,setPhase]=useState<UpdatePhase|null>(null),[error,setError]=useState('');
 const running=useRef<AbortController|null>(null),checkpoint=useRef(beforeReload);checkpoint.current=beforeReload;
 useEffect(()=>()=>running.current?.abort(),[]);
 if(IS_NATIVE_APP)return null;
 async function update(){
  if(running.current)return;
  const controller=new AbortController();running.current=controller;setOpen(true);setError('');setPhase('checking');
  try{await refreshToLatest({beforeReload:()=>checkpoint.current(),onPhase:setPhase,signal:controller.signal});}
  catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Could not update. Check your connection and try again.');}
  finally{if(!controller.signal.aborted)setPhase(null);if(running.current===controller)running.current=null;}
 }
 const message=phase==='checking'?'Checking for the latest version…':phase==='downloading'?'Downloading and verifying the app…':phase==='refreshing'?'Opening the latest version…':'';
 return <>
  <button type="button" className="icon-button app-update-button" aria-label="Refresh & update app" title="Refresh & update app" disabled={!!phase} onClick={()=>void update()}><RefreshCw size={18}/><span className="app-update-label">Refresh &amp; update</span></button>
  <Dialog open={open} onOpenChange={value=>{if(!value){running.current?.abort();running.current=null;setPhase(null);}setOpen(value);}}><DialogContent className="app-update-dialog"><DialogHeader><DialogTitle>Refresh &amp; update</DialogTitle><DialogDescription>Get the latest features and move data. Your saved decks, folders, notes and current draft stay on this device.</DialogDescription></DialogHeader>
   {phase&&<p className="app-update-progress" role="status"><RefreshCw className="spin" size={18}/>{message}</p>}
   {error&&<p className="error-text" role="alert">{error}</p>}
   {error&&<button type="button" className="primary-button" onClick={()=>void update()}><RefreshCw size={17}/>Try again</button>}
   <button type="button" className="secondary-button" onClick={()=>{running.current?.abort();running.current=null;setPhase(null);setOpen(false);}}>{phase?'Cancel':'Back to deck'}</button>
  </DialogContent></Dialog>
 </>;
}
