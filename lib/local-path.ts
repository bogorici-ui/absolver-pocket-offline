/** All internal URLs stay under this GitHub Pages repository, including /repo/. */
export const BASE_PATH=typeof document==='undefined'?'/':new URL(import.meta.env?.BASE_URL??'./',document.baseURI).pathname;
export const localPath=(path:string)=>BASE_PATH+path.replace(/^\/+/, '');
