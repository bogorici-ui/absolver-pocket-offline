/** A small, versioned document format. Existing plain-text notes remain valid.
 * Only text and these formatting tags are stored; attributes and raw HTML are
 * never rendered, including when a document arrives from another device. */
export const RICH_GUIDELINE_PREFIX = 'absolver-rich:v1\n';
export const GUIDELINE_STORAGE_LIMIT = 400000;
const TAGS = ['p','div','br','strong','em','u','ul','ol','li'] as const;
export type GuidelineTag = typeof TAGS[number];
export type GuidelineNode = string | {tag:GuidelineTag;children:GuidelineNode[]};
const blocks = new Set(['p','div','ul','ol','li']);

export function readRichGuideline(body:string):GuidelineNode[]|null {
 if(!body.startsWith(RICH_GUIDELINE_PREFIX))return null;
 if(body.length>GUIDELINE_STORAGE_LIMIT)throw new Error('The formatted note is too large.');
 const parsed:unknown=JSON.parse(body.slice(RICH_GUIDELINE_PREFIX.length));
 let count=0;
 function check(value:unknown,depth:number):GuidelineNode[] {
  if(!Array.isArray(value)||depth>32)throw new Error('This note has unsupported formatting.');
  return value.map(node=>{
   if(++count>40000)throw new Error('This note has too much formatting.');
   if(typeof node==='string')return node;
   if(!node||typeof node!=='object'||!('tag' in node)||!TAGS.includes(node.tag as GuidelineTag)||!('children' in node))throw new Error('This note has unsupported formatting.');
   const children=check(node.children,depth+1);
   if(node.tag==='br'&&children.length)throw new Error('This note has unsupported formatting.');
   return {tag:node.tag as GuidelineTag,children};
  });
 }
 return check(parsed,0);
}
export function plainGuidelineNodes(body:string):GuidelineNode[] {
 return body.split('\n').map(line=>({tag:'div',children:line?[line]:[{tag:'br',children:[]}]}));
}
export function guidelineNodes(body:string):GuidelineNode[] {
 try{return readRichGuideline(body)??plainGuidelineNodes(body);}catch{return plainGuidelineNodes(body);}
}
export function nodesText(nodes:GuidelineNode[]):string {
 let text='',previousBlock=false;
 for(const [index,node] of nodes.entries()){
  const block=typeof node!=='string'&&blocks.has(node.tag);
  if(index>0&&(block||previousBlock))text+='\n';
  const content=typeof node==='string'?node:node.tag==='br'?'\n':node.children.length===1&&typeof node.children[0]!=='string'&&node.children[0].tag==='br'?'':nodesText(node.children);
  text+=content;previousBlock=block;
 }
 return text;
}
export function guidelineText(body:string):string {
 if(!body.startsWith(RICH_GUIDELINE_PREFIX))return body;
 try{return nodesText(readRichGuideline(body)!);}catch{return body;}
}
export function encodeGuideline(nodes:GuidelineNode[]):string {
 const body=RICH_GUIDELINE_PREFIX+JSON.stringify(nodes);
 readRichGuideline(body);return body;
}
export function combineGuidelines(first:string,second:string):string {
 if(!first.startsWith(RICH_GUIDELINE_PREFIX)&&!second.startsWith(RICH_GUIDELINE_PREFIX))return `${first}\n\n— Notes from this device —\n${second}`;
 return encodeGuideline([...guidelineNodes(first),{tag:'div',children:[{tag:'br',children:[]}]},{tag:'div',children:['— Notes from this device —']},...guidelineNodes(second)]);
}
const escapeText=(text:string)=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function guidelineHTML(nodes:GuidelineNode[]):string {
 return nodes.map(node=>typeof node==='string'?escapeText(node):node.tag==='br'?'<br>':`<${node.tag}>${guidelineHTML(node.children)}</${node.tag}>`).join('');
}

/** Read an editable DOM or inert clipboard template into the allowlisted model. */
export function nodesFromEditable(root:Pick<Node,'childNodes'>):GuidelineNode[] {
 let count=0;
 function visit(parent:Pick<Node,'childNodes'>,depth:number):GuidelineNode[] {
  if(depth>32)throw new Error('Too many nested list levels. Paste as plain text instead.');
  return Array.from(parent.childNodes).flatMap((node):GuidelineNode[]=>{
   if(++count>40000)throw new Error('This note has too much formatting.');
   if(node.nodeType===3)return [node.textContent??''];
   if(node.nodeType!==1)return [];
   const el=node as HTMLElement,tag=el.tagName.toLowerCase();
   if(['script','style','iframe','object','embed','svg','math','noscript','template','input','button'].includes(tag))return [];
   let children=tag==='br'?[]:visit(el,depth+1);
   if(tag==='b'||tag==='strong')return [{tag:'strong',children}];
   if(tag==='i'||tag==='em')return [{tag:'em',children}];
   if(tag==='span'){
    if(el.style.fontWeight==='bold'||Number(el.style.fontWeight)>=600)children=[{tag:'strong',children}];
    if(el.style.fontStyle==='italic')children=[{tag:'em',children}];
    if(el.style.textDecorationLine.includes('underline'))children=[{tag:'u',children}];
   }
   if(TAGS.includes(tag as GuidelineTag))return [{tag:tag as GuidelineTag,children}];
   if(/^h[1-6]$/.test(tag))return [{tag:'div',children:[{tag:'strong',children}]}];
   if(['section','article','blockquote','pre','header','footer'].includes(tag))return [{tag:'div',children}];
   return children;
  });
 }
 return visit(root,0);
}
