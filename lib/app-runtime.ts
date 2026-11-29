export const IS_NATIVE_APP=false;
export async function exportJson(filename:string,value:unknown){
 const text=JSON.stringify(value,null,2),blob=new Blob([text],{type:'application/json'});
 const file=new File([blob],filename,{type:'application/json'});
 if(navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file],title:filename});return;}catch(error){if((error as Error).name==='AbortError')return;throw error;}
 }
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function copyAppText(text:string){return navigator.clipboard.writeText(text);}
