import {GUIDELINE_STORAGE_LIMIT,nodesText,readRichGuideline} from './guideline-format';
export const GUIDELINE_CATEGORIES = {
 general: 'General deck building', kahlt: 'Kahlt', windfall: 'Windfall',
 forsaken: 'Forsaken', faejin: 'Faejin', stagger: 'Stagger',
} as const;
export type GuidelineCategory = keyof typeof GUIDELINE_CATEGORIES;
export const GUIDELINE_LIMIT = 20000;
export type GuidelinePage = {category:GuidelineCategory;body:string;revision:number;updatedAt:string|null};
export const guidelineCategory = (value:unknown):value is GuidelineCategory => typeof value==='string'&&Object.hasOwn(GUIDELINE_CATEGORIES,value);
export const emptyGuideline = (category:GuidelineCategory):GuidelinePage => ({category,body:'',revision:0,updatedAt:null});
export function validateGuideline(value:unknown):{category:GuidelineCategory;body:string;revision:number}{
 if(!value||typeof value!=='object')throw new Error('Enter guideline notes.');
 const v=value as Record<string,unknown>;
 if(!guidelineCategory(v.category))throw new Error('Choose a guidelines category.');
 if(typeof v.body!=='string'||v.body.length>GUIDELINE_STORAGE_LIMIT)throw new Error(`Notes must be at most ${GUIDELINE_LIMIT.toLocaleString()} characters.`);
 const formatted=readRichGuideline(v.body);
 if((formatted?nodesText(formatted):v.body).length>GUIDELINE_LIMIT)throw new Error(`Notes must be at most ${GUIDELINE_LIMIT.toLocaleString()} characters.`);
 if(!Number.isSafeInteger(v.revision)||Number(v.revision)<0)throw new Error('Reload the notes before saving.');
 return {category:v.category,body:v.body,revision:Number(v.revision)};
}
