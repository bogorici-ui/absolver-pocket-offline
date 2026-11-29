import {BASE_PATH,localPath} from '@/lib/local-path';


import { useEffect, useState } from 'react';
import { Check, Download, LoaderCircle, WifiOff, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import {IS_NATIVE_APP} from '@/lib/app-runtime';

type Status='preparing'|'ready'|'unavailable'|'error';
type OfflineStatusProps={visible?:boolean;open?:boolean;onOpenChange?:(open:boolean)=>void};
export function OfflineStatus({visible=true,open,onOpenChange}:OfflineStatusProps){
 return IS_NATIVE_APP?(visible?<p className="offline-status offline-ready"><Check size={16}/><span>Built in · ready offline</span></p>:null):<WebOfflineStatus visible={visible} open={open} onOpenChange={onOpenChange}/>;
}
function WebOfflineStatus({visible,open:controlledOpen,onOpenChange}:{visible:boolean;open?:boolean;onOpenChange?:(open:boolean)=>void}){
  const [status,setStatus]=useState<Status>('preparing'),[usable,setUsable]=useState(false),[online,setOnline]=useState(true),[localOpen,setLocalOpen]=useState(false),[retry,setRetry]=useState(0),[detail,setDetail]=useState('');
  const open=controlledOpen??localOpen,setOpen=onOpenChange??setLocalOpen;
  const [installed,setInstalled]=useState(false),[iphone,setIphone]=useState(false),[progress,setProgress]=useState({completed:0,total:0}),[reason,setReason]=useState(''),[failedFile,setFailedFile]=useState('');
  useEffect(()=>{
    setInstalled(window.matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone);
    setIphone(/iPhone|iPad|iPod/.test(navigator.userAgent));
  },[]);
  useEffect(()=>{
    let cancelled=false,registration:ServiceWorkerRegistration|undefined,checking=false,closeCheck:(()=>void)|undefined;
    let retryTimer:ReturnType<typeof setTimeout>|undefined,attempt=0,lastUpdateCheck=0,updating=false;
    let verifiedWorker:ServiceWorker|undefined,verifiedAt=0;
    const cleanups:(()=>void)[]=[],watched=new WeakSet<ServiceWorker>(),attached=new WeakSet<ServiceWorkerRegistration>();
    function schedule(){
      clearTimeout(retryTimer);
      if(cancelled||!navigator.onLine||document.visibilityState==='hidden')return;
      retryTimer=setTimeout(()=>{if(registration?.active||navigator.serviceWorker.controller)check();else void start();},Math.min(30000,5000*2**Math.min(attempt++,3)));
    }
    function finishError(message:string){if(cancelled)return;setStatus('error');setDetail(message);schedule();}
    function check(){
      const worker=registration?.active??navigator.serviceWorker?.controller;if(!worker||checking||cancelled)return;
      // Returning to a ready app need not rescan all cached files each time.
      // A different worker or a manual retry still verifies immediately.
      if(worker===verifiedWorker&&Date.now()-verifiedAt<300000)return;
      clearTimeout(retryTimer);checking=true;
      setStatus('preparing');setFailedFile('');setReason('');
      const channel=new MessageChannel();let timer:ReturnType<typeof setTimeout>;
      const close=()=>{clearTimeout(timer);channel.port1.close();checking=false;closeCheck=undefined;};closeCheck=close;
      const resetTimer=()=>{clearTimeout(timer);timer=setTimeout(()=>{close();finishError('The download is paused. Saved files are kept, and it will retry automatically while this app is open and connected.');},45000);};resetTimer();
      channel.port1.onmessage=(event)=>{
        if(cancelled){close();return;}
        const data=event.data??{};
        if(typeof data.completed==='number'&&typeof data.total==='number')setProgress(old=>old.completed===data.completed&&old.total===data.total?old:{completed:data.completed,total:data.total});
        if(typeof data.usable==='boolean')setUsable(data.usable);else if(data.ready)setUsable(true);
        if(data.type==='PROGRESS'){resetTimer();return;}
        close();setStatus(data.ready?'ready':'error');setReason(data.reason??'');
        setFailedFile(data.path?`${data.path}${data.status?` · HTTP ${data.status}`:''}`:'');
        setDetail(data.ready?'Both deck builders, move stats and pictures are saved on this device.':data.reason==='storage'?'There is not enough available storage for the remaining files. Free some device storage, then try again.':data.usable?'The deck builder and move stats are ready offline. Some pictures or reference files still need to download. It will resume automatically when connected.':'Files already saved are kept. The download will resume automatically while this app is open and connected.');
        if(data.ready){verifiedWorker=worker;verifiedAt=Date.now();attempt=0;void navigator.storage?.persist?.().catch(()=>{});}
        else if(!['storage','sign-in'].includes(data.reason))schedule();
      };
      try{worker.postMessage({type:navigator.onLine?'PREPARE_OFFLINE':'CHECK_OFFLINE',progress:true},[channel.port2]);}
      catch{close();finishError('Reconnecting to the saved app. Keep this window open.');}
    }
    function watch(worker:ServiceWorker|null){
      if(!worker||watched.has(worker))return;watched.add(worker);
      const changed=()=>{if(cancelled)return;if(worker.state==='activated'){closeCheck?.();check();}if(worker.state==='redundant'&&!registration?.active)finishError('The download was interrupted. It will retry automatically while connected.');};
      worker.addEventListener('statechange',changed);cleanups.push(()=>worker.removeEventListener('statechange',changed));changed();
    }
    function attach(value:ServiceWorkerRegistration){
      registration=value;
      if(!attached.has(value)){attached.add(value);const found=()=>watch(value.installing);value.addEventListener('updatefound',found);cleanups.push(()=>value.removeEventListener('updatefound',found));}
      watch(value.installing);watch(value.waiting);if(value.active)check();
    }
    async function checkForUpdate(){
      if(cancelled||updating||!registration||!navigator.onLine||document.visibilityState==='hidden'||Date.now()-lastUpdateCheck<300000)return;
      updating=true;lastUpdateCheck=Date.now();
      try{await registration.update();}catch{/* Keep the saved app available when the network fails. */}finally{updating=false;}
    }
    async function start(){
      if(!('serviceWorker' in navigator)||!window.isSecureContext){setStatus('unavailable');setDetail('Open Absolver Pocket in Safari or Chrome to save an offline copy.');return;}
      try{
        // Inspect the installed worker first. A network update failure must not
        // hide a complete offline copy or prevent offline startup.
        const existing=await navigator.serviceWorker.getRegistration(BASE_PATH);
        if(cancelled)return;if(existing)attach(existing);
        if(!navigator.onLine){if(!existing&&!navigator.serviceWorker.controller)finishError('Connect once to save the app for offline use.');else check();return;}
        const updated=await navigator.serviceWorker.register(localPath('sw.js'),{scope:BASE_PATH,updateViaCache:'none'});
        if(cancelled)return;attach(updated);
        void checkForUpdate();
      }catch{if(registration?.active||navigator.serviceWorker?.controller)check();else finishError('The app could not finish downloading. It will retry automatically while connected.');}
    }
    const network=()=>{setOnline(navigator.onLine);closeCheck?.();if(navigator.onLine)void start();else{clearTimeout(retryTimer);check();}};
    const visible=()=>{if(document.visibilityState==='visible'){if(registration?.active){check();void checkForUpdate();}else void start();}else clearTimeout(retryTimer);};
    const changed=()=>{closeCheck?.();check();};
    setOnline(navigator.onLine);window.addEventListener('online',network);window.addEventListener('offline',network);window.addEventListener('pageshow',visible);document.addEventListener('visibilitychange',visible);navigator.serviceWorker?.addEventListener('controllerchange',changed);
    void start();return()=>{cancelled=true;clearTimeout(retryTimer);closeCheck?.();for(const cleanup of cleanups)cleanup();window.removeEventListener('online',network);window.removeEventListener('offline',network);window.removeEventListener('pageshow',visible);document.removeEventListener('visibilitychange',visible);navigator.serviceWorker?.removeEventListener('controllerchange',changed);};
  },[retry]);
  // One offline lifecycle serves the status button and the full-screen tools.
  const percent=progress.total?Math.floor(100*progress.completed/progress.total):0;
  const label=!online?(status==='ready'?'Offline · ready to build':usable?'Offline · some pictures missing':'Offline copy not ready'):status==='ready'?'Ready offline':status==='preparing'?(progress.total?`${usable?'Builder ready · saving pictures':'Downloading for offline'} · ${percent}%`:'Preparing offline copy…'):usable?'Builder ready offline · download paused':status==='error'?'Offline download paused':'Set up offline';
  return <>{visible&&<button className={`offline-status offline-${status}`} onClick={()=>setOpen(true)} aria-label={`${label}. Offline setup`}>
    {!online?<WifiOff size={16}/>:status==='ready'?<Check size={16}/>:status==='preparing'?<LoaderCircle className="spin" size={16}/>:<Download size={16}/>}<span>{label}</span>
  </button>}<Dialog open={open} onOpenChange={setOpen}><DialogContent className="offline-dialog"><DialogHeader><DialogTitle>{status==='ready'?'Ready for offline use':iphone?'Offline on your iPhone':'Use Absolver Pocket offline'}</DialogTitle><DialogDescription>{status==='preparing'?'Saving the app and move pictures. Interrupted downloads resume automatically while this app is open.':detail}</DialogDescription></DialogHeader>
    {installed&&status!=='ready'&&<p className="installed-note"><Check size={18}/><span>Your home-screen app is installed. This step saves its offline copy.</span></p>}
    {(status==='preparing'||progress.total>0&&status==='error')&&<div className="offline-progress"><Progress aria-label="Offline download progress" value={progress.total?percent:undefined}/><p role="status">{progress.total?`${progress.completed} of ${progress.total} files saved · ${percent}%`:'Preparing the download…'}</p></div>}
    {status==='ready'?<p className="offline-guidance">You can now turn off Wi-Fi and mobile data and reopen this app. Building and saving decks works offline.</p>:usable?<p className="offline-guidance">You can already build and save decks offline. Keep this app open while connected to finish saving every picture.</p>:<p className="offline-guidance">Keep this app open while connected until its offline copy is ready.</p>}
    {status==='error'&&<button className="primary-button" disabled={!online} onClick={()=>setRetry(n=>n+1)}><RefreshCw size={17}/>{online?'Retry now':'Connect to resume download'}</button>}
    {failedFile&&<details className="download-details"><summary>Download details</summary><p>{failedFile}</p></details>}
    {!installed&&<details className="install-help"><summary>Add to your home screen</summary><p>{iphone?'In Safari, tap Share → Add to Home Screen. Enable Open as Web App if shown, then tap Add.':'On iPhone, use Safari → Share → Add to Home Screen. On Android, use Chrome → menu → Add to home screen → Install.'}</p><p>Open the installed app once while connected and wait for “Ready offline”.</p></details>}
    <p className="muted small">Decks, notes and folders save on this device. Sync decks transfers saved changes through Google Drive when connected. Export a backup to Files regularly.</p>
    <DialogClose asChild><button className="secondary-button">Back to deck builder</button></DialogClose>
  </DialogContent></Dialog></>;
}
