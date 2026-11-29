import assert from 'node:assert/strict';
import {createServer} from 'vite';

class MemoryStorage{
 data=new Map();failKey=null;
 getItem(key){return this.data.get(key)??null;}
 setItem(key,value){if(key===this.failKey){this.failKey=null;throw new Error('Quota exceeded');}this.data.set(key,String(value));}
 removeItem(key){this.data.delete(key);}
 clear(){this.data.clear();}
}
globalThis.window=new EventTarget();globalThis.document={baseURI:'https://test.example/absolver-pocket-offline/'};
globalThis.localStorage=new MemoryStorage();
const originalFetch=globalThis.fetch;
globalThis.fetch=()=>{throw new Error('Unexpected network call');};
const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},logLevel:'error',server:{middlewareMode:true},appType:'custom'});
try{
 const deck=await server.ssrLoadModule('/lib/deck.ts');
 const device=await server.ssrLoadModule('/lib/device-decks.ts');
 const folders=await server.ssrLoadModule('/lib/device-folders.ts');
 const notes=await server.ssrLoadModule('/lib/device-guidelines.ts');
 const variants=await server.ssrLoadModule('/lib/deck-variations.ts');
 const backup=await server.ssrLoadModule('/lib/deck-backup.ts');
 const model=await server.ssrLoadModule('/lib/collection-sync.ts');
 const local=await server.ssrLoadModule('/lib/local-sync.ts');
 const cloud=await server.ssrLoadModule('/lib/google-drive-sync.ts');
 const editor=await server.ssrLoadModule('/lib/editor-state.ts');
 const pc=new MemoryStorage(),phone=new MemoryStorage();
 const use=store=>{globalThis.localStorage=store;};
 const save=(id,fields)=>device.saveOnDevice({...device.readDeviceDecks().find(d=>d.deviceId===id),...fields});
 use(pc);
 const parent=device.saveOnDevice({...deck.blankDeck('barehands','plus'),name:'Practice',notes:'Base notes'});
 const folder=folders.createFolder('Practice folder','plus');folders.moveDeckToFolder(parent,folder);
 const child=variants.createDeckVariation(parent,'Variation');
 const standard=device.saveOnDevice({...deck.blankDeck('sword','standard'),name:'Standard sword'});
 notes.savePersonalGuideline('faejin','Base guideline');
 const seed=backup.createDeckBackup();assert.equal(seed.version,2);
 use(phone);let result=backup.importDeckBackup(seed);assert.equal(result.added,3);
 assert.deepEqual(new Set(device.readDeviceDecks().map(d=>d.deviceId)),new Set([parent.deviceId,child.deviceId,standard.deviceId]));
 assert.equal(folders.readFolderCollection().variations[child.deviceId].parentId,parent.deviceId);
 assert.equal(folders.readFolderCollection().placements[parent.deviceId].folderId,folder);
 save(parent.deviceId,{notes:'Phone edit'});folders.renameFolder(folder,'Renamed on phone');notes.savePersonalGuideline('faejin','Phone guideline');
 const fromPhone=backup.createDeckBackup();
 use(pc);result=backup.importDeckBackup(fromPhone);assert.equal(result.updated,1);assert.equal(result.added,0);
 assert.equal(device.readDeviceDecks().find(d=>d.deviceId===parent.deviceId).notes,'Phone edit');
 assert.equal(folders.readFolderCollection().folders[0].name,'Renamed on phone');
 assert.equal(notes.readPersonalGuidelines().faejin.body,'Phone guideline');
 // Repeated transfers and stale backups cannot create duplicates or undo edits.
 const stableCollection=JSON.stringify(device.readDeviceDecks());
 for(const old of [fromPhone,fromPhone,seed]){result=backup.importDeckBackup(old);assert.equal(result.added,0);assert.equal(result.updated,0);}
 assert.equal(JSON.stringify(device.readDeviceDecks()),stableCollection);
 // Both devices now edit the same deck independently, including notes.
 const common=backup.createDeckBackup();use(phone);backup.importDeckBackup(common);
 save(parent.deviceId,{notes:'Mobile branch'});notes.savePersonalGuideline('faejin','Mobile branch guideline');
 const mobileBranch=backup.createDeckBackup();
 use(pc);save(parent.deviceId,{notes:'PC branch'});notes.savePersonalGuideline('faejin','PC branch guideline');
 const pcBranch=backup.createDeckBackup();result=backup.importDeckBackup(mobileBranch);
 assert.equal(result.conflicts,1);assert.equal(device.readDeviceDecks().length,4);
 assert(device.readDeviceDecks().some(d=>d.notes==='Mobile branch'));
 assert(device.readDeviceDecks().some(d=>d.notes==='PC branch'));
 assert(notes.readPersonalGuidelines().faejin.body.includes('Mobile branch guideline'));
 assert(notes.readPersonalGuidelines().faejin.body.includes('PC branch guideline'));
 const converged=backup.createDeckBackup();
 use(phone);backup.importDeckBackup(pcBranch);backup.importDeckBackup(converged);
 assert.equal(model.stable(local.captureLocalDocument()),model.stable(converged.sync));
 const conflict=device.readDeviceDecks().find(d=>d.name.endsWith('(conflict copy)'));
 assert.equal(folders.readFolderCollection().placements[conflict.deviceId].folderId,folder);
 device.deleteOnDevice(conflict);const deletedConflict=backup.createDeckBackup();
 use(pc);backup.importDeckBackup(deletedConflict);backup.importDeckBackup(mobileBranch);backup.importDeckBackup(pcBranch);
 assert(!device.readDeviceDecks().some(d=>d.deviceId===conflict.deviceId),'A deleted conflict copy stays deleted');
 // Deletion beats a stale backup, while a concurrent edited copy is retained.
 const beforeDelete=backup.createDeckBackup();use(phone);backup.importDeckBackup(beforeDelete);
 save(parent.deviceId,{notes:'Edited while PC deleted'});const editDuringDelete=backup.createDeckBackup();
 use(pc);device.deleteOnDevice(device.readDeviceDecks().find(d=>d.deviceId===parent.deviceId));const deletion=backup.createDeckBackup();
 backup.importDeckBackup(beforeDelete);assert(!device.readDeviceDecks().some(d=>d.deviceId===parent.deviceId));
 backup.importDeckBackup(editDuringDelete);assert(!device.readDeviceDecks().some(d=>d.deviceId===parent.deviceId));
 assert(device.readDeviceDecks().some(d=>d.notes==='Edited while PC deleted'&&d.name.endsWith('(conflict copy)')));
 assert(!folders.readFolderCollection().variations[child.deviceId]);
 // An unsaved open draft survives incoming updates and deletion. Saving it
 // against an outdated baseline creates a copy, keeping the remote saved deck.
 const open=device.readDeviceDecks().find(d=>d.deviceId===standard.deviceId),sig=editor.deckSignature(open),draft={...open,notes:'Unsaved editor draft'};
 const remote=save(standard.deviceId,{notes:'Remote saved version'});
 assert.equal(editor.reconcileOpenDeck(draft,sig,device.readDeviceDecks()),null);
 assert.equal(editor.reconcileOpenDeck(draft,sig,[]),null);
 const preserved=device.saveOnDevice(draft);assert.notEqual(preserved.deviceId,standard.deviceId);
 assert.equal(device.readDeviceDecks().find(d=>d.deviceId===standard.deviceId).notes,remote.notes);
 // Old version-1 backups use exact-content deduplication, never name guessing.
 const legacy={...seed,version:1};delete legacy.sync;
 const legacyDevice=new MemoryStorage();use(legacyDevice);
 assert.equal(backup.importDeckBackup(legacy).added,3);
 assert.equal(backup.importDeckBackup(legacy).added,0);
 assert.equal(backup.importDeckBackup(legacy).unchanged,3);
 const legacyEdited=structuredClone(legacy);legacyEdited.decks[0].deck.notes='An independently changed old-format deck';
 assert.equal(backup.importDeckBackup(legacyEdited).added,1);
 assert.equal(device.readDeviceDecks().length,4);
 // Validate the entire incoming document before altering the collection.
 const bad=structuredClone(seed);bad.sync.items['deck:invalid']=[];
 const beforeBad=new Map(localStorage.data);assert.throws(()=>backup.importDeckBackup(bad));assert.deepEqual(localStorage.data,beforeBad);
 use(pc);local.captureLocalDocument();const beforeFailure=new Map(localStorage.data);
 localStorage.failKey=device.DEVICE_KEY;assert.throws(()=>backup.importDeckBackup(seed),/storage/i);assert.deepEqual(localStorage.data,beforeFailure);

 // Fake Drive models immutable snapshots; a write failure never replaces any
 // other device's file or clears local changes. No real account is accessed.
 let serial=0,failCreate=false,failRead=false;const files=new Map(),removed=[];
 const transport={
  async list(){return [...files].map(([id,entry])=>({id,appProperties:{writer:entry.writer,absolverSync:'v1'}}));},
  async read(file){if(failRead)throw new Error('Interrupted download');return structuredClone(files.get(file.id).doc);},
  async create(doc,writer){if(failCreate)throw new Error('Interrupted upload');const id=String(++serial);files.set(id,{doc:structuredClone(doc),writer});return id;},
  async remove(id){removed.push(id);files.delete(id);}
 };
 use(pc);await cloud.syncWithTransport(transport,'google-account-1');assert.equal(local.hasPendingChanges(),false);
 use(phone);await cloud.syncWithTransport(transport,'google-account-1');
 const newPhone=device.saveOnDevice({...deck.blankDeck('barehands','standard'),name:'Phone new deck'});
 failCreate=true;const beforeFailedSync=new Map(files);await assert.rejects(cloud.syncWithTransport(transport,'google-account-1'),/Interrupted upload/);
 assert.deepEqual(files,beforeFailedSync);assert(local.hasPendingChanges());failCreate=false;
 await cloud.syncWithTransport(transport,'google-account-1');
 use(pc);await cloud.syncWithTransport(transport,'google-account-1');assert(device.readDeviceDecks().some(d=>d.deviceId===newPhone.deviceId));
 const beforeReadFailure=new Map(pc.data);failRead=true;await assert.rejects(cloud.syncWithTransport(transport,'google-account-1'),/Interrupted download/);assert.deepEqual(pc.data,beforeReadFailure);failRead=false;
 await assert.rejects(cloud.syncWithTransport(transport,'a-different-google-account'),/another Google account/);
 // Simultaneous uploads based on the same stale listing both remain readable.
 use(pc);save(standard.deviceId,{notes:'PC simultaneous'});const a=local.captureLocalDocument(),aActor=local.readSyncState().actor;
 use(phone);save(standard.deviceId,{notes:'Phone simultaneous'});const b=local.captureLocalDocument(),bActor=local.readSyncState().actor;
 const ids=await Promise.all([transport.create(a,aActor),transport.create(b,bActor)]);assert.notEqual(ids[0],ids[1]);
 use(pc);await cloud.syncWithTransport(transport,'google-account-1');
 use(phone);await cloud.syncWithTransport(transport,'google-account-1');
 assert(device.readDeviceDecks().some(d=>d.notes==='PC simultaneous'));
 assert(device.readDeviceDecks().some(d=>d.notes==='Phone simultaneous'));
 const final=local.captureLocalDocument();use(pc);await cloud.syncWithTransport(transport,'google-account-1');assert.equal(model.stable(local.captureLocalDocument()),model.stable(final));
 assert(removed.length>0,'Covered snapshots are retired after a durable replacement');
 // A user can keep editing during an upload. Those later saves remain local
 // and pending, then reach Drive on the next sync.
 save(standard.deviceId,{notes:'Before upload'});
 const createOriginal=transport.create;
 transport.create=async(doc,writer)=>{const id=await createOriginal(doc,writer);save(standard.deviceId,{notes:'Saved during upload'});return id;};
 const midUpload=await cloud.syncWithTransport(transport,'google-account-1');assert(midUpload.pending);
 assert(device.readDeviceDecks().some(d=>d.deviceId===standard.deviceId&&d.notes==='Saved during upload'));
 transport.create=createOriginal;await cloud.syncWithTransport(transport,'google-account-1');assert(!local.hasPendingChanges());
 // Explicit recovery is separate from merge: old deleted content can be
 // restored with new IDs without resurrecting its synchronized identity.
 const countBeforeRestore=device.readDeviceDecks().length;
 const restored=backup.importDeckBackup(seed,true);assert.equal(restored.added,3);assert.equal(device.readDeviceDecks().length,countBeforeRestore+3);
 // Exercise the actual Drive request adapter, pagination and scoped uploads.
 const requests=[];globalThis.fetch=async(url,init)=>{
  requests.push({url,init});assert.equal(init.headers.Authorization,'Bearer test-only-token');
  if(init.method==='POST')return Response.json({id:'uploaded'});
  if(init.method==='DELETE')return new Response(null,{status:204});
  if(url.includes('alt=media'))return Response.json(seed.sync);
  if(url.includes('pageToken='))return Response.json({files:[{id:'two',appProperties:{absolverSync:'v1'}}]});
  return Response.json({files:[{id:'one',appProperties:{absolverSync:'v1'}}],nextPageToken:'next-page'});
 };
 const adapter=cloud.driveTransport('test-only-token');assert.equal((await adapter.list()).length,2);
 assert.equal((await adapter.read({id:'one'})).format,'absolver-pocket-sync');
 assert.equal(await adapter.create(seed.sync,aActor),'uploaded');await adapter.remove('old');
 const upload=requests.find(r=>r.init.method==='POST');assert(upload.url.includes('uploadType=multipart'));assert(upload.init.body.includes('appDataFolder'));assert(!upload.init.body.includes('test-only-token'));
 assert(requests[0].url.includes('spaces=appDataFolder'));
 globalThis.fetch=async()=>new Response(null,{status:401});await assert.rejects(adapter.list(),/expired/);
 console.log('Sync checks passed: stable transfer IDs, stale/repeated imports, two-way changes, offline conflicts, deletion safety, notes/folders/variations, draft preservation, storage rollback, interrupted transfers, account-change guard, concurrent immutable uploads, pagination and restricted Drive requests. Live Google consent still requires configured credentials.');
}finally{globalThis.fetch=originalFetch;await server.close();}
