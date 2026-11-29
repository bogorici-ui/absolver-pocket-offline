import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,access} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {createHash,webcrypto} from 'node:crypto';

// Run after npm run build. Exercise the actual generated worker and assets,
// including GitHub Pages' project subpath, without a browser or network access.
const output=resolve('docs'),origin='https://coovlen-test.github.io';
const code=await readFile(join(output,'sw.js'),'utf8');
const html=await readFile(join(output,'index.html'),'utf8');
const paths=JSON.parse(code.match(/const RELATIVE_FILES=(\[[^\n]+\]);/)[1]);
const revisions=JSON.parse(code.match(/Object\.entries\((\{[^\n]+\})\)\.map/)[1]);
const version=JSON.parse(code.match(/const VERSION=("[^"]+");/)[1]);
const release=JSON.parse(await readFile(join(output,'app-version.json'),'utf8'));
assert.equal(release.version,version,'The updater and worker identify the same exact build');
assert(paths.includes('./'),'Precache the application entry point');
assert(!paths.includes('app-version.json'),'Version checks must reach the current deployment');
assert(paths.filter(path=>path.startsWith('moves/')).length>=193,'Ship the complete move artwork');
assert(paths.some(path=>path.startsWith('pwa/')&&path.endsWith('.js')));
assert(paths.some(path=>path.startsWith('pwa/')&&path.endsWith('.css')));
assert(!paths.some(path=>path.startsWith('/')||path.includes('..')),'Manifest paths must work under any repository name');
await access(join(output,'.nojekyll'));
for(const path of paths){
 const bytes=await readFile(join(output,path==='./'?'index.html':path));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),revisions[path],`Release hash differs for ${path}`);
}
for(const [,value] of html.matchAll(/(?:src|href)="([^"]+)"/g))assert(!value.startsWith('/'),`HTML escapes the repository subpath: ${value}`);
const manifest=JSON.parse(await readFile(join(output,'manifest.webmanifest'),'utf8'));
assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.id,'./');
for(const icon of manifest.icons)assert(paths.includes(icon.src),`Missing home-screen icon: ${icon.src}`);
const forbidden=[/\/api\/(?:decks|deck-folders|guidelines|suggestions)\b/,/signin-with-chatgpt/,/signout-with-chatgpt/,/absolver-pocket-coovlen\.[a-z0-9]+\.chatgpt\.site/];
for(const path of paths.filter(path=>path.endsWith('.js'))){
 const js=await readFile(join(output,path),'utf8');
 for(const pattern of forbidden)assert(!pattern.test(js),`Local client contains a cloud endpoint: ${path}: ${pattern}`);
}

