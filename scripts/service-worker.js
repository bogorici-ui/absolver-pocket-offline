/* The build supplies a complete standalone app and content hashes. */
const VERSION=__VERSION__;
const ROOT=new URL("./",self.location.href);
const RELATIVE_FILES=__FILES__;
const FILES=RELATIVE_FILES.map(path=>new URL(path,ROOT).pathname);
const REVISIONS=Object.fromEntries(Object.entries(__REVISIONS__).map(([path,hash])=>[new URL(path,ROOT).pathname,hash]));
const SHELL_HTML=__SHELL_HTML__;
const PREFIX=`absolver-local-${ROOT.pathname}-`;
const CACHE=`${PREFIX}${VERSION}`;
const SHELL=ROOT.pathname;
const SHELL_ALIASES=new Set([SHELL,SHELL+'index.html']);
function canonicalPath(path){try{return path.split('/').map(part=>encodeURIComponent(decodeURIComponent(part))).join('/');}catch{return path;}}
const urls=new Map(FILES.map(path=>[canonicalPath(path),path]));
// cache.put() keys are the exact same-origin request URLs from this manifest.
const manifestPaths=new Map(FILES.map(path=>[new URL(path,self.location.origin).href,path]));
const CORE=FILES.filter(path=>path===SHELL||path.startsWith(SHELL+'pwa/')||path===SHELL+'favicon.svg');
let preparing;
const listeners=new Set();

function failure(reason,path,status){return Object.assign(new Error(`Offline download failed: ${path}${status?` (${status})`:''}`),{reason,path,status});}
async function reusePrevious(cache,path){
  // A release should download changed files, not every unchanged move picture.
  for(const name of (await caches.keys()).filter(name=>name.startsWith(PREFIX)&&name!==CACHE).reverse()){
    const response=await (await caches.open(name)).match(path);
    if(!response)continue;
    const bytes=await response.clone().arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash===REVISIONS[path]){await cache.put(path,response);return true;}
  }
  return false;
}
async function downloadOne(cache,path){
  if(path===SHELL){
    // Use the built HTML directly: no host redirect or injected network script.
    await cache.put(path,new Response(SHELL_HTML,{headers:{'Content-Type':'text/html; charset=utf-8'}}));return;
  }
  if(await reusePrevious(cache,path))return;
  for(let attempt=0;attempt<2;attempt++){
    const control=new AbortController(),timeout=setTimeout(()=>control.abort(),10000);
    try{
      const response=await fetch(new Request(path,{cache:'reload',credentials:'same-origin',signal:control.signal}));
      const finalUrl=new URL(response.url||path,self.location.origin);
      
      if(!response.ok)throw failure(response.status>=500||response.status===408||response.status===429?'network':'resource',path,response.status);
      if(finalUrl.origin!==self.location.origin||canonicalPath(finalUrl.pathname)!==canonicalPath(path))throw failure('resource',path);
      const type=response.headers.get('content-type')??'';
      if(path.endsWith('.js')&&!/javascript/.test(type))throw failure('resource',path);
      if(path.endsWith('.css')&&!type.includes('text/css'))throw failure('resource',path);
      if(/\.(png|svg)$/.test(path)&&!type.startsWith('image/'))throw failure('resource',path);
      if(/\.(json|webmanifest)$/.test(path)&&!type.includes('json'))throw failure('resource',path);
      const bytes=await response.clone().arrayBuffer();
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(digest!==REVISIONS[path])throw failure('resource',path);
      await cache.put(path,response);return;
    }catch(error){
      const reason=error.name==='QuotaExceededError'?'storage':error.reason??'network';
      if(reason!=='network'||attempt===1)throw Object.assign(error,{reason,path});
    }finally{clearTimeout(timeout);}
  }
}
async function downloadFiles(cache,paths,progress=()=>{}){
  let firstFailure;
  for(let i=0;i<paths.length;i+=3){
    const results=await Promise.allSettled(paths.slice(i,i+3).map(async path=>{await downloadOne(cache,path);progress();}));
    const failures=results.filter(result=>result.status==='rejected');
    const blocked=failures.find(result=>['storage'].includes(result.reason.reason));if(blocked)throw blocked.reason;
    if(failures.length===results.length&&failures.every(result=>result.reason.reason==='network'))throw failures[0].reason;
    // A slow or missing picture must not prevent all later files being saved.
    firstFailure??=failures[0]?.reason;
  }
  if(firstFailure)throw firstFailure;
}
async function status(){
  const cache=await caches.open(CACHE);
  const present=new Set((await cache.keys()).map(request=>manifestPaths.get(request.url)));
  const missing=FILES.filter(path=>!present.has(path));
  return {cache,missing,ready:missing.length===0,usable:CORE.every(path=>present.has(path)),completed:FILES.length-missing.length,total:FILES.length,version:VERSION};
}
function summary(state){const {ready,usable,completed,total,version}=state;return {ready,usable,completed,total,version};}
async function prepare(){
  const initial=await status();let completed=initial.completed;
  if(initial.ready)return summary(initial);
  const report=()=>{for(const listener of listeners)listener({type:'PROGRESS',usable:initial.usable,completed,total:FILES.length});};report();
  try{
    await downloadFiles(initial.cache,initial.missing,()=>{completed++;report();});
    return summary(await status());
  }catch(error){return {...summary(await status()),reason:error.reason??'network',path:error.path,status:error.status};}
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try{await downloadFiles(cache,CORE);await self.skipWaiting();}
    catch(error){await caches.delete(CACHE);throw error;}
  })());
});
self.addEventListener('activate',event=>{
  // Keep the previous working release until the new pictures are also saved.
  event.waitUntil(self.clients.claim());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING'){event.waitUntil(self.skipWaiting());return;}
  if(!['CHECK_OFFLINE','PREPARE_OFFLINE'].includes(event.data?.type))return;
  event.waitUntil((async()=>{
    const send=value=>{try{event.ports[0]?.postMessage(value);}catch{}};
    const progress=value=>{if(event.data.progress)send(value);};
    try{
      if(event.data.type==='CHECK_OFFLINE'){send(summary(await status()));return;}
      listeners.add(progress);
      if(!preparing)preparing=prepare().then(async result=>{
        if(result.ready){
          const old=(await caches.keys()).filter(name=>name.startsWith(PREFIX)&&name!==CACHE);
          await Promise.all(old.slice(0,-1).map(name=>caches.delete(name)));
        }
        return result;
      }).finally(()=>{preparing=null;});
      send(await preparing);
    }catch(error){send({ready:false,reason:error.name==='QuotaExceededError'?'storage':'network',version:VERSION});}
    finally{listeners.delete(progress);}
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  // Only this static application and its packaged resources are cached.
  if(request.mode==='navigate'&&SHELL_ALIASES.has(url.pathname)){
    event.respondWith((async()=>{
      const offline=await (await caches.open(CACHE)).match(SHELL);
      // Open instantly even when the connection is unavailable or just very slow.
      return offline??fetch(request);
    })());return;
  }
  const path=urls.get(canonicalPath(url.pathname));
  if(path){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE),stored=await cache.match(path);
      if(stored)return stored;
      await downloadOne(cache,path);return await cache.match(path);
    })());return;
  }
  // An open tab may still use the previous release's hashed scripts after update.
  if(url.pathname.startsWith(SHELL+'pwa/'))event.respondWith((async()=>{
    for(const name of (await caches.keys()).filter(name=>name.startsWith(PREFIX)).reverse()){
      const response=await (await caches.open(name)).match(request);if(response)return response;
    }
    return fetch(request);
  })());
});
