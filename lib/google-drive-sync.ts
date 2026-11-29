import config from './google-sync-config.json';
import {parseSyncDocument,mergeSync,emptySync,materialize,stable,newSyncId,MAX_SYNC_BYTES,type SyncDocument} from './collection-sync';
import {captureLocalDocument,readSyncState,applySyncDocument,markSynced,hasPendingChanges} from './local-sync';

export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';
export const googleSyncConfigured=/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(config.googleClientId);
type TokenResponse={access_token?:string;expires_in?:number;scope?:string;error?:string};
type GoogleOAuth={initTokenClient:(options:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(r:TokenResponse)=>void;error_callback:(error:{type?:string})=>void})=>{requestAccessToken:(options:{prompt:string})=>void}};
declare global {interface Window {google?:{accounts?:{oauth2?:GoogleOAuth}}}}
export type DriveAccount={id:string;email:string;name:string};
let access:{token:string;expires:number;account:DriveAccount}|null=null;
let loading:Promise<void>|null=null;
export const connectedDriveAccount=()=>access?.account??null;
export const driveAccessValid=()=>!!access&&Date.now()<access.expires;
export function disconnectDrive(){access=null;}
export function prepareGoogleAuth():Promise<void>{
 if(!googleSyncConfigured)return Promise.reject(new Error('Google Drive sync has not been activated for this app yet.'));
 if(window.google?.accounts?.oauth2)return Promise.resolve();
 if(loading)return loading;
 loading=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.referrerPolicy='no-referrer';
  const timer=setTimeout(()=>{script.remove();loading=null;reject(new Error('Google sign-in did not load. Check your connection and try again.'));},20000);
  script.onload=()=>{clearTimeout(timer);if(window.google?.accounts?.oauth2)resolve();else{loading=null;reject(new Error('Google sign-in is unavailable.'));}};
  script.onerror=()=>{clearTimeout(timer);script.remove();loading=null;reject(new Error('Could not load Google sign-in. Check your connection or content blocker.'));};
  document.head.appendChild(script);
 });return loading;
}
async function request(token:string,path:string,init:RequestInit={},upload=false):Promise<Response>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch(`https://www.googleapis.com/${upload?'upload/':''}drive/v3/${path}`,{...init,headers:{...init.headers,Authorization:`Bearer ${token}`},signal:controller.signal,cache:'no-store'});
  if(response.status===401){access=null;throw new Error('Google access expired. Connect Google Drive again to continue.');}
  if(response.status===403)throw new Error('Google Drive declined this request. Check that the Drive API is enabled and app-data access was granted.');
  if(response.status===429)throw new Error('Google Drive is busy. Your decks are saved here; try syncing again shortly.');
  if(!response.ok)throw new Error(`Google Drive could not finish syncing (${response.status}). Your local decks are kept.`);
  return response;
 }catch(error){
  if(error instanceof Error&&error.name==='AbortError')throw new Error('Sync timed out. Your local decks are kept; try again when connected.');
  throw error;
 }finally{clearTimeout(timer);}
}
// Call directly from a click after prepareGoogleAuth has completed. No await
// before requestAccessToken: mobile browsers require the user's activation.
export function connectGoogleDrive():Promise<DriveAccount>{
 const oauth=window.google?.accounts?.oauth2;
 if(!googleSyncConfigured||!oauth)return Promise.reject(new Error('Wait for Google sign-in to load, then try again.'));
 return new Promise((resolve,reject)=>{
  const client=oauth.initTokenClient({client_id:config.googleClientId,scope:DRIVE_SCOPE,include_granted_scopes:false,
   callback:response=>{
    if(response.error||!response.access_token||!response.scope?.split(' ').includes(DRIVE_SCOPE)){reject(new Error('Google Drive access was not granted. Offline editing still works.'));return;}
    const token=response.access_token,expires=Date.now()+Math.max(0,(Number(response.expires_in)||0)-60)*1000;
    void request(token,'about?fields=user(permissionId,emailAddress,displayName)').then(r=>r.json()).then(data=>{
     if(!data.user?.permissionId||!data.user?.emailAddress)throw new Error('Could not identify the connected Google account.');
     const account={id:String(data.user.permissionId),email:String(data.user.emailAddress),name:String(data.user.displayName??'')};
     access={token,expires,account};resolve(account);
    }).catch(reject);
   },error_callback:error=>reject(new Error(error.type==='popup_closed'?'Google sign-in was closed. Your decks remain on this device.':'Allow the Google sign-in popup, then try again.'))});
  client.requestAccessToken({prompt:'select_account'});
 });
}
type DriveFile={id:string;size?:string;appProperties?:{writer?:string;absolverSync?:string}};
export interface SyncTransport{
 list():Promise<DriveFile[]>;
 read(file:DriveFile):Promise<SyncDocument>;
 create(doc:SyncDocument,writer:string):Promise<string>;
 remove(id:string):Promise<void>;
}
export function driveTransport(token:string):SyncTransport{
 return {
  async list(){
   const files:DriveFile[]=[],seen=new Set<string>();let pageToken='';
   do{
    if(seen.has(pageToken))throw new Error('Google Drive returned incomplete results. Try again.');seen.add(pageToken);
    const params=new URLSearchParams({spaces:'appDataFolder',q:"trashed = false and appProperties has { key='absolverSync' and value='v1' }",fields:'nextPageToken,incompleteSearch,files(id,size,appProperties)',pageSize:'1000',...(pageToken?{pageToken}:{})});
    const data=await (await request(token,'files?'+params)).json();
    if(data.incompleteSearch||!Array.isArray(data.files))throw new Error('Google Drive could not read the complete collection. Nothing was replaced.');
    for(const file of data.files){if(typeof file.id!=='string'||file.appProperties?.absolverSync!=='v1')throw new Error('Unexpected sync file.');files.push(file);}
    if(files.length>1000)throw new Error('Too many sync snapshots. Export a backup before contacting the app owner.');
    pageToken=data.nextPageToken??'';
   }while(pageToken);
   return [...new Map(files.map(f=>[f.id,f])).values()];
  },
  async read(file){
   if(Number(file.size)>MAX_SYNC_BYTES)throw new Error('A Drive sync file is too large. Your local decks are kept.');
   const response=await request(token,'files/'+encodeURIComponent(file.id)+'?alt=media');
   const text=await response.text();if(new TextEncoder().encode(text).length>MAX_SYNC_BYTES)throw new Error('A Drive sync file is too large.');
   return parseSyncDocument(JSON.parse(text));
  },
  async create(doc,writer){
   const content=JSON.stringify(parseSyncDocument(doc)),boundary='absolver_'+newSyncId();
   const metadata={name:`absolver-pocket-${newSyncId()}.json`,mimeType:'application/json',parents:['appDataFolder'],appProperties:{absolverSync:'v1',writer}};
   const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
   const data=await (await request(token,'files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body},true)).json();
   if(typeof data.id!=='string')throw new Error('Google Drive did not confirm the upload. Try syncing again.');return data.id;
  },
  async remove(id){await request(token,'files/'+encodeURIComponent(id),{method:'DELETE'});}
 };
}
// Each upload is immutable. Concurrent devices never overwrite a shared file,
// so this does not depend on undocumented Drive compare-and-swap behavior.
export async function syncWithTransport(transport:SyncTransport,accountId:string,allowAccountChange=false){
 captureLocalDocument();
 const state=readSyncState();
 if(state.accountId&&state.accountId!==accountId&&!allowAccountChange)throw new Error('This device was synced to another Google account. Confirm the new account before merging.');
 const files=await transport.list(),documents:SyncDocument[]=[];
 for(let i=0;i<files.length;i+=4)documents.push(...await Promise.all(files.slice(i,i+4).map(f=>transport.read(f))));
 const remote=mergeSync(emptySync(),...documents);
 const outgoing=parseSyncDocument(mergeSync(remote,captureLocalDocument()));
 materialize(outgoing); // Validate combined notes and relationships before upload.
 const needsUpload=stable(remote)!==stable(outgoing)||files.filter(f=>f.appProperties?.writer===state.actor).length>1;
 if(needsUpload)await transport.create(outgoing,state.actor);
 // Re-capture after network waits to retain edits made while syncing.
 const result=applySyncDocument(outgoing);markSynced(accountId,outgoing);
 let cleanupPending=false;
 if(needsUpload){
  for(let i=0;i<files.length;i++){
   const file=files[i];
   if(file.appProperties?.writer!==state.actor)continue;
   // Only retire this device's snapshots already covered by the durable new
   // upload. Another tab's later upload is not in this listing and is retained.
   if(stable(mergeSync(outgoing,documents[i]))!==stable(outgoing))continue;
   try{await transport.remove(file.id);}catch{cleanupPending=true;}
  }
 }
 return {...result,pending:hasPendingChanges(),cleanupPending};
}
let active:Promise<Awaited<ReturnType<typeof syncWithTransport>>>|null=null;
export function syncGoogleDrive(allowAccountChange=false){
 if(active)return active;
 if(!access||!driveAccessValid())return Promise.reject(new Error('Connect Google Drive to sync. Your decks remain saved on this device.'));
 const {token,account}=access;
 const run=()=>syncWithTransport(driveTransport(token),account.id,allowAccountChange);
 const work=async()=>navigator.locks?await navigator.locks.request('absolver-pocket-drive-sync',run):await run();
 const pending=work().finally(()=>{active=null;});active=pending;return pending;
}
