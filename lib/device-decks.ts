import {validateDeck,normalizeCreatedAt,type Deck} from './deck';
import {FOLDER_KEY,FOLDER_EVENT,removeDeckOrganization} from './device-folders';
export const DEVICE_KEY='absolver-pocket-local-decks-v1';
export const DEVICE_EVENT='absolver-local-decks-changed';
export function newDeviceId(){
 if(crypto.randomUUID)return crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
export function readDeviceDecks():Deck[]{
 const list=JSON.parse(localStorage.getItem(DEVICE_KEY)??'[]');
 if(!Array.isArray(list))throw new Error('Could not read the decks on this device. Keep a backup before clearing app data.');
 return list.map(d=>({...validateDeck(d),deviceId:d.deviceId,createdAt:normalizeCreatedAt(d.createdAt),updatedAt:normalizeCreatedAt(d.updatedAt),localVersion:d.localVersion??0,syncRevision:typeof d.syncRevision==='string'?d.syncRevision:undefined,pendingSync:false}));
}
function writeAll(decks:Deck[]){
 const serialized=JSON.stringify(decks);if(localStorage.getItem(DEVICE_KEY)===serialized)return;
 try{localStorage.setItem(DEVICE_KEY,serialized);}catch{throw new Error('Device storage is full or unavailable. Export your deck JSON to keep a copy.');}
 window.dispatchEvent(new Event(DEVICE_EVENT));
}
export function saveOnDevice(deck:Deck,asCopy=false):Deck{
 const all=readDeviceDecks();
 let previous=!asCopy?all.find(d=>deck.deviceId&&d.deviceId===deck.deviceId):undefined;
 if(!asCopy&&deck.deviceId&&(!previous||(((previous.syncRevision&&previous.syncRevision!==deck.syncRevision)||(deck.updatedAt&&previous.updatedAt!==deck.updatedAt))&&JSON.stringify(validateDeck(previous))!==JSON.stringify(validateDeck(deck))))){
  asCopy=true;previous=undefined;deck={...deck,name:deck.name.slice(0,64)+' (conflict copy)'};
 }
 const now=new Date(Math.max(Date.now(),Date.parse(previous?.updatedAt??'')+1||0)).toISOString();
 const next:Deck={...validateDeck(deck),deviceId:previous?.deviceId??(!asCopy?deck.deviceId:undefined)??newDeviceId(),createdAt:asCopy?now:normalizeCreatedAt(previous?.createdAt)??normalizeCreatedAt(deck.createdAt)??now,updatedAt:now,localVersion:(previous?.localVersion??0)+1,syncRevision:newDeviceId(),pendingSync:false};
 writeAll([...all.filter(d=>d.deviceId!==next.deviceId),next]);return next;
}
export function deleteOnDevice(deck:Deck){
 const all=readDeviceDecks(),before=new Map([DEVICE_KEY,FOLDER_KEY].map(key=>[key,localStorage.getItem(key)]));
 try{removeDeckOrganization(deck);writeAll(all.filter(d=>d.deviceId!==deck.deviceId));}
 catch(error){
  try{for(const [key,value] of before){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}}
  catch{throw new Error('Storage became unavailable. Check Saved decks before trying the deletion again.');}
  throw error;
 }finally{window.dispatchEvent(new Event(DEVICE_EVENT));window.dispatchEvent(new Event(FOLDER_EVENT));}
}
