'use client';
import {useEffect,useState} from 'react';
import {Cloud,RefreshCw} from 'lucide-react';
import {toast} from 'sonner';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {googleSyncConfigured,prepareGoogleAuth,connectGoogleDrive,connectedDriveAccount,disconnectDrive,driveAccessValid,syncGoogleDrive,type DriveAccount} from '@/lib/google-drive-sync';
import {readSyncState,hasPendingChanges,SYNC_EVENT} from '@/lib/local-sync';
import {DEVICE_EVENT} from '@/lib/device-decks';
import {FOLDER_EVENT} from '@/lib/device-folders';
import {GUIDELINES_EVENT} from '@/lib/device-guidelines';
import {localPath} from '@/lib/local-path';

export function DeckSync({onChange}:{onChange:()=>void}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[account,setAccount]=useState<DriveAccount|null>(connectedDriveAccount),[confirmedAccount,setConfirmedAccount]=useState(false),[,refresh]=useState(0);
 useEffect(()=>{
  const update=()=>refresh(n=>n+1),events=[SYNC_EVENT,DEVICE_EVENT,FOLDER_EVENT,GUIDELINES_EVENT,'storage'];
  events.forEach(event=>window.addEventListener(event,update));return()=>events.forEach(event=>window.removeEventListener(event,update));
 },[]);
 useEffect(()=>{
  if(!open||!googleSyncConfigured||loaded)return;
  let current=true;void prepareGoogleAuth().then(()=>{if(current)setLoaded(true);}).catch(e=>{if(current)setError(e.message);});return()=>{current=false;};
 },[open,loaded]);
 let lastSync:string|null=null,pending=true,lastAccount:string|null=null,storageError='';
 try{const state=readSyncState();lastSync=state.lastSync;lastAccount=state.accountId;pending=hasPendingChanges();}catch(e){storageError=e instanceof Error?e.message:'Could not read sync status.';}
 const accountChanged=!!account&&!!lastAccount&&lastAccount!==account.id;
 const status=!googleSyncConfigured?'Google sync setup pending':busy?'Syncing…':storageError?'Could not read sync status':!account?'Connect Google Drive':!driveAccessValid()?'Reconnect Google Drive':pending?'Changes waiting to sync':'Saved decks synced';
 async function connect(){
  setBusy(true);setError('');
  try{const next=await connectGoogleDrive();setAccount(next);setConfirmedAccount(false);}
  catch(e){setError(e instanceof Error?e.message:'Could not connect to Google.');}
  finally{setBusy(false);}
 }
 async function sync(){
  setBusy(true);setError('');
  try{
   const result=await syncGoogleDrive(confirmedAccount);onChange();
   toast.success(result.conflicts?`Synced. ${result.conflicts} conflict ${result.conflicts===1?'copy was':'copies were'} kept.`:result.pending?'Saved changes sent. Newer edits are waiting for the next sync.':'Saved decks and folders synced.');
   if(result.cleanupPending)setError('Your decks synced. Older recovery snapshots will be cleaned up on a later sync.');
  }catch(e){setError(e instanceof Error?e.message:'Sync failed. Your local decks are kept.');}
  finally{setBusy(false);setAccount(connectedDriveAccount());refresh(n=>n+1);}
 }
 return <>
  <button className="collection-tool secondary-button" onClick={()=>setOpen(true)} title={status}><Cloud size={14}/><span>Sync decks</span></button>
  <Dialog open={open} onOpenChange={value=>{if(!busy){setOpen(value);setError('');}}}><DialogContent><DialogHeader><DialogTitle>Sync decks &amp; folders</DialogTitle><DialogDescription>Use the same Google account on your PC and phone. Save your deck first, then sync on each device to send and receive changes.</DialogDescription></DialogHeader>
   <p role="status" aria-live="polite">{status}</p>
   {!googleSyncConfigured?<p>Google Drive sync has not been activated for this app yet. You can already move your collection with Transfer or back up your decks. Updated backups merge matching decks and keep conflicting edits.</p>:<>
    {account&&<p>Google account: <strong>{account.email}</strong></p>}
    {lastSync&&<p>Last successful sync: {new Date(lastSync).toLocaleString()}</p>}
    <p>Includes both game editions, deck notes, folders, variations and guideline notes. Offline edits stay on this device until you sync. Different edits to the same deck are kept as conflict copies.</p>
    {accountChanged&&!confirmedAccount&&<p role="alert">This is a different Google account from the one this device last used. Continuing will merge this device’s collection into {account?.email}.</p>}
    <div className="deck-transfer-actions">
     {(!account||!driveAccessValid())?<button className="primary-button" disabled={busy||!loaded} onClick={()=>void connect()}>{loaded?'Connect Google Drive':'Loading Google sign-in…'}</button>:accountChanged&&!confirmedAccount?<button className="primary-button" disabled={busy} onClick={()=>setConfirmedAccount(true)}>Use this Google account</button>:<button className="primary-button" disabled={busy||!!storageError} onClick={()=>void sync()}><RefreshCw size={16}/>{busy?'Syncing…':'Sync now'}</button>}
     {account&&<button className="secondary-button" disabled={busy} onClick={()=>{disconnectDrive();setAccount(null);setConfirmedAccount(false);}}>Disconnect</button>}
    </div>
    {!loaded&&error&&<button className="secondary-button" onClick={()=>{setError('');void prepareGoogleAuth().then(()=>setLoaded(true)).catch(e=>setError(e.message));}}>Retry Google sign-in</button>}
   </>}
   {(error||storageError)&&<p role="alert">{error||storageError}</p>}
   <p>Your collection is stored in this app’s private area of your Google Drive. Google may ask you to reconnect when access expires. <a href={localPath('/privacy.html')} target="_blank" rel="noreferrer">Privacy details</a></p>
   <p>Refresh &amp; update app downloads app improvements. Sync decks transfers your saved collection.</p>
  </DialogContent></Dialog>
 </>;
}
