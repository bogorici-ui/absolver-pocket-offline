'use client';
import {memo,useEffect,useLayoutEffect,useRef,useState,type ClipboardEvent,type FormEvent,type KeyboardEvent} from 'react';
import {Bold,Italic,Underline,List,ListOrdered,Undo2,Redo2} from 'lucide-react';
import {GUIDELINE_LIMIT} from '@/lib/guidelines';
import {encodeGuideline,guidelineHTML,guidelineNodes,guidelineText,nodesFromEditable,nodesText,plainGuidelineNodes,type GuidelineNode} from '@/lib/guideline-format';

function ContentNodes({nodes}:{nodes:GuidelineNode[]}){
 return <>{nodes.map((node,i)=>{
  if(typeof node==='string')return node;
  const Tag=node.tag;
  return Tag==='br'?<br key={i}/>:<Tag key={i}><ContentNodes nodes={node.children}/></Tag>;
 })}</>;
}
export const GuidelineContent=memo(function GuidelineContent({body}:{body:string}){
 return <div className="guideline-rich-content"><ContentNodes nodes={guidelineNodes(body)}/></div>;
});
const commands=[
 {command:'bold',label:'Bold',Icon:Bold,shortcut:'Ctrl/⌘ B'},
 {command:'italic',label:'Italic',Icon:Italic,shortcut:'Ctrl/⌘ I'},
 {command:'underline',label:'Underline',Icon:Underline,shortcut:'Ctrl/⌘ U'},
 {command:'insertUnorderedList',label:'Bullet points',Icon:List},
 {command:'insertOrderedList',label:'Numbered list',Icon:ListOrdered},
 {command:'undo',label:'Undo formatting or typing',Icon:Undo2},
 {command:'redo',label:'Redo formatting or typing',Icon:Redo2},
] as const;

