import type {Ruleset} from './deck';
import type {SavedDeckSort} from './saved-deck-search';

export type WorkspaceTab='deck'|'moves'|'saved';
export const WORKSPACE_KEY='absolver-pocket-local-workspace-v1';
type View={tab:WorkspaceTab;slot:number|null};
type WorkspaceState={version:1;edition?:Ruleset;views?:Partial<Record<Ruleset,View>>;folders?:Record<string,Partial<Record<Ruleset,string>>>;folderSorts?:Record<string,Partial<Record<Ruleset,Record<string,SavedDeckSort>>>>};
const isTab=(value:unknown):value is WorkspaceTab=>value==='deck'||value==='moves'||value==='saved';
function read():WorkspaceState{
  try{const value=JSON.parse(localStorage.getItem(WORKSPACE_KEY)??'null');if(value?.version===1)return value;}catch{}
  return {version:1};
}
function write(value:WorkspaceState){try{localStorage.setItem(WORKSPACE_KEY,JSON.stringify(value));}catch{/* Preference failures must not prevent deck editing. */}}
export function rememberWorkspace(edition:Ruleset,tab:WorkspaceTab,slot:number|null){
  const state=read();write({...state,edition,views:{...state.views,[edition]:{tab,slot}}});
}
export function restoreWorkspace(edition:Ruleset,search:string){
  const params=new URLSearchParams(search),state=read(),shared=params.has('deck'),explicitEdition=params.has('edition'),explicitTab=params.get('tab');
  // The installed app starts at /. Explicit edition switches and shared links
  // always take priority over the remembered edition.
  const resumePlus=edition==='standard'&&state.edition==='plus'&&!shared&&!explicitEdition&&!isTab(explicitTab);
  const view=state.views?.[edition],tab=shared?'deck':isTab(explicitTab)?explicitTab:isTab(view?.tab)?view.tab:'deck';
  const slot=!shared&&tab==='deck'&&Number.isInteger(view?.slot)&&view!.slot!>=0&&view!.slot!<16?view!.slot!:null;
  return {resumePlus,tab,slot};
}
export function rememberFolder(edition:Ruleset,scope:string,folder:string){
  const state=read();write({...state,folders:{...state.folders,[scope]:{...state.folders?.[scope],[edition]:folder}}});
}
export function restoreFolder(edition:Ruleset,scope:string):string{
  const value=read().folders?.[scope]?.[edition];return typeof value==='string'?value:'all';
}
export function rememberFolderSort(edition:Ruleset,scope:string,folder:string,sort:SavedDeckSort){
 const state=read();write({...state,folderSorts:{...state.folderSorts,[scope]:{...state.folderSorts?.[scope],[edition]:{...state.folderSorts?.[scope]?.[edition],[folder]:sort}}}});
}
export function restoreFolderSort(edition:Ruleset,scope:string,folder:string):SavedDeckSort{
 const value=read().folderSorts?.[scope]?.[edition]?.[folder];return value&&['recent','newest','oldest','az'].includes(value)?value:'recent';
}