const types={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json','.txt':'text/plain'};
function runtime(base,source=code,buckets=new Map()){
 const listeners={},requests=[];let online=true,failedPath,corruptPath,foreignPath,claimed=false,skipped=false;
 const absolute=value=>new URL(typeof value==='string'?value:value.url,origin).href;
 const caches={
  async open(name){
   if(!buckets.has(name))buckets.set(name,new Map());const bucket=buckets.get(name);
   return {
    async keys(){return [...bucket.keys()].map(url=>new Request(url));},
    async put(path,response){bucket.set(absolute(path),response.clone());},
    async match(path){return bucket.get(absolute(path))?.clone();}
   };
  },
  async keys(){return [...buckets.keys()];},async delete(name){return buckets.delete(name);}
 };
 const key=path=>new URL(path,origin).pathname;
 async function fetchMock(input){
  const path=key(typeof input==='string'?input:input.url);requests.push(path);
  assert(path.startsWith(base),`Resource escaped this GitHub Pages repository: ${path}`);
  assert(!/\/api\//.test(path),'Offline app must never call a deck/account API');
  if(!online||path===failedPath)throw new TypeError('Test connection interrupted');
  const filename=decodeURIComponent(path.slice(base.length));
  let bytes=await readFile(join(output,filename||'index.html'));
  if(path===corruptPath)bytes=Buffer.concat([bytes,Buffer.from('invalid release bytes')]);
  const response=new Response(bytes,{headers:{'content-type':filename?types[extname(filename)]??'application/octet-stream':'text/html'}});
  Object.defineProperty(response,'url',{value:path===foreignPath?'https://wrong.example'+path:origin+path});
  return response;
 }
 class RelativeRequest extends Request{constructor(input,options){super(typeof input==='string'?new URL(input,origin):input,options);}}
 const self={location:{origin,href:origin+base+'sw.js'},addEventListener:(type,fn)=>listeners[type]=fn,skipWaiting:async()=>{skipped=true;},clients:{claim:async()=>{claimed=true;}}};
 const context=vm.createContext({self,caches,fetch:fetchMock,Request:RelativeRequest,Response,URL,Set,Map,Promise,Error,AbortController,setTimeout,clearTimeout,crypto:webcrypto});
 vm.runInContext(source,context);
 async function event(type,extra={}){let pending=Promise.resolve(),response;listeners[type]({...extra,waitUntil:p=>{pending=p;},respondWith:p=>{response=p;}});await pending;return response;}
 async function message(type,progress=true){const updates=[];await event('message',{data:{type,progress},ports:[{postMessage:value=>updates.push(value)}]});return {updates,result:updates.at(-1)};}
 return {buckets,requests,event,message,setOnline:value=>{online=value;},setFailure:value=>{failedPath=value;},setCorruption:value=>{corruptPath=value;},setForeign:value=>{foreignPath=value;},get active(){return claimed&&skipped;}};
}

for(const base of ['/','/absolver-pocket-offline/','/another-name/']){
 const absolutePaths=paths.map(path=>new URL(path,origin+base).pathname);
 const image=absolutePaths.find(path=>path.startsWith(base+'moves/')&&path.endsWith('.png'));
 const script=absolutePaths.find(path=>path.startsWith(base+'pwa/')&&path.endsWith('.js'));
 const app=runtime(base);
 await app.event('install');await app.event('activate');assert(app.active);
 const initial=(await app.message('CHECK_OFFLINE')).result;
 assert(initial.usable,'The core must be usable immediately after install');assert(!initial.ready,'An incomplete artwork download is not fully ready');
 assert(app.requests.every(path=>path.startsWith(base+'pwa/')||path===base+'favicon.svg'));

 app.setFailure(image);
 const interrupted=await app.message('PREPARE_OFFLINE');
 assert(!interrupted.result.ready);assert(interrupted.result.usable);assert.equal(interrupted.result.reason,'network');
 assert.equal(interrupted.result.completed,paths.length-1,'An interrupted image must not discard completed resources');
 const firstCount=app.requests.length;app.setFailure(undefined);
 const resumed=await app.message('PREPARE_OFFLINE');
 assert(resumed.result.ready);assert.equal(resumed.result.completed,paths.length);
 assert.deepEqual(app.requests.slice(firstCount),[image],'Retry only the missing file');
 assert(resumed.updates.some(update=>update.type==='PROGRESS'));

 app.setOnline(false);const offlineCount=app.requests.length;
 for(const route of ['','?edition=standard','?edition=plus','?edition=plus&tab=saved','index.html?edition=plus']){
  const response=await app.event('fetch',{request:{url:origin+base+route,method:'GET',mode:'navigate'}});
  assert(response?.ok,`Offline navigation failed: ${base}${route}`);assert.equal(await response.text(),html);
 }
 for(const path of absolutePaths.filter(path=>path.startsWith(base+'pwa/')||path.startsWith(base+'moves/'))){
  const response=await app.event('fetch',{request:{url:origin+path,method:'GET',mode:'same-origin'}});
  assert(response?.ok,`Offline resource failed: ${path}`);
 }
 const punctuation=base+'moves/parry-%26-strike.png';
 assert((await app.event('fetch',{request:{url:origin+punctuation,method:'GET',mode:'same-origin'}}))?.ok,'Encoded artwork filenames work offline');
 assert.equal(app.requests.length,offlineCount,'Opening either edition and its artwork makes no offline network requests');
 for(const request of [
  {url:origin+base+'app-version.json?check=1',method:'GET',mode:'same-origin'},
  {url:'https://other.example/image.png',method:'GET',mode:'same-origin'},
  {url:origin+base,method:'POST',mode:'same-origin'}
 ])assert.equal(await app.event('fetch',{request}),undefined,'Unmanaged requests are not served from application cache');

 const cacheName=[...app.buckets.keys()].find(name=>name.endsWith(version));
 const bucket=app.buckets.get(cacheName);bucket.delete(origin+image);
 assert(!(await app.message('CHECK_OFFLINE')).result.ready,'Readiness detects browser-evicted files');
 app.setOnline(true);app.setCorruption(image);
 const corrupt=await app.message('PREPARE_OFFLINE');
 assert.equal(corrupt.result.reason,'resource');assert(!corrupt.result.ready);assert(!bucket.has(origin+image),'Never cache bytes from a mismatched release');
 app.setCorruption(undefined);app.setForeign(image);
 assert.equal((await app.message('PREPARE_OFFLINE')).result.reason,'resource');assert(!bucket.has(origin+image),'A redirected foreign resource must not be cached');
 app.setForeign(undefined);assert((await app.message('PREPARE_OFFLINE')).result.ready);

 // A fresh worker process uses persisted caches without a network connection.
 const reopened=runtime(base,code,app.buckets);reopened.setOnline(false);
 assert((await reopened.message('CHECK_OFFLINE')).result.ready);
 assert((await reopened.event('fetch',{request:{url:origin+base+'?edition=plus',method:'GET',mode:'navigate'}}))?.ok);
 assert.equal(reopened.requests.length,0);

 // New versions may reuse byte-identical assets, but cannot delete another
 // repository's offline cache or destroy the last usable release on failure.
 const otherCache='absolver-local-/unrelated-repository/-retained';app.buckets.set(otherCache,new Map());
 const updatedCode=code.replace(/const VERSION="[^"]+";/,'const VERSION="upgrade-test";');
 const update=runtime(base,updatedCode,app.buckets);await update.event('install');await update.event('activate');
 assert((await update.message('PREPARE_OFFLINE')).result.ready);assert.equal(update.requests.length,0,'Reuse unchanged files after verifying their hashes');
 assert(app.buckets.has(otherCache));
 const scriptRelative=decodeURIComponent(script.slice(base.length));
 const brokenCode=code.replace(/const VERSION="[^"]+";/,'const VERSION="broken-test";').replace(revisions[scriptRelative],'0'.repeat(64));
 const broken=runtime(base,brokenCode,app.buckets);await assert.rejects(broken.event('install'));
 assert(![...app.buckets.keys()].some(name=>name.endsWith('broken-test')));
 assert([...app.buckets.keys()].some(name=>name.endsWith('upgrade-test')));assert(app.buckets.has(otherCache));
}
console.log(`PASS: ${paths.length} verified assets; root and two GitHub repository subpaths; both editions offline; full artwork; interrupted downloads; corrupt/redirected resource rejection; fresh offline launches; safe cache updates; no bundled cloud endpoints.`);