export const GuidelineEditor=memo(function GuidelineEditor({value,onChange,label,placeholder,disabled=false}:{value:string;onChange:(body:string)=>void;label:string;placeholder:string;disabled?:boolean}){
 const editor=useRef<HTMLDivElement>(null),selection=useRef<Range|null>(null),lastValue=useRef<string|null>(null),composing=useRef(false);
 const textLength=useRef(0);
 const [active,setActive]=useState<Record<string,boolean>>({}),[message,setMessage]=useState('');
 useLayoutEffect(()=>{
  if(!editor.current||lastValue.current===value)return;
  editor.current.innerHTML=guidelineHTML(guidelineNodes(value));
  lastValue.current=value;textLength.current=guidelineText(value).length;selection.current=null;setActive({});setMessage('');
 },[value]);
 useEffect(()=>{
  function changed(){
   const root=editor.current,s=window.getSelection();
   if(!root||!s?.rangeCount||!root.contains(s.anchorNode)||!root.contains(s.focusNode))return;
   selection.current=s.getRangeAt(0).cloneRange();
   const next:Record<string,boolean>={};
   for(const item of commands)if(item.command!=='undo'&&item.command!=='redo')next[item.command]=document.queryCommandState(item.command);
   setActive(old=>Object.keys(next).every(key=>next[key]===old[key])?old:next);
  }
  document.addEventListener('selectionchange',changed);
  return()=>document.removeEventListener('selectionchange',changed);
 },[]);
 function restoreSelection(){
  const root=editor.current;if(!root)return false;
  root.focus({preventScroll:true});
  const s=window.getSelection();if(!s)return false;
  let range=selection.current;
  if(!range||!root.contains(range.commonAncestorContainer)){range=document.createRange();range.selectNodeContents(root);range.collapse(false);}
  s.removeAllRanges();s.addRange(range);return true;
 }
 function commit(){
  const root=editor.current;if(!root||composing.current)return;
  try{
   const nodes=nodesFromEditable(root),text=nodesText(nodes);
   if(text.length>GUIDELINE_LIMIT){
    setMessage(`Notes can contain up to ${GUIDELINE_LIMIT.toLocaleString()} characters. The last change was not kept.`);
    root.innerHTML=guidelineHTML(guidelineNodes(lastValue.current??''));selection.current=null;return;
   }
   const body=text?encodeGuideline(nodes):'';
   setMessage('');if(body!==lastValue.current){lastValue.current=body;textLength.current=text.length;onChange(body);}
  }catch(e){root.innerHTML=guidelineHTML(guidelineNodes(lastValue.current??''));selection.current=null;setMessage(`The last change was not kept. ${e instanceof Error?e.message:'Could not format this note.'}`);}
 }
 function command(name:string){
  if(disabled||!restoreSelection())return;
  // Browser editing commands retain native selection, list continuation and undo
  // on iOS. No editor library, polling or document-wide mutation observer is used.
  try{document.execCommand('styleWithCSS',false,'false');document.execCommand(name,false);commit();
   if(name!=='undo'&&name!=='redo')setActive(a=>({...a,[name]:document.queryCommandState(name)}));
  }catch{setMessage('This formatting action is not available in this browser.');}
 }
 function paste(event:ClipboardEvent<HTMLDivElement>){
  event.preventDefault();if(disabled)return;
  try{
   const html=event.clipboardData.getData('text/html'),plain=event.clipboardData.getData('text/plain');
   if(html.length>1000000||plain.length>GUIDELINE_LIMIT){setMessage('Paste a smaller section of text.');return;}
   const template=document.createElement('template');
   // Templates are inert. Only a fresh, escaped allowlisted tree is inserted.
   if(html)template.innerHTML=html;
   const nodes=html?nodesFromEditable(template.content):plainGuidelineNodes(plain);
   const selected=window.getSelection()?.toString().length??0;
   if(textLength.current-selected+nodesText(nodes).length>GUIDELINE_LIMIT){setMessage(`This paste would exceed ${GUIDELINE_LIMIT.toLocaleString()} characters.`);return;}
   document.execCommand('insertHTML',false,guidelineHTML(nodes));commit();
  }catch{setMessage('Could not paste that formatting. Try pasting as plain text.');}
 }
 function keyboard(event:KeyboardEvent<HTMLDivElement>){
  if(event.ctrlKey||event.metaKey){const key=event.key.toLowerCase(),cmd=key==='b'?'bold':key==='i'?'italic':key==='u'?'underline':null;if(cmd){event.preventDefault();command(cmd);}}
 }
 function beforeInput(event:FormEvent<HTMLDivElement>){
  const input=event.nativeEvent as InputEvent;
  if(input.isComposing||!input.inputType?.startsWith('insert'))return;
  const selected=window.getSelection()?.toString().length??0;
  const addition=input.data?.length??(input.inputType==='insertParagraph'||input.inputType==='insertLineBreak'?1:0);
  if(textLength.current-selected+addition>GUIDELINE_LIMIT){event.preventDefault();setMessage(`Notes can contain up to ${GUIDELINE_LIMIT.toLocaleString()} characters.`);}
 }
 return <div className="guideline-editor-wrap">
  <div className="guideline-toolbar" role="group" aria-label="Note formatting">{commands.map(({command:name,label:buttonLabel,Icon,...rest})=><button key={name} type="button" disabled={disabled} aria-label={buttonLabel} title={`${buttonLabel}${'shortcut' in rest?` (${rest.shortcut})`:''}`} aria-pressed={name==='undo'||name==='redo'?undefined:!!active[name]} onMouseDown={e=>e.preventDefault()} onClick={()=>command(name)}><Icon size={19}/></button>)}</div>
  <p className="guideline-format-hint">Select text to format it, or turn on a style before typing. Enter continues a list; Enter again ends it.</p>
  <div id="guidelines-body" ref={editor} className="text-input guidelines-editor guideline-rich-content" role="textbox" aria-label={label} aria-multiline="true" aria-describedby="guidelines-save-status" aria-disabled={disabled} contentEditable={!disabled} suppressContentEditableWarning data-placeholder={placeholder} spellCheck onInput={commit} onBeforeInput={beforeInput} onKeyDown={keyboard} onPaste={paste} onDrop={e=>e.preventDefault()} onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;commit();}}/>
  {message&&<p className="error-text" role="alert">{message}</p>}
 </div>;
});
