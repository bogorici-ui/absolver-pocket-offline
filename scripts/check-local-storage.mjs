import assert from 'node:assert/strict';
import {createServer} from 'vite';

// Exercise actual app modules with isolated browser storage. No network is
// available to this test: saving and importing must work entirely on device.
class MemoryStorage {
 data=new Map(); failKey=null;
 getItem(key){return this.data.get(key)??null;}
 setItem(key,value){if(key===this.failKey){this.failKey=null;throw new Error('Quota exceeded');}this.data.set(key,String(value));}
 removeItem(key){this.data.delete(key);}
 clear(){this.data.clear();}
}
globalThis.localStorage=new MemoryStorage();
globalThis.window=new EventTarget();
globalThis.document={baseURI:'https://example.test/absolver-pocket/'};
const originalFetch=globalThis.fetch;
globalThis.fetch=()=>{throw new Error('Local collection attempted a network request');};
const server=await createServer({configFile:false,base:'/absolver-pocket/',optimizeDeps:{noDiscovery:true,include:[]},logLevel:'error',server:{middlewareMode:true},appType:'custom'});
try {
 const deck=await server.ssrLoadModule('/lib/deck.ts');
 const device=await server.ssrLoadModule('/lib/device-decks.ts');
 const folders=await server.ssrLoadModule('/lib/device-folders.ts');
 const variations=await server.ssrLoadModule('/lib/deck-variations.ts');
 const backups=await server.ssrLoadModule('/lib/deck-backup.ts');
 const notes=await server.ssrLoadModule('/lib/device-guidelines.ts');
 const rich=await server.ssrLoadModule('/lib/guideline-format.ts');
 const editor=await server.ssrLoadModule('/lib/editor-state.ts');
 const categories=['general','kahlt','windfall','forsaken','faejin','stagger'];
 const expected=[];
 for(const edition of ['standard','plus']){
  const folder=folders.createFolder(`${edition} practice`,edition);
  let original=device.saveOnDevice({...deck.blankDeck('barehands',edition),name:`${edition} deck`,notes:'First notes'});
  const key=original.deviceId,created=original.createdAt;
  original=device.saveOnDevice({...original,name:`${edition} edited`,notes:'Edited notes'});
  assert.equal(original.deviceId,key);assert.equal(original.createdAt,created);
  assert.equal(original.pendingSync,false);assert.equal(original.localVersion,2);
  assert.equal(device.readDeviceDecks().filter(d=>d.deviceId===key).length,1);
  folders.moveDeckToFolder(original,folder);
  const child=variations.createDeckVariation(original,`${edition} variation`);
  assert.equal(folders.readFolderCollection().placements[child.deviceId].folderId,folder);
  assert.equal(folders.readFolderCollection().variations[child.deviceId].parentId,key);
  assert.throws(()=>variations.linkDeckVariation(original,child),/variation of itself/);
  const oldSignature=editor.deckSignature(original);
  const newer=device.saveOnDevice({...original,notes:'Latest saved notes'});
  assert.equal(editor.reconcileOpenDeck(original,oldSignature,device.readDeviceDecks()).deck.notes,'Latest saved notes');
  const link=deck.deckShareUrl(newer,'https://example.test');
  assert.equal(new URL(link).pathname,'/absolver-pocket/');
  assert.equal(new URL(link).searchParams.get('edition'),edition);
  assert.equal(deck.decodeDeck(link).notes,'Latest saved notes');
  assert.equal(deck.rulesetOf(deck.decodeDeck(link)),edition);
  expected.push([newer.name,newer.notes], [child.name,child.notes]);
 }
 assert(deck.movesFor('standard').every(m=>!m.art||m.art.startsWith('/absolver-pocket/moves/')));
 assert(deck.movesFor('plus').every(m=>!m.art||m.art.startsWith('/absolver-pocket/moves/')));
 for(const category of categories)notes.savePersonalGuideline(category,rich.encodeGuideline([{tag:'p',children:[{tag:'strong',children:[`${category} rich notes`]}]}]));
 const backup=backups.createDeckBackup(),parsed=backups.parseDeckBackup(JSON.stringify(backup));
 assert.equal(parsed.decks.length,4);assert.equal(parsed.folders.length,2);assert.equal(parsed.variations.length,2);assert.equal(parsed.guidelines.length,6);
 assert(!JSON.stringify(backup).includes('pendingSync'));assert(!JSON.stringify(backup).includes('deviceId'));assert(backup.sync,'Backups preserve stable identities in their sync history');
 const savedStorage=new Map(localStorage.data);
 // Simulate a fresh app install and a JSON transfer to the other device.
 localStorage.clear();assert.equal(backups.importDeckBackup(parsed).added,4);
 assert.deepEqual(device.readDeviceDecks().map(d=>[d.name,d.notes]).sort(),expected.sort());
 assert.equal(Object.keys(folders.readFolderCollection().variations).length,2);
 assert.deepEqual(Object.fromEntries(Object.entries(notes.readPersonalGuidelines()).map(([key,n])=>[key,n.body])),Object.fromEntries(backup.guidelines.map(n=>[n.category,n.body])));
 const oldBackup={...backup,version:1};delete oldBackup.guidelines;delete oldBackup.sync;
 const beforeOldNotes=localStorage.getItem(notes.GUIDELINES_KEY);
 backups.importDeckBackup(oldBackup);assert.equal(localStorage.getItem(notes.GUIDELINES_KEY),beforeOldNotes);
 // A failed collection import must put all three stores back as they were.
 const beforeFailure=new Map(localStorage.data);localStorage.failKey=folders.FOLDER_KEY;
 assert.throws(()=>backups.importDeckBackup(parsed,true),/storage/);
 assert.deepEqual(localStorage.data,beforeFailure);
 // Delete a parent: its surviving variation and notes are retained, unlinked.
 localStorage.data=new Map(savedStorage);
 const parent=device.readDeviceDecks().find(d=>d.name==='standard edited');
 const child=device.readDeviceDecks().find(d=>d.name==='standard variation');
 device.deleteOnDevice(parent);
 assert(!device.readDeviceDecks().some(d=>d.deviceId===parent.deviceId));
 assert(device.readDeviceDecks().some(d=>d.deviceId===child.deviceId));
 assert(!folders.readFolderCollection().variations[child.deviceId]);
 assert.equal(editor.reconcileOpenDeck(parent,editor.deckSignature(parent),device.readDeviceDecks()).removed,true);
 const deletionSnapshot=JSON.stringify([...localStorage.data]);
 // Re-reading storage represents a reload; deleted records do not return.
 assert.equal(device.readDeviceDecks().length,3);assert.equal(JSON.stringify([...localStorage.data]),deletionSnapshot);
 const folderId=folders.readFolderCollection().folders.find(f=>f.ruleset==='standard').id;
 folders.deleteFolder(folderId);assert.equal(device.readDeviceDecks().length,3);
 assert.equal(folders.readFolderCollection().placements[child.deviceId].folderId,null);
 console.log('Local storage checks passed: both editions, edits, deletes, reloads, folders, variations, rich guideline backups, rollback and repository-subpath links/artwork; zero network requests.');
} finally {
 globalThis.fetch=originalFetch;
 await server.close();
}
