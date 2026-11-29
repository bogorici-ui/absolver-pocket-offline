'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Folder,FolderPlus,FolderOpen,Library,Inbox,Pencil,Trash2,Copy,ArrowRight,Swords,LoaderCircle,Search,X,ChevronDown,CalendarDays,GitBranch} from 'lucide-react';
import {toast} from 'sonner';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {deckDamageSummary,normalizeCreatedAt,type Deck,type Ruleset} from '@/lib/deck';
import {emptyFolders,folderForDeck,MAX_FOLDER_NAME,type FolderCollection} from '@/lib/folder-model';
import {FOLDER_EVENT,readFolderCollection,createFolder,renameFolder,deleteFolder,folderScope} from '@/lib/device-folders';
import {copyOrMoveToFolder,visibleCollectionDecks} from '@/lib/collection-copy';
import {rememberFolder,restoreFolder,rememberFolderSort,restoreFolderSort} from '@/lib/workspace-state';
import {filterSavedDecks,type SavedDeckSort} from '@/lib/saved-deck-search';
import {savedDeckFamilies,filterSavedDeckFamilies,sortSavedDeckFamilies} from '@/lib/saved-deck-families';
type Confirm={title:string;description:string;actionLabel?:string;action:()=>void};
type Props={decks:Deck[];ruleset:Ruleset;loading:boolean;onOpen:(deck:Deck)=>void;onDuplicate:(deck:Deck)=>void;onDelete:(deck:Deck)=>void;onConfirm:(confirm:Confirm)=>void;onChange:()=>void;onBuilder:()=>void;onVariations:(deck:Deck)=>void};
export function SavedDeckCollection({decks,ruleset,loading,onOpen,onDuplicate,onDelete,onConfirm,onChange,onBuilder,onVariations}:Props){
 const [collection,setCollection]=useState<FolderCollection>(emptyFolders),[selected,setSelected]=useState('all');
 const [editor,setEditor]=useState<{id?:string;name:string}|null>(null),[error,setError]=useState(''),[storageError,setStorageError]=useState('');
 const [query,setQuery]=useState(''),searchInput=useRef<HTMLInputElement>(null);
 const searching=!!query.trim();
 const [sort,setSort]=useState<SavedDeckSort>('recent');
 const damageByDeck=useMemo(()=>new Map(decks.map(deck=>[deck,deckDamageSummary(deck)])),[decks]);
 useEffect(()=>{
  const refresh=()=>{try{setCollection(readFolderCollection());setSelected(restoreFolder(ruleset,folderScope()));setStorageError('');}catch(e){setStorageError(e instanceof Error?e.message:'Could not load folders.');}};
  refresh();setQuery('');window.addEventListener(FOLDER_EVENT,refresh);window.addEventListener('storage',refresh);
  return()=>{window.removeEventListener(FOLDER_EVENT,refresh);window.removeEventListener('storage',refresh);};
 },[ruleset]);
 function selectFolder(id:string){setQuery('');setSelected(id);rememberFolder(ruleset,folderScope(),id);}
 function clearSearch(){setQuery('');searchInput.current?.focus();}
 const folders=collection.folders.filter(f=>f.ruleset===ruleset).sort((a,b)=>a.name.localeCompare(b.name));
 const current=folders.find(f=>f.id===selected),view=selected==='unfiled'?'unfiled':current?.id??'all';
 const folderOf=(deck:Deck)=>folderForDeck(collection,deck);
 const families=useMemo(()=>savedDeckFamilies(visibleCollectionDecks(decks),collection),[decks,collection]);
 const collectionDecks=useMemo(()=>families.map(f=>f.deck),[families]);
 const sortView=searching?'search':view;
 useEffect(()=>{setSort(restoreFolderSort(ruleset,folderScope(),sortView));},[ruleset,sortView]);
 function selectSort(value:SavedDeckSort){setSort(value);rememberFolderSort(ruleset,folderScope(),sortView,value);}
 const visible=useMemo(()=>sortSavedDeckFamilies(filterSavedDeckFamilies(families,ruleset,collection,view,query),sort),[families,ruleset,collection,view,query,sort]);
 const unfiled=collectionDecks.filter(d=>!folderOf(d)).length;
 function saveFolder(){
  if(!editor)return;
  try{
   if(editor.id)renameFolder(editor.id,editor.name);else selectFolder(createFolder(editor.name,ruleset));
   toast.success(editor.id?'Folder renamed.':'Folder created.');setEditor(null);onChange();
  }catch(e){setError(e instanceof Error?e.message:'Could not save this folder.');}
 }
 function removeFolder(){
  if(!current)return;const folder=current;
  onConfirm({title:`Delete folder “${folder.name}”?`,description:'Your decks will be kept and moved to Unfiled. Only the folder will be removed.',actionLabel:'Delete folder',action:()=>{
   try{deleteFolder(folder.id);selectFolder('unfiled');toast.success('Folder deleted. Your decks are kept in Unfiled.');onChange();}
   catch(e){toast.error(e instanceof Error?e.message:'Could not delete this folder.');}
  }});
 }
 function move(deck:Deck,folderId:string){
  try{copyOrMoveToFolder(deck,folderId||null);toast.success(folderId?`Moved to ${folders.find(f=>f.id===folderId)?.name}.`:'Moved to Unfiled.');onChange();}
  catch(e){toast.error(e instanceof Error?e.message:'Could not move this deck.');}
 }
 return <>
  <div className="saved-search" role="search" aria-label="Search saved decks">
   <label htmlFor={`saved-search-${ruleset}`}>Search saved decks</label>
   <div className="saved-search-input"><Search size={19} aria-hidden="true"/><input ref={searchInput} id={`saved-search-${ruleset}`} type="search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')clearSearch();}} placeholder="Search by deck name…" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby={`saved-search-help-${ruleset}`} aria-controls={`saved-results-${ruleset}`}/>{query&&<button type="button" className="icon-button" aria-label="Clear deck search" onClick={clearSearch}><X size={18}/></button>}</div>
   <p id={`saved-search-help-${ruleset}`}>Searches all {ruleset==='plus'?'Plus':'vanilla'} decks, including linked variations, folders and Unfiled.</p>
  </div>
  <section className="saved-folders" aria-label="Deck folders">
   <div className="folder-toolbar"><div><h2><Folder size={19}/>Folders</h2><p>Organize your {ruleset==='plus'?'Plus':'vanilla'} decks by style, matchup, or game plan. Linked variations stay under their original deck.</p></div><button className="secondary-button" onClick={()=>{setError('');setEditor({name:''});}}><FolderPlus size={17}/>New folder</button></div>
   {storageError&&<p className="error-text" role="alert">{storageError}</p>}
   <nav className="folder-list" aria-label="Choose a deck folder">
    <button className="folder-chip" aria-pressed={!searching&&view==='all'} onClick={()=>selectFolder('all')}><Library size={17}/><span>All decks</span><small>{collectionDecks.length}</small></button>
    <button className="folder-chip" aria-pressed={!searching&&view==='unfiled'} onClick={()=>selectFolder('unfiled')}><Inbox size={17}/><span>Unfiled</span><small>{unfiled}</small></button>
    {folders.map(f=><button className="folder-chip" aria-pressed={!searching&&view===f.id} onClick={()=>selectFolder(f.id)} key={f.id}><Folder size={17}/><span>{f.name}</span><small>{collectionDecks.filter(d=>folderOf(d)?.id===f.id).length}</small></button>)}
   </nav>
  </section>
  <div className="folder-view-heading"><h2>{searching?'Search results':current?<><FolderOpen size={19}/>{current.name}</>:view==='unfiled'?'Unfiled':'All decks'}<span role="status" aria-live="polite">{visible.length} {searching?(visible.length===1?'match':'matches'):(visible.length===1?'deck':'decks')}</span></h2><label className="saved-sort"><span className="sr-only">Sort saved decks</span><NativeSelect aria-label="Sort saved decks" className="choice" value={sort} onChange={e=>selectSort(e.target.value as SavedDeckSort)}><NativeSelectOption value="recent">Recent</NativeSelectOption><NativeSelectOption value="newest">Newest</NativeSelectOption><NativeSelectOption value="oldest">Oldest</NativeSelectOption><NativeSelectOption value="az">A–Z</NativeSelectOption></NativeSelect></label>{!searching&&current&&<div className="folder-actions"><button className="secondary-button" onClick={()=>{setError('');setEditor({id:current.id,name:current.name});}}><Pencil size={16}/>Rename</button><button className="icon-button" aria-label={`Delete folder ${current.name}`} onClick={removeFolder}><Trash2 size={17}/></button></div>}</div>
  <p className="saved-sort-note">{sort==='recent'?'Recent: last saved changes to any linked version first.':sort==='newest'?'Newest creation date first.':sort==='oldest'?'Oldest creation date first.':'Deck names in alphabetical order.'}</p>
  <div id={`saved-results-${ruleset}`}>
  {!visible.length?(loading&&!decks.length?<div className="empty-state"><LoaderCircle className="spin"/>Loading your decks…</div>:searching?<div className="empty-state"><Search/><h2>No matching decks.</h2><p>Try another name. This search includes every folder and Unfiled.</p><button className="secondary-button" onClick={clearSearch}>Clear search<X size={16}/></button></div>:<div className="empty-state">{current?<FolderOpen/>:<Library/>}<h2>{current?'No decks in this folder yet.':view==='unfiled'?'No unfiled decks.':'No saved decks yet.'}</h2><p>{current?'Choose this folder from the Folder menu on any saved deck.':view==='unfiled'?'Your saved decks are organized into folders.':'Build a deck, give it a name, and tap Save deck. Saving works offline.'}</p>{view!=='all'?<button className="secondary-button" onClick={()=>selectFolder('all')}>View all decks<ArrowRight size={16}/></button>:<button className="secondary-button" onClick={onBuilder}>Back to the builder<ArrowRight size={16}/></button>}</div>):
   <div className="saved-grid">{visible.map(family=>{
    const d=family.deck,variations=family.members.filter(member=>member!==d);
    const matches=searching?filterSavedDecks(variations,ruleset,collection,'all',query):[];
    const key=d.deviceId??d.id!,createdAt=normalizeCreatedAt(d.createdAt),damage=damageByDeck.get(d)!;
    const average=damage.average===null?'—':damage.average.toFixed(1);
    const damageDescription=!damage.equipped?'No equipped moves.':!damage.known?'Damage data is unavailable for these moves.':`Average listed damage across ${damage.known} of ${damage.equipped} equipped moves, including alternates. Empty slots and moves without damage data are excluded.`;
    return <article className="saved-card" key={key}>
     <h2>{d.name}</h2>
     <div className="saved-card-summary">
      <div className="saved-card-meta"><span className="weapon-badge"><Swords size={14}/>{d.weapon==='sword'?'Weapon · Sword':'Barehanded'}</span><span><CalendarDays size={14}/>{createdAt?<span>Created <time dateTime={createdAt}>{new Date(createdAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</time></span>:'Creation date unavailable'}</span></div>
      <span className="saved-card-damage" title={damageDescription} aria-label={`Average damage: ${average}. ${damageDescription}`}><span>Avg. damage</span><strong>{average}</strong>{damage.known<damage.equipped&&<small>{damage.known?`${damage.known}/${damage.equipped} known`:'No damage data'}</small>}</span>
     </div>
     <button className="secondary-button saved-open" onClick={()=>onOpen(d)}>Open deck<ArrowRight size={16}/></button>
     {variations.length>0&&<button type="button" className="secondary-button saved-variations saved-family-button" onClick={()=>onVariations(d)}><GitBranch size={17}/>Variations <span>{variations.length}</span></button>}
     {matches.length>0&&<div className="saved-variation-matches"><p>Matching variations</p>{matches.map(member=><button type="button" key={member.id??member.deviceId} onClick={()=>onOpen(member)}>{member.name}<ArrowRight size={15}/></button>)}</div>}
     <details className="saved-card-manage"><summary aria-label={`Manage ${d.name}`}>Manage deck<ChevronDown size={16}/></summary>
     {!variations.length&&<button type="button" className="secondary-button saved-variations" onClick={()=>onVariations(d)}><GitBranch size={17}/>Variations</button>}
     <div className="deck-folder-field"><label htmlFor={`folder-${key}`}><Folder size={14}/>Folder</label><NativeSelect id={`folder-${key}`} aria-label={`Folder for ${d.name}`} className="choice" value={folderOf(d)?.id??''} onChange={e=>move(d,e.target.value==='__unfiled__'?'':e.target.value)}><NativeSelectOption value="">Unfiled</NativeSelectOption>{folders.map(f=><NativeSelectOption key={f.id} value={f.id}>{f.name}</NativeSelectOption>)}</NativeSelect></div>
     <div className="saved-card-actions"><button className="secondary-button" aria-label={`Duplicate ${d.name}`} onClick={()=>onDuplicate(d)}><Copy size={16}/>Duplicate</button><button className="icon-button" aria-label={`Delete ${d.name}`} onClick={()=>onDelete(d)}><Trash2 size={17}/></button></div>
     </details>
    </article>;
   })}</div>}
  </div>
  <Dialog open={!!editor} onOpenChange={open=>{if(!open)setEditor(null);}}><DialogContent className="folder-dialog"><DialogHeader><DialogTitle>{editor?.id?'Rename folder':'Create a folder'}</DialogTitle><DialogDescription>Group decks by how you play, such as Faejin pressure, defensive builds, or practice.</DialogDescription></DialogHeader><form onSubmit={e=>{e.preventDefault();saveFolder();}}><label className="field-label" htmlFor="folder-name">Folder name</label><input id="folder-name" className="text-input" value={editor?.name??''} maxLength={MAX_FOLDER_NAME} autoFocus autoComplete="off" placeholder="e.g. Faejin pressure" onChange={e=>{setEditor(v=>v?{...v,name:e.target.value}:v);setError('');}}/>{error&&<p className="error-text" role="alert">{error}</p>}<div className="folder-dialog-actions"><button type="button" className="secondary-button" onClick={()=>setEditor(null)}>Cancel</button><button className="primary-button" type="submit" disabled={!editor?.name.trim()}>{editor?.id?'Save name':'Create folder'}</button></div></form></DialogContent></Dialog>
 </>;
}
