import {guidelineCategory,validateGuideline,type GuidelineCategory} from './guidelines';

export const GUIDELINES_KEY='absolver-pocket-local-guidelines-v1';
export const GUIDELINES_EVENT='absolver-local-guidelines-changed';
export type LocalGuideline={body:string;updatedAt:string|null};
type Pages=Partial<Record<GuidelineCategory,LocalGuideline>>;
type Store={version:1;pages:Pages};

function read():Store{
 const raw=localStorage.getItem(GUIDELINES_KEY);if(!raw)return {version:1,pages:{}};
 let value:unknown;
 try{value=JSON.parse(raw);}catch{throw new Error('Could not read your saved notes. Do not clear app data.');}
 if(!value||typeof value!=='object'||(value as Store).version!==1||!(value as Store).pages||typeof (value as Store).pages!=='object')throw new Error('Could not read your saved notes. Do not clear app data.');
 const pages:Pages={};
 for(const [category,page] of Object.entries((value as Store).pages)){
  if(!guidelineCategory(category)||!page||typeof page!=='object')throw new Error('Could not read your saved notes. Do not clear app data.');
  validateGuideline({category,body:page.body,revision:0});
  pages[category]={body:page.body,updatedAt:typeof page.updatedAt==='string'?page.updatedAt:null};
 }
 return {version:1,pages};
}
function write(store:Store){
 try{localStorage.setItem(GUIDELINES_KEY,JSON.stringify(store));}
 catch{throw new Error('Device storage is full or unavailable. Keep this screen open and copy your notes before leaving.');}
 window.dispatchEvent(new Event(GUIDELINES_EVENT));
}
export const readPersonalGuidelines=():Pages=>read().pages;
export function savePersonalGuideline(category:GuidelineCategory,body:string):LocalGuideline{
 validateGuideline({category,body,revision:0});
 const store=read(),previous=store.pages[category];
 if(previous?.body===body)return previous;
 const note={body,updatedAt:new Date().toISOString()};
 store.pages[category]=note;write(store);return note;
}
