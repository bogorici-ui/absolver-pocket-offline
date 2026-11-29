import {BASE_PATH,localPath} from './local-path';
export type UpdatePhase='checking'|'downloading'|'refreshing';

function abortable<T>(work:Promise<T>,signal:AbortSignal):Promise<T>{
 return new Promise((resolve,reject)=>{
  const stop=()=>reject(signal.reason??new Error('Update cancelled.'));
  if(signal.aborted){void work.catch(()=>{});stop();return;}
  signal.addEventListener('abort',stop,{once:true});
  work.then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));
 });
}

function controllingWorker(registration:ServiceWorkerRegistration,signal:AbortSignal):Promise<ServiceWorker>{
 return new Promise((resolve,reject)=>{
  const watched=new Set<ServiceWorker>();
  const finish=(error?:unknown,worker?:ServiceWorker)=>{
   registration.removeEventListener('updatefound',check);
   navigator.serviceWorker.removeEventListener('controllerchange',check);
   signal.removeEventListener('abort',cancel);
   for(const item of watched)item.removeEventListener('statechange',check);
   if(error)reject(error);else resolve(worker!);
  };
  const cancel=()=>finish(signal.reason??new Error('Update cancelled.'));
  function check(){
   if(signal.aborted){cancel();return;}
   for(const worker of [registration.installing,registration.waiting,registration.active])if(worker&&!watched.has(worker)){
    watched.add(worker);worker.addEventListener('statechange',check);
   }
   registration.waiting?.postMessage({type:'SKIP_WAITING'});
   const worker=registration.active;
   if(!registration.installing&&!registration.waiting&&worker?.state==='activated'&&navigator.serviceWorker.controller===worker)finish(undefined,worker);
   // Retiring the previous worker is normal while its replacement activates.
   else if((!worker||worker.state==='redundant')&&[...watched].some(item=>item.state==='redundant')&&!registration.installing&&!registration.waiting)finish(new Error('The update could not finish downloading. Your current app is still available. Try again.'));
  }
  registration.addEventListener('updatefound',check);
  navigator.serviceWorker.addEventListener('controllerchange',check);
  signal.addEventListener('abort',cancel,{once:true});check();
 });
}

function workerRelease(worker:ServiceWorker,signal:AbortSignal):Promise<{version?:string;usable?:boolean}>{
 return new Promise((resolve,reject)=>{
  const channel=new MessageChannel();
  const close=()=>{channel.port1.close();signal.removeEventListener('abort',cancel);};
  const cancel=()=>{close();reject(signal.reason??new Error('Update cancelled.'));};
  if(signal.aborted){cancel();return;}
  signal.addEventListener('abort',cancel,{once:true});
  channel.port1.onmessage=event=>{if(event.data?.type==='PROGRESS')return;close();resolve(event.data??{});};
  try{worker.postMessage({type:'CHECK_OFFLINE'},[channel.port2]);}catch(error){close();reject(error);}
 });
}

/** Never discard caches or user data. Reload only after the advertised release
 * controls this tab and its offline core is complete. The caller checkpoints
 * the current draft immediately before the reload. */
export async function refreshToLatest({beforeReload,onPhase,signal,timeoutMs=60000}:{beforeReload:()=>void;onPhase:(phase:UpdatePhase)=>void;signal?:AbortSignal;timeoutMs?:number}){
 if(!navigator.onLine)throw new Error('You are offline. Connect to Wi-Fi or mobile data, then try again.');
 if(!('serviceWorker' in navigator)||!window.isSecureContext)throw new Error('Open this app over HTTPS in Safari or Chrome to update it.');
 const controller=new AbortController();
 const cancel=()=>controller.abort(new Error('Update cancelled.'));
 if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});
 const timer=setTimeout(()=>controller.abort(new Error('The update is taking too long. Your current app and draft are kept. Try again when your connection is stable.')),timeoutMs);
 try{
  onPhase('checking');
  const response=await abortable(fetch(`${localPath('app-version.json')}?check=${Date.now()}`,{cache:'no-store',credentials:'same-origin',signal:controller.signal}),controller.signal);
  if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw new Error('Could not check the latest version. Please try again shortly.');
  const latest=await abortable(response.json(),controller.signal);
  const version=latest&&typeof latest==='object'&&'version' in latest?latest.version:null;
  if(typeof version!=='string'||!/^[a-f0-9]{16}$/.test(version))throw new Error('The latest version is not ready yet. Please try again shortly.');
  onPhase('downloading');
  const registration=await abortable(navigator.serviceWorker.register(localPath('sw.js'),{scope:BASE_PATH,updateViaCache:'none'}),controller.signal);
  await abortable(registration.update(),controller.signal);
  const worker=await controllingWorker(registration,controller.signal);
  const installed=await workerRelease(worker,controller.signal);
  if(installed.version!==version||!installed.usable)throw new Error('The new version has not finished installing. Your current app and draft are kept. Please try again.');
  if(controller.signal.aborted)throw controller.signal.reason;
  beforeReload();
  onPhase('refreshing');
  window.location.reload();
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}

export function writeVerified(storage:Storage,key:string,value:unknown){
 const text=JSON.stringify(value);
 storage.setItem(key,text);
 if(storage.getItem(key)!==text)throw new Error('The draft could not be preserved on this device.');
}
