import {newDeviceId} from './device-decks';
import {rulesetOf,type Deck,type Ruleset} from './deck';
import {applyFolderOperation,emptyFolders,folderName,validateFolderOperation,type FolderCollection,type FolderOperation} from './folder-model';
export const FOLDER_KEY='absolver-pocket-local-folders-v1',FOLDER_EVENT='absolver-local-folders-changed';
export const folderScope=()=> 'device-only';
export function readFolderCollection():FolderCollection{
 const raw=localStorage.getItem(FOLDER_KEY);if(!raw)return emptyFolders();
 const value=JSON.parse(raw);if(value?.version!==1||!value.collection||!Array.isArray(value.collection.folders))throw new Error('Could not read your folders on this device.');
 return value.collection;
}
function write(collection:FolderCollection){
 const serialized=JSON.stringify({version:1,collection});if(localStorage.getItem(FOLDER_KEY)===serialized)return;
 try{localStorage.setItem(FOLDER_KEY,serialized);}catch{throw new Error('Device storage is full or unavailable. Your folder change was not saved.');}
 window.dispatchEvent(new Event(FOLDER_EVENT));
}
export function queueOrganizationOperation(operation:FolderOperation){write(applyFolderOperation(readFolderCollection(),validateFolderOperation(operation)));}
export function removeDeckOrganization(deck:Deck){const deckId=deck.deviceId;if(deckId)queueOrganizationOperation({id:newDeviceId(),type:'remove-deck',deckId});}
const queue=queueOrganizationOperation;
function uniqueName(name:string,ruleset:Ruleset,except?:string){
 if(readFolderCollection().folders.some(f=>f.ruleset===ruleset&&f.id!==except&&f.name.toLocaleLowerCase()===name.toLocaleLowerCase()))throw new Error('A folder with this name already exists.');
}
export function createFolder(name:string,ruleset:Ruleset){
 const clean=folderName(name);uniqueName(clean,ruleset);const id=newDeviceId();
 queue({id:newDeviceId(),type:'create',folderId:id,name:clean,ruleset});return id;
}
export function renameFolder(folderId:string,name:string){
 const folder=readFolderCollection().folders.find(f=>f.id===folderId);if(!folder)throw new Error('This folder was removed.');
 const clean=folderName(name);uniqueName(clean,folder.ruleset,folderId);
 queue({id:newDeviceId(),type:'rename',folderId,name:clean});
}
export function deleteFolder(folderId:string){queue({id:newDeviceId(),type:'delete',folderId});}
export function moveDeckToFolder(deck:Deck,folderId:string|null){
 // Folder changes are saved immediately on this device.
 if(folderId&&!readFolderCollection().folders.some(f=>f.id===folderId&&f.ruleset===rulesetOf(deck)))throw new Error('Choose a folder from this game edition.');
 queue({id:newDeviceId(),type:'move',deckId:deck.id??deck.deviceId??'',folderId,ruleset:rulesetOf(deck)});
}
