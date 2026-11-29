import {build} from 'vite';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve,relative,join} from 'node:path';
import {createHash} from 'node:crypto';
await build();
const root=resolve('docs');
async function walk(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=join(dir,e.name);result.push(...e.isDirectory()?await walk(path):[path]);}return result;}
const paths=(await walk(root)).sort();
const hash=createHash('sha256');const files=[],revisions={};
const template=await readFile('scripts/service-worker.js','utf8');hash.update(template);
for(const path of paths){const name=relative(root,path).replaceAll('\\','/');const url=name==='index.html'?'./':name;const bytes=await readFile(path);files.push(url);revisions[url]=createHash('sha256').update(bytes).digest('hex');hash.update(name);hash.update(bytes);}
const version=hash.digest('hex').slice(0,16);
const shell=await readFile(join(root,'index.html'),'utf8');
await writeFile(join(root,'sw.js'),template.replace('__VERSION__',()=>JSON.stringify(version)).replace('__FILES__',()=>JSON.stringify(files)).replace('__REVISIONS__',()=>JSON.stringify(revisions)).replace('__SHELL_HTML__',()=>JSON.stringify(shell)));
await writeFile(join(root,'app-version.json'),JSON.stringify({version}));
await writeFile(join(root,'.nojekyll'),'');
console.log(`Offline edition ${version}: ${files.length} files. Publish the docs folder with GitHub Pages.`);
