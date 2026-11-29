'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,BookOpen,NotebookPen,Save} from 'lucide-react';
import {GUIDELINE_CATEGORIES,GUIDELINE_LIMIT,type GuidelineCategory} from '@/lib/guidelines';
import {GUIDELINES_EVENT,GUIDELINES_KEY,readPersonalGuidelines,savePersonalGuideline,type LocalGuideline} from '@/lib/device-guidelines';
import type {Ruleset} from '@/lib/deck';
import {GuidelineEditor} from './guideline-editor';
import {guidelineText} from '@/lib/guideline-format';
import {ClassFrameData} from './class-frame-data';

export function GuidelinesScreen({ruleset,onBack}:{ruleset:Ruleset;onBack:()=>void}){
 const [category,setCategory]=useState<GuidelineCategory>('general');
 const [view,setView]=useState<'personal'|'reference'>('personal');
 const [note,setNote]=useState<LocalGuideline>({body:'',updatedAt:null});
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const unsaved=useRef(false),savingLocally=useRef(false);
 const characterCount=useMemo(()=>guidelineText(note.body).length,[note.body]);
 const refresh=useCallback(()=>{
  if(savingLocally.current||unsaved.current)return;
  try{setNote(readPersonalGuidelines()[category]??{body:'',updatedAt:null});setError('');}
  catch(e){setError(e instanceof Error?e.message:'Could not read saved notes.');}
 },[category]);
 useEffect(()=>{
  refresh();
  const storage=(e:StorageEvent)=>{if(e.key===GUIDELINES_KEY||e.key===null)refresh();};
  window.addEventListener(GUIDELINES_EVENT,refresh);window.addEventListener('storage',storage);
  return()=>{window.removeEventListener(GUIDELINES_EVENT,refresh);window.removeEventListener('storage',storage);};
 },[refresh]);
 useEffect(()=>{
  const guard=(e:BeforeUnloadEvent)=>{if(unsaved.current){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);
 },[]);
 const change=useCallback((body:string)=>{
  setNote(n=>({...n,body}));setNotice('');savingLocally.current=true;
  try{const saved=savePersonalGuideline(category,body);setNote(saved);unsaved.current=false;setError('');}
  catch(e){unsaved.current=true;setError(e instanceof Error?e.message:'Could not save notes.');}
  finally{savingLocally.current=false;}
 },[category]);
 function navigate(action:()=>void){if(unsaved.current){setError('Copy your unsaved notes or retry saving before leaving this category.');return;}setError('');setNotice('');action();}
 return <main className="guidelines-screen" aria-labelledby="guidelines-title">
  <header className="guidelines-heading"><button className="secondary-button" onClick={()=>navigate(onBack)}><ArrowLeft size={17}/>Back to deck</button><h1 id="guidelines-title"><BookOpen size={22}/>Guidelines</h1></header>
  <p className="guidelines-intro">Your offline notebook for Standard and Plus. Notes stay on this device.</p>
  <nav className="guidelines-views" aria-label="Guidelines view"><button aria-pressed={view==='personal'} onClick={()=>navigate(()=>setView('personal'))}><NotebookPen size={17}/>My notes</button><button aria-pressed={view==='reference'} onClick={()=>navigate(()=>setView('reference'))}><BookOpen size={17}/>Frame data</button></nav>
  <nav className="guidelines-categories" aria-label="Guideline categories">{Object.entries(GUIDELINE_CATEGORIES).map(([key,label])=><button key={key} aria-pressed={category===key} onClick={()=>navigate(()=>setCategory(key as GuidelineCategory))}>{label}</button>)}</nav>
  <section className="guidelines-page" aria-labelledby="guideline-category-heading">
   <div className="guidelines-page-heading"><h2 id="guideline-category-heading">{GUIDELINE_CATEGORIES[category]}</h2><span>{view==='personal'?'Your personal notes':'Bundled reference data'}</span></div>
   {view==='personal'?<>
    <p className="muted small">Write tactics, training ideas, matchups, or reminders. Notes save automatically on this device and are not included in shared deck links.</p>
    <label className="field-label" htmlFor="guidelines-body">Your notes</label>
    <GuidelineEditor key={category} value={note.body} onChange={change} label="Your notes" placeholder={`Write your ${GUIDELINE_CATEGORIES[category].toLowerCase()} notes here…`}/>
    <div className="guidelines-save-status"><span id="guidelines-save-status" role="status">{unsaved.current?'Not saved — retry below':'Saved on this device'}</span><span>{characterCount.toLocaleString()} / {GUIDELINE_LIMIT.toLocaleString()}</span></div>
   </>:<><ClassFrameData category={category}/>{category==='general'&&<p className="muted small">Choose a fighting style above to read its bundled frame data. These reference values are included with this app release.</p>}</>}
   {error&&<p className="error-banner" role="alert">{error}</p>}{notice&&<p className="guidelines-notice" role="status">{notice}</p>}
   {view==='personal'&&<div className="guidelines-actions"><button className="primary-button" onClick={()=>{change(note.body);if(!unsaved.current)setNotice('Your notes are saved on this device.');}}><Save size={17}/>Save notes</button></div>}
  </section>
 </main>;
}
