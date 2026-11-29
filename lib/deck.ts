import {localPath} from './local-path';
import barehands from './data/barehands.json' with { type: 'json' };
import plusBarehands from './data/plus-barehands.json' with { type: 'json' };
import plusAdditions from './data/plus-additions.json' with { type: 'json' };
import plusVideo from './data/plus-video-2026-10-13.json' with { type: 'json' };
import plusSwordVideo from './data/plus-sword-video-2026-11-19.json' with { type: 'json' };
import spreadsheetFrames from './data/frame-data-2026-11-14.json' with { type: 'json' };
import gojiHand from './data/goji-hand-2024.json' with { type: 'json' };
import swords from './data/sword.json' with { type: 'json' };
import artwork from './data/art.json' with { type: 'json' };
import balistafreak from './data/balistafreak-2026-11-19.json' with { type: 'json' };
import feintClassData from './data/feint-class-data-2026-11-25.json' with { type: 'json' };
import Hashids from 'hashids';

export type Ruleset = 'standard' | 'plus';
export const FRAME_DATA_SOURCE=spreadsheetFrames.source.url;
export const FRAME_DATA_SNAPSHOT=localPath('/source/frame-data-2026-11-14.json');
export const GOJI_FRAME_SOURCE=gojiHand.url;
export const GOJI_FRAME_SNAPSHOT=localPath('/source/goji-hand-2024.json');
export const PLUS_SOURCE=GOJI_FRAME_SOURCE;
export const BALISTAFREAK_SOURCE=balistafreak.source.url;
export const FEINT_DATA_SOURCE=feintClassData.source.url;
export interface FeintTiming {fps:30;status:'known'|'unavailable'|'unlisted';point?:number;toImpact?:number;sheet?:string;row?:number;sourceName?:string}
const plusFeints=new Map(feintClassData.moves.map(row=>[row.id,row]));
function attachPlusFeint(move:Move):Move {
  const row=plusFeints.get(move.id);
  if(row&&row.name!==move.name)throw new Error(`Feint mapping changed for ${move.name}`);
  return {...move,feintTiming:row?row as FeintTiming:{fps:30,status:'unlisted'}};
}
/** Plus uses the requested 30 FPS workbook; Standard keeps its own measurements. */
export function moveFeintTiming(move:Move):FeintTiming {
  if(move.feintTiming)return move.feintTiming;
  const m=move.frameData?.measurements;
  return typeof m?.feintPoint==='number'
    ? {fps:30,status:'known',point:m.feintPoint/2,...(typeof m.feintToImpact==='number'?{toImpact:m.feintToImpact/2}:{})}
    : {fps:30,status:'unlisted'};
}
export function formatFeint(move:Move):string {
  const timing=moveFeintTiming(move);
  return timing.status==='unavailable'?'None':timing.point===undefined?'—':`${timing.point}F`;
}
export function feintDescription(move:Move):string {
  const timing=moveFeintTiming(move);
  return timing.status==='unavailable'?'This move cannot feint according to the source.':timing.point===undefined?'Feint timing is not listed for this move and edition.':`Feint point: ${timing.point} frames at 30 FPS${timing.sheet?` · ${timing.sheet}, row ${timing.row}`:''}.`;
}
export const rulesetOf=(deck:{ruleset?:Ruleset}):Ruleset=>deck.ruleset??'standard';
export type Weapon = 'barehands' | 'sword';
export const STANCES = ['FRONT_RIGHT', 'FRONT_LEFT', 'BACK_LEFT', 'BACK_RIGHT'] as const;
export type Stance = typeof STANCES[number];
export const LABELS: Record<Stance,string> = { FRONT_RIGHT:'Front right', FRONT_LEFT:'Front left', BACK_LEFT:'Back left', BACK_RIGHT:'Back right' };
export const SHORT: Record<Stance,string> = { FRONT_RIGHT:'FR', FRONT_LEFT:'FL', BACK_LEFT:'BL', BACK_RIGHT:'BR' };
export const MODIFIERS: Record<string,string> = { jump:'Jump', duck:'Duck', strafe:'Strafe', break:'Guard break', stop:'Stopping', charge:'Charge', double:'Double hit', parry:'Parry', low:'Low (source tag)' };
export interface RawMove {
  name: string; style: string; stance: Record<Weapon,Partial<Record<Stance,Stance>> | false>;
  hits?:string; side?:string; height?:string; lands?:string; type:string;
  damage?:number; staminaDamage?:number; staminaCost?:number; range?:number; ownerNotes?:string[]; mechanicsNotes?:string[]; propertiesConfirmed?:boolean;
  plus?:{row:number;notes:string[];inheritedAdvantages:string[]};
  frames:{startup:number;advantage:{hit:number;guard:number}}; modifiers:string[];
}
// Historical duration measurements stay in their original 60 FPS units.
export interface FrameData {
  id:number; name:string; sourceName:string; sheet:string; row:number;
  measurements:{fps:60;startup?:number;impact?:number;feintPoint?:number;feintToImpact?:number;impactToGoldlink?:number;goldlinkWindow?:number;healthRemovedAt?:number};
  officialStartup?:number; notes?:string[];
}
export type Move = RawMove & { id:number; art:string|null; duplicateName:boolean; plusCorrection?:string; plusSwordFallback?:boolean; videoStatsAt?:number; videoStatsDate?:string; standardStatsFromPlus?:boolean; frameData?:FrameData; frameDataIssue?:string; feintTiming?:FeintTiming; startupCorrection?:string; balistafreak?:{ruleset:Ruleset;sheet:string;row:number;sourceName:string} };
const balistafreakStandard=new Map(balistafreak.moves.map(row=>[row.standardId,row]));
const balistafreakPlus=new Map(balistafreak.moves.map(row=>[row.plusId,row]));
const preservedPlusIds=new Set<number>(balistafreak.preservedPlusIds);
function applyBalistafreak(move:Move,ruleset:Ruleset):Move {
  if(ruleset==='plus'&&preservedPlusIds.has(move.id))return move;
  const row=(ruleset==='plus'?balistafreakPlus:balistafreakStandard).get(move.id);
  if(!row)return move;
  if(move.name!==(ruleset==='plus'?row.plusName:row.standardName))throw new Error(`Balistafreak mapping changed at ${ruleset} ID ${move.id}`);
  const {frames,height,...stats}=row.stats;
  return {...move,...stats,
    frames:{startup:frames.startup,advantage:move.frames.advantage},
    ...(ruleset==='standard'?{height}:{}),
    balistafreak:{ruleset,sheet:row.sheet,row:row.row,sourceName:row.sourceName},
  };
}
const vanillaTests=new Map<number,FrameData>(spreadsheetFrames.standard.map(record=>[record.id,record as FrameData]));
const plusSwordTests=new Map(spreadsheetFrames.plus.filter(row=>row.sheet==='Absolver + Sword from Goji').map(row=>[row.id,row]));
const plusHandTests=new Map(gojiHand.moves.map(record=>[record.id,record]));
function attachHistoricalTimings(move:Move,ruleset:Ruleset):Move {
  if(ruleset==='standard'){
    const record=vanillaTests.get(move.id);
    if(record){
      if(record.name!==move.name||typeof record.officialStartup!=='number')throw new Error(`Invalid vanilla startup row for ${move.name}`);
      return {...move,frameData:record};
    }
    const issue=!move.stance.barehands?'The workbook has no Vanilla sword timing dataset.':
      move.name==='Calbot'?'j0ker marked all Vanilla Calbot measurements as missing.':'j0ker has no row for this Vanilla move.';
    return {...move,frameDataIssue:issue};
  }
  if(move.stance.barehands){
    const record=plusHandTests.get(move.id);
    if(!record)return {...move,frameDataIssue:'Goji has no historical Hand measurement for this move.'};
    if(record.name!==move.name)throw new Error(`Invalid Plus Hand row for ${move.name}`);
    if(record.excluded){
      return {...move,frameDataIssue:`Goji lists this move among the 10F attacks excluded from Plus (Hand!A27 and row ${record.row}).`};
    }
    return {...move,frameData:record as FrameData};
  }
  const sword=plusSwordTests.get(move.id);
  if(sword){
    if(sword.name!==move.name||sword.startup!==sword.measurements.startup/2)throw new Error(`Invalid Plus sword timing row for ${move.name}`);
    return {...move,frameData:sword as FrameData};
  }
  return {...move,frameDataIssue:'The sword sheet cannot distinguish the existing records with this name.'};
}
// User-supplied Plus corrections. Keep the original Standard data and source
// snapshots intact; IDs and existing deck links must stay stable.
type PlusStatCorrection=Partial<Pick<RawMove,'damage'|'range'|'height'|'type'>>&{startup?:number;advantage?:{hit:number;guard:number};suppliedOn?:string};
const PLUS_STAT_CORRECTIONS:Record<string,PlusStatCorrection>={
  'Hook':{startup:13},
  'Reaching Mawashi':{advantage:{hit:9,guard:4}},
  'Side Kick':{advantage:{hit:10,guard:4},damage:146},
  'Underknee kick':{advantage:{hit:7,guard:4}},
  'Liver Knee':{advantage:{hit:7,guard:6},damage:125},
  'Jumped Light Kick':{startup:12,advantage:{hit:7,guard:3},damage:76},
  'Wrist Jab':{startup:12},
  'Ankle Stamp':{startup:12},
  'Heel to Knee':{startup:12},
  'Spin Elbow':{startup:13},
  'Straight Punch':{advantage:{hit:7,guard:4}},
  'Meia Lua':{advantage:{hit:7,guard:6}},
  'Jumped Spin kick':{advantage:{hit:13,guard:6}},
  // September 29 owner screenshot: pairs are hit/block advantage.
  'Front Sweep':{advantage:{hit:7,guard:6},damage:108},
  'Uraken':{damage:83},
  'One Inch Punch':{damage:172},
  'Leg Breaker':{startup:18,advantage:{hit:10,guard:4},damage:152,range:3.1,height:'low',type:'horizontal',suppliedOn:'October 12, 2026'},
  'Wobble Low Kick':{advantage:{hit:7,guard:3},damage:83},
  'Back Ura':{startup:12,advantage:{hit:7,guard:3},damage:90},
  'Double Palm':{damage:102},
  'Soto-uke':{startup:12,advantage:{hit:7,guard:3},damage:90},
  'Uramawashi':{damage:100},
  'Fast Punch':{startup:14,advantage:{hit:7,guard:4},damage:104},
  // October 12 owner screenshot: update only the explicitly supplied stats.
  'Body Blow':{startup:17,advantage:{hit:10,guard:4},damage:145,range:2.1,height:'mid',type:'thrust',suppliedOn:'October 12, 2026'},
  'Switch Kick':{damage:94,range:2.5,height:'low',type:'thrust',suppliedOn:'October 12, 2026'},
  'Drunk Stomp':{startup:14,advantage:{hit:6,guard:6},damage:84,range:2.6,height:'mid',type:'thrust',suppliedOn:'October 12, 2026'},
  'Cross Punch':{startup:14,advantage:{hit:6,guard:6},damage:83,range:2.3,height:'mid',type:'thrust',suppliedOn:'October 12, 2026'},
};
const records = [...barehands,...swords] as RawMove[];
const nameCounts=new Map<string,number>();
for(const {name} of records)nameCounts.set(name,(nameCounts.get(name)??0)+1);
const standardMoves: Move[] = records.map((move,id)=>({...move,id,art:(artwork as Record<string,string>)[move.name]?localPath((artwork as Record<string,string>)[move.name]):null,duplicateName:nameCounts.get(move.name)!>1}));
// Reverse Elbow Strike shipped at ID 121, followed by swords at 122–197.
// New Plus additions must append after those swords, never renumber them.
const LEGACY_PLUS_ADDITION_COUNT=1;
const plusRecords=[...plusBarehands,...plusAdditions.slice(0,LEGACY_PLUS_ADDITION_COUNT),...swords,...plusAdditions.slice(LEGACY_PLUS_ADDITION_COUNT)] as RawMove[];
const videoStatsById=new Map(plusVideo.moves.map(move=>[move.id,move]));
const sharedPlusStats:Move[]=plusRecords.map((move,id)=>{
  const swordIndex=id-plusBarehands.length-LEGACY_PLUS_ADDITION_COUNT;
  if(swordIndex>=0&&swordIndex<swords.length){
    const original=standardMoves[barehands.length+swordIndex];
    return {...move,id,art:original.art,duplicateName:original.duplicateName,plusSwordFallback:true};
  }
  const correction=PLUS_STAT_CORRECTIONS[move.name];
  return {...move,id,stance:{...move.stance,sword:id<plusBarehands.length?standardMoves[id].stance.sword:move.stance.sword},art:id<plusBarehands.length?standardMoves[id].art:(artwork as Record<string,string>)[move.name]?localPath((artwork as Record<string,string>)[move.name]):null,duplicateName:false,
    ...(correction?{
      frames:{...move.frames,
        ...(correction.startup!==undefined?{startup:correction.startup}:{}),
        ...(correction.advantage?{advantage:correction.advantage}:{}),
      },
      ...(correction.damage!==undefined?{damage:correction.damage}:{}),
      ...(correction.range!==undefined?{range:correction.range}:{}),
      ...(correction.height!==undefined?{height:correction.height}:{}),
      ...(correction.type!==undefined?{type:correction.type}:{}),
      plus:move.plus&&{...move.plus,inheritedAdvantages:correction.advantage?[]:move.plus.inheritedAdvantages},
      plusCorrection:`Plus stats supplied by the app owner on ${correction.suppliedOn??'September 29, 2026'}: ${[
        correction.startup!==undefined?`startup ${correction.startup}F`:null,
        correction.advantage?`hit +${correction.advantage.hit}F, block +${correction.advantage.guard}F`:null,
        correction.damage!==undefined?`damage ${correction.damage}`:null,
        correction.range!==undefined?`range ${correction.range} m`:null,
        correction.height?`height ${correction.height}`:null,
        correction.type?`type ${correction.type}`:null,
      ].filter(Boolean).join(', ')}. This overrides the spreadsheet snapshot.`,
    }:{}),
  };
}).map(move=>{
  // The recorded Plus panel supplies nominal startup and signed advantages.
  // Goji's historical point-blank measurements are attached independently.
  const video=videoStatsById.get(move.id);
  if(!video)return attachHistoricalTimings(move,'plus');
  if(video.name!==move.name||!move.stance.barehands)throw new Error(`Plus video move mapping changed at ID ${move.id}`);
  return attachHistoricalTimings({...move,frames:{startup:video.frames.startup,advantage:{...video.frames.advantage}},
    damage:video.damage,range:video.range,staminaCost:video.staminaCost,staminaDamage:video.staminaDamage,
    type:video.type,height:video.height,videoStatsAt:video.timestampSeconds,
    plus:move.plus?{...move.plus,inheritedAdvantages:[]}:undefined},'plus');
});
// Keep the November sword panels edition-specific. Vanilla's earlier requested
// physical-stat copies continue to use the catalogue before this sword update.
const swordVideoById=new Map(plusSwordVideo.moves.map(move=>[move.id,move]));
export const PLUS_MOVES:Move[]=sharedPlusStats.map(move=>{
  const video=swordVideoById.get(move.id);
  if(!video)return move;
  if(video.catalogueName!==move.name||move.stance.barehands||!move.stance.sword)throw new Error(`Plus sword video mapping changed at ID ${move.id}`);
  return {...move,name:video.name,duplicateName:false,
    art:video.art===undefined?move.art:video.art?localPath(video.art):null,
    frames:{startup:video.frames.startup,advantage:{...video.frames.advantage}},
    damage:video.damage,range:video.range,staminaCost:video.staminaCost,staminaDamage:video.staminaDamage,
    type:video.type,height:video.height,videoStatsAt:video.timestampSeconds,videoStatsDate:'November 19, 2026',
    plusSwordFallback:false,
    ...(video.historicalTimings?{frameData:video.historicalTimings as FrameData,frameDataIssue:undefined}:{}),
    ...(video.catalogueName!==video.name?{ownerNotes:[...(move.ownerNotes??[]),`The November 19 sword video identifies this ${LABELS[Object.keys(move.stance.sword)[0] as Stance]} record as ${video.name}. Its earlier catalogue name was ${video.catalogueName}; its saved-deck ID and stance transitions are preserved.`]}:{}),
  };
}).map(move=>{
  const current=attachPlusFeint(applyBalistafreak(move,'plus'));
  // Latest owner correction wins over historical startup imports only.
  return current.name==='Hook'?{...current,frames:{...current.frames,startup:13},
    startupCorrection:'Plus Hook startup is 13F at 30 FPS, corrected by the app owner on November 25, 2026.'}:current;
});
// The owner requested the available Plus damage, guard damage, cost and range
// for Vanilla as well. Match stable records, including the Plus sword offset;
// never merge similar names or carry over frames, properties or transitions.
export const MOVES:Move[]=standardMoves.map(move=>{
  const plus=sharedPlusStats[move.id+(move.id>=barehands.length?LEGACY_PLUS_ADDITION_COUNT:0)];
  if(!plus||plus.name!==move.name)throw new Error(`Standard/Plus stat mapping changed at ID ${move.id}`);
  const {damage,staminaDamage,staminaCost,range}=plus;
  if(damage===undefined&&staminaDamage===undefined&&staminaCost===undefined&&range===undefined)return attachHistoricalTimings(move,'standard');
  return attachHistoricalTimings({...move,
    ...(damage!==undefined?{damage}:{}),
    ...(staminaDamage!==undefined?{staminaDamage}:{}),
    ...(staminaCost!==undefined?{staminaCost}:{}),
    ...(range!==undefined?{range}:{}),
    standardStatsFromPlus:true},'standard');
}).map(move=>applyBalistafreak(move,'standard'));
export const movesFor=(ruleset:Ruleset='standard')=>ruleset==='plus'?PLUS_MOVES:MOVES;
// Sword editing uses the available source data without enforcing an unverified
// Plus frame minimum. The existing bare-hand restriction remains unchanged.
export const isMoveAvailable=(move:Move,ruleset:Ruleset='standard',weapon?:Weapon)=>ruleset!=='plus'||weapon==='sword'||!move.stance.barehands||move.frames.startup>=12;
// Keep IDs stable for saved decks and shared links; filter only the selectable list.
export const availableMovesFor=(ruleset:Ruleset='standard',weapon?:Weapon)=>movesFor(ruleset).filter(move=>(!weapon||!!move.stance[weapon])&&isMoveAvailable(move,ruleset,weapon));
export const MAX_DECK_NOTES=4000;
export interface Deck { ruleset?:Ruleset; id?:string; name:string; notes?:string; weapon:Weapon; slots:(number|null)[]; revision?:number; createdAt?:string; updatedAt?:string; deviceId?:string; pendingSync?:boolean; localVersion?:number; syncRevision?:string; deleted?:boolean }
export function normalizeCreatedAt(value:unknown):string|undefined {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value))return undefined;
  const time=Date.parse(value);return Number.isFinite(time)?new Date(time).toISOString():undefined;
}
export const blankDeck = (weapon:Weapon='barehands',ruleset:Ruleset='standard'):Deck => ({name:'Untitled deck',weapon,ruleset,slots:Array(16).fill(null)});
export const moveHeight = (m:Move) => m.height??m.lands??'Unknown';
export const formatAdv = (n:number) => n>0?`+${n}`:String(n);
export const placedCount = (d:Deck) => d.slots.filter(x=>x!==null).length;
// Average equipped slots equally, including alternates. Missing damage is
// unknown, not zero; report coverage so partial data cannot look complete.
export function deckDamageSummary(deck:Deck):{average:number|null;known:number;equipped:number} {
  const moves=movesFor(rulesetOf(deck));
  let total=0,known=0,equipped=0;
  for(const id of deck.slots){
    if(id===null)continue;
    equipped++;
    const damage=moves[id]?.damage;
    if(typeof damage!=='number'||!Number.isFinite(damage)||damage<0)continue;
    total+=damage;known++;
  }
  return {average:known?total/known:null,known,equipped};
}
export function endStance(move:Move, weapon:Weapon, start:Stance):Stance|undefined {
  const map=move.stance[weapon];return map?map[start]:undefined;
}
// Input is already filtered and sorted. Preserve its order inside each quadrant.
export function groupMovesByEnding(moves:readonly Move[],weapon:Weapon,origin:Stance){
  const groups:Record<Stance,Move[]>={FRONT_RIGHT:[],FRONT_LEFT:[],BACK_LEFT:[],BACK_RIGHT:[]};
  for(const move of moves){
    const ending=endStance(move,weapon,origin);
    if(ending)groups[ending].push(move);
  }
  return groups;
}
export function slotOrigin(deck:Deck, slot:number):Stance|null {
  const MOVES=movesFor(rulesetOf(deck));
  if(!Number.isInteger(slot)||slot<0||slot>15)return null;
  const row=Math.floor(slot/4),col=slot%4;
  let stance:Stance=STANCES[row];
  if(col===3)return stance;
  for(let c=0;c<col;c++){
    const id=deck.slots[row*4+c];if(id===null)return null;
    const next=MOVES[id]&&endStance(MOVES[id],deck.weapon,stance);if(!next)return null;stance=next;
  }
  return stance;
}
export interface DeckAttack {
  slot:number; origin:Stance; move:Move|null;
}
// A sequence ends at its last equipped attack, even when slots 2 or 3 are
// empty. Keep an empty extension slot separate from the actual next attack.
export function slotConnections(deck:Deck,slot:number):{
  previous:DeckAttack|null; current:DeckAttack|null; ending:Stance|null;
  nextSequence:DeckAttack|null; nextAlternate:DeckAttack|null; sequenceExtension:DeckAttack|null;
} {
  const MOVES=movesFor(rulesetOf(deck));
  const origin=slotOrigin(deck,slot);
  const none={previous:null,current:null,ending:null,nextSequence:null,nextAlternate:null,sequenceExtension:null};
  if(!origin)return none;
  const attack=(index:number,start:Stance):DeckAttack=>({slot:index,origin:start,move:MOVES[deck.slots[index]??-1]??null});
  const column=slot%4;
  const previousOrigin=column===1||column===2?slotOrigin(deck,slot-1):null;
  const previous=previousOrigin?attack(slot-1,previousOrigin):null;
  const current=attack(slot,origin);
  const ending=current.move?endStance(current.move,deck.weapon,origin)??null:null;
  if(!ending)return {...none,previous,current};
  const endingRow=STANCES.indexOf(ending)*4;
  const continuation=column<2?attack(slot+1,ending):null;
  const nextSequence=continuation?.move?continuation:attack(endingRow,ending);
  const sequenceExtension=continuation&&!continuation.move?continuation:null;
  const nextAlternate=attack(endingRow+3,ending);
  return {previous,current,ending,nextSequence,nextAlternate,sequenceExtension};
}
// Invert the same routes used by the next-attack cards. An opener can follow
// a sequence ending or alternate; an alternate can follow any attack ending
// in its quadrant, including an attack partway through another sequence.
export function incomingAttacks(deck:Deck,slot:number):DeckAttack[] {
  if(!slotOrigin(deck,slot))return [];
  const incoming:DeckAttack[]=[];
  for(let from=0;from<16;from++){
    const {current,nextSequence,nextAlternate,sequenceExtension}=slotConnections(deck,from);
    // An empty extension slot still needs its predecessor for choosing a move
    // and calculating safety, although it is not yet a playable continuation.
    if(current?.move&&(nextSequence?.slot===slot||nextAlternate?.slot===slot||sequenceExtension?.slot===slot))incoming.push(current);
  }
  return incoming;
}
// Optional editing navigation follows the equipped move's actual ending,
// even if there is already a continuation in its original sequence.
export function endingQuadrantSlot(deck:Deck,slot:number):number|null {
  const ending=slotConnections(deck,slot).ending;
  return ending===null?null:STANCES.indexOf(ending)*4;
}
// Only playable sequence/alternate destinations are highlighted. An empty
// sequence extension is an editing affordance, not a third playable route.
export function nextAttackSlots(deck:Deck,slot:number):number[] {
  const {nextSequence,nextAlternate}=slotConnections(deck,slot);
  return [...new Set([nextSequence,nextAlternate].flatMap(attack=>attack?[attack.slot]:[]))];
}
export function hitSide(move:Move, origin:Stance):string {
  const side=origin.split('_')[1]; const hits=(move.hits??move.side??'').toLowerCase();
  if(hits==='both')return 'Both';
  if(hits==='same')return side==='LEFT'?'Left':'Right';
  if(hits==='diff'||hits==='different')return side==='LEFT'?'Right':'Left';
  return 'Unknown';
}
// A direction is meaningful only for a supported starting quadrant.
export function matchingHitOrigin(move:Move,weapon:Weapon|'all',start:Stance|'all',direction:string,endings:readonly string[]=[]):Stance|undefined {
  return STANCES.find(origin=>(start==='all'||origin===start)&&
    (['barehands','sword'] as Weapon[]).some(w=>{const end=endStance(move,w,origin);return (weapon==='all'||weapon===w)&&!!end&&(!endings.length||endings.includes(end));})&&
    (direction==='all'||hitSide(move,origin)===direction||((direction==='Left'||direction==='Right')&&hitSide(move,origin)==='Both')));
}
export const STARTUP_FRAMES=[...new Set(MOVES.map(move=>move.frames.startup))].sort((a,b)=>a-b);
export type SafetyFilter = 'all' | 'block' | 'hit' | 'frame-trap-hit' | 'frame-trap-block' | 'confirm';
export const safetyBase=(ruleset:Ruleset='standard')=>ruleset==='plus'?12:10;
export function safetyFrameLimit(previous:Move|null,safety:SafetyFilter,ruleset:Ruleset='standard'):number|null {
  if(!previous||safety==='all')return null;
  const {hit,guard}=previous.frames.advantage;
  if(safety==='confirm')return Math.max(hit,guard);
  if(safety==='frame-trap-hit')return hit+2;
  if(safety==='frame-trap-block')return guard+2;
  return safetyBase(ruleset)+(safety==='block'?guard:hit);
}
export function matchesMoveSafety(move:Move,previous:Move|null,safety:SafetyFilter,ruleset:Ruleset='standard'):boolean {
  const frames=safetyFrameLimit(previous,safety,ruleset);
  // Without an incoming move, retain the chosen filter but suspend it until
  // the next slot has a predecessor. Every condition is an inclusive upper limit.
  if(frames===null)return true;
  return move.frames.startup<=frames;
}
export function matchesMoveCategories(move:Move,heights:readonly string[],types:readonly string[]):boolean {
  return (!heights.length||heights.includes(moveHeight(move)))&&(!types.length||types.includes(move.type));
}
export function placementIssue(deck:Deck,slot:number,moveId:number,options:{allowUnavailable?:boolean}={}):string|null {
  const MOVES=movesFor(rulesetOf(deck));
  const move=MOVES[moveId];if(!move)return 'Unknown move.';
  if(!options.allowUnavailable&&!isMoveAvailable(move,rulesetOf(deck),deck.weapon))return 'This move is unavailable in Plus because its startup is below 12F.';
  const start=slotOrigin(deck,slot);if(!start)return 'Choose the earlier attacks first.';
  const end=endStance(move,deck.weapon,start);
  if(!end)return `This move cannot start in ${LABELS[start].toLowerCase()} with this weapon.`;
  if(slot%4===3&&end===start)return 'An alternate attack must change stance.';
  if(deck.slots.some((id,i)=>i!==slot&&id!==null&&MOVES[id]?.name===move.name))return 'This move is already in the deck.';
  return null;
}
export function placeMove(deck:Deck,slot:number,moveId:number):{deck:Deck;removed:number} {
  const issue=placementIssue(deck,slot,moveId);if(issue)throw new Error(issue);
  const slots=[...deck.slots];slots[slot]=moveId;
  // A draft may temporarily contain a broken chain. Keep every other slot so
  // the player can repair it, or undo, without rebuilding the whole sequence.
  return {deck:{...deck,slots},removed:0};
}
export function removeMove(deck:Deck,slot:number):Deck {
  const slots=[...deck.slots];
  slots[slot]=null;
  return {...deck,slots};
}
export function usedMoveSlot(deck:Deck,slot:number,moveId:number):number|null {
  const moves=movesFor(rulesetOf(deck)),name=moves[moveId]?.name;
  if(!name)return null;
  const index=deck.slots.findIndex((id,i)=>i!==slot&&id!==null&&moves[id]?.name===name);
  return index<0?null:index;
}
// Preview a relocation without changing the draft. Removing an earlier attack
// can invalidate the destination, so check compatibility after that removal.
export function moveSelectionIssue(deck:Deck,slot:number,moveId:number):string|null {
  const fromSlot=usedMoveSlot(deck,slot,moveId);
  const candidate=fromSlot===null?deck:removeMove(deck,fromSlot);
  if(fromSlot!==null&&!slotOrigin(candidate,slot))return 'This slot needs the earlier move. Choose another slot first.';
  return placementIssue(candidate,slot,moveId);
}
export function planMovePlacement(deck:Deck,slot:number,moveId:number):{deck:Deck;fromSlot:number|null;clearedSlots:number[]} {
  const issue=moveSelectionIssue(deck,slot,moveId);if(issue)throw new Error(issue);
  const fromSlot=usedMoveSlot(deck,slot,moveId);
  const next=placeMove(fromSlot===null?deck:removeMove(deck,fromSlot),slot,moveId).deck;
  const clearedSlots=deck.slots.flatMap((id,i)=>id!==null&&i!==fromSlot&&next.slots[i]===null?[i]:[]);
  return {deck:next,fromSlot,clearedSlots};
}
export interface DeckSlotIssue {slot:number;message:string}
export function deckSlotIssue(deck:Deck,slot:number):string|null {
  const id=deck.slots[slot];
  return id===null?null:placementIssue(deck,slot,id,{allowUnavailable:true});
}
export function deckCompatibilityIssues(deck:Deck):DeckSlotIssue[] {
  return deck.slots.flatMap((_,slot)=>{
    const message=deckSlotIssue(deck,slot);
    return message?[{slot,message}]:[];
  });
}
export const quadrantNames=['Top right','Top left','Bottom left','Bottom right'];
export const slotLabel=(slot:number)=>`${quadrantNames[Math.floor(slot/4)]} · ${slot%4===3?'Alternate':`Attack ${slot%4+1}`}`;

/** Check the exchanged moves and their downstream slots in the resulting deck. */
export function moveSwapTargets(deck:Deck,issues:readonly DeckSlotIssue[]):number[][] {
  const targets:number[][]=deck.slots.map(()=>[]);
  const occupied=deck.slots.flatMap((id,slot)=>id===null?[]:[slot]);
  if(occupied.length<2)return targets;
  const candidate={...deck,slots:[...deck.slots]};
  const existingIssues=new Set(issues.map(issue=>issue.slot));

  function fits(slot:number){
    if(placementIssue(candidate,slot,candidate.slots[slot]!))return false;
    const lastAttack=slot-slot%4+2;
    for(let next=slot+1;next<=lastAttack;next++){
      if(!existingIssues.has(next)&&deckSlotIssue(candidate,next))return false;
    }
    return true;
  }
  for(let i=0;i<occupied.length;i++){
    const first=occupied[i];
    for(let j=i+1;j<occupied.length;j++){
      const second=occupied[j];
      candidate.slots[first]=deck.slots[second];
      candidate.slots[second]=deck.slots[first];
      if(fits(first)&&fits(second)){
        targets[first].push(second);
        targets[second].push(first);
      }
      candidate.slots[first]=deck.slots[first];
      candidate.slots[second]=deck.slots[second];
    }
  }
  return targets;
}
// Recovery accepts structurally sound, unfinished drafts. Saved decks, imports
// and shared links must still pass the stricter validateDeck.
export function validateDraft(value:unknown):Deck {
  if(!value||typeof value!=='object')throw new Error('Invalid deck.');
  const d=value as Deck;
  if(d.ruleset!==undefined&&!['standard','plus'].includes(d.ruleset))throw new Error('Invalid game edition.');
  const MOVES=movesFor(rulesetOf(d));
  if(typeof d.name!=='string'||!d.name.trim()||d.name.length>80)throw new Error('Use a deck name between 1 and 80 characters.');
  if(d.notes!==undefined&&(typeof d.notes!=='string'||d.notes.length>MAX_DECK_NOTES))throw new Error(`Deck notes must be text with no more than ${MAX_DECK_NOTES} characters.`);
  if(!['barehands','sword'].includes(d.weapon))throw new Error('Invalid weapon.');
  if(!Array.isArray(d.slots)||d.slots.length!==16)throw new Error('A deck must contain 16 attack slots.');
  const copy:Deck={name:d.name.trim(),...(d.notes!==undefined?{notes:d.notes}:{}),weapon:d.weapon,ruleset:rulesetOf(d),slots:[...d.slots]};
  for(let slot=0;slot<16;slot++){
    const id=copy.slots[slot];if(id===null)continue;
    if(!Number.isInteger(id)||id<0||id>=MOVES.length)throw new Error('Unrecognized move in this deck.');
  }
  return copy;
}
export function validateDeck(value:unknown):Deck {
  const copy=validateDraft(value);
  const issue=deckCompatibilityIssues(copy)[0];
  if(issue)throw new Error(`${LABELS[STANCES[Math.floor(issue.slot/4)]]}, ${issue.slot%4===3?'alternate':`attack ${issue.slot%4+1}`}: ${issue.message}`);
  return copy;
}
const codec=new Hashids('SALT_SORCERER',4,'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890');
export function encodeDeck(deck:Deck):string {
  validateDeck(deck);return codec.encode([...deck.slots.map(id=>id===null?404:id),rulesetOf(deck)==='plus'?(deck.weapon==='sword'?4000:3000):deck.weapon==='sword'?2000:1000]);
}
export function deckShareUrl(deck:Deck,origin:string):string {
  const clean=validateDeck(deck),url=new URL(localPath(''),origin);
  url.searchParams.set('edition',rulesetOf(clean));
  url.searchParams.set('deck',encodeDeck(clean));url.searchParams.set('name',clean.name);
  // The fragment carries the creator's notes without a long server request URL.
  if(clean.notes)url.hash=new URLSearchParams({notes:clean.notes}).toString();
  return url.href;
}
export function decodeDeck(text:string,fallbackRuleset:Ruleset='standard'):Deck {
  let value=text.trim(),name='Imported deck',notes:string|undefined;
  if(value.length>50000)throw new Error('This deck link is too long.');
  if(value.startsWith('{')){const data=JSON.parse(value);return validateDeck({...data,ruleset:data.ruleset??fallbackRuleset});}
  if(/^https?:\/\//.test(value)){
    const url=new URL(value);value=url.searchParams.get('deck')??'';name=url.searchParams.get('name')?.slice(0,80)||name;
    notes=new URLSearchParams(url.hash.slice(1)).get('notes')??undefined;
    if(url.searchParams.get('edition')==='plus'||url.pathname.replace(/\/$/,'').endsWith('/plus'))fallbackRuleset='plus';
  }
  const ids=codec.decode(value);
  const marker=Number(ids[16]);
  if(ids.length!==17||![1000,2000,3000,4000].includes(marker))throw new Error('Paste an Absolver Pocket or absolver.dev deck link.');
  const ruleset=marker>=3000?'plus':fallbackRuleset;
  return validateDeck({name,notes,ruleset,weapon:marker===2000||marker===4000?'sword':'barehands',slots:ids.slice(0,16).map(n=>{
    const id=Number(n);if(id===404)return null;
    // Only the original Plus addition precedes swords in the stable ID list.
    return marker===2000&&ruleset==='plus'&&id>=barehands.length?id+LEGACY_PLUS_ADDITION_COUNT:id;
  })});
}
export function sourceNotes(move:Move):string[] {
  const notes:string[]=[];
  const fromVideo=move.videoStatsAt!==undefined;
  if(move.startupCorrection)notes.push(move.startupCorrection);
  if(move.balistafreak){
    const source=move.balistafreak;
    notes.push(`balistafreak’s Ab-Science Sheets, “${source.sheet}”, row ${source.row} (1.24 Downfall; read November 19, 2026): ${move.startupCorrection?'historical startup (superseded by the owner correction)':`startup ${move.frames.startup}F at 30 FPS`}, range, stamina cost, impact on guard, hit direction, explicit attack type and known special properties. ${source.ruleset==='plus'?'Plus hit/block advantages and high/mid/low targets are preserved.':'Vanilla high/mid/low targets follow this sheet; hit/block advantages retain the original vanilla catalogue.'} Damage is not supplied by this sheet and retains its earlier source.`);
    if(source.sourceName!==move.name)notes.push(`This source identifies the move as “${source.sourceName}”; its existing display name and saved-deck ID are preserved.`);
  }
  if(move.feintTiming){
    const timing=move.feintTiming;
    notes.push(timing.sheet?`Feint point and feint-to-impact use Absolver moves frame data.xlsx, “${timing.sheet}”, row ${timing.row}, read November 25, 2026. These columns are already in 30 FPS units. ${timing.status==='unavailable'?'The source marks this move as unable to feint.':'Other move stats and historical measurements keep their existing sources.'}`:'The requested workbook has no feint timing for this Plus move; no value is inferred.');
  }
  if(fromVideo){
    const seconds=move.videoStatsAt!;
    const clock=`${Math.floor(seconds/60)}:${(seconds%60).toFixed(1).padStart(4,'0')}`;
    notes.push(move.balistafreak?`The ${move.videoStatsDate??'October 13, 2026'} in-game panel at ${clock} remains the source for Plus hit/block advantage, damage and high/mid/low target. Other supported stats now use balistafreak’s sheet.`:`Plus startup ${move.frames.startup}F at 30 FPS. The ${move.videoStatsDate??'October 13, 2026'} in-game panel at ${clock} shows startup, hit/block advantage, damage, range, stamina cost, impact on guard, height and attack type.`);
  }
  if(move.frameData){
    const source=move.frameData;
    if(source.sheet==='Hand'){
      notes.push(`Goji’s standalone Hand sheet, row ${source.row} (April 2024), records point-blank block or hit reaction. The timings below use 30 FPS units. Feint timings may predate later patches. The test build is unspecified.`);
    }else if(source.officialStartup!==undefined){
      notes.push(`The historical measurement in j0ker’s D${source.row} was recorded at 60 FPS in meditation at point-blank range and is displayed separately in 30 FPS units.`);
    }else{
      notes.push(`The historical sword feint and impact measurements come from “${source.sheet}”, row ${source.row}, and display in 30 FPS units.`);
    }
    if(source.sourceName!==move.name)notes.push(`The spreadsheet spells this move “${source.sourceName}”. Its existing name and deck ID are preserved.`);
    if(source.notes)notes.push(...source.notes);
  }else if(move.frameDataIssue){
    notes.push(`${move.frameDataIssue} Pocket retains its edition-specific value in 30 FPS units.`);
  }
  if(move.mechanicsNotes)notes.push(...move.mechanicsNotes);
  if(move.standardStatsFromPlus)notes.push(move.balistafreak?'Available damage retains the earlier Plus dataset copy requested by the app owner. The current balistafreak import supplies the other supported stats.':'Available damage, guard damage, stamina cost and range values are copied from the Plus dataset at the app owner’s request. Hit/block advantage, attack properties and stance transitions retain their Standard sources.');
  if(fromVideo){
    notes.push(move.balistafreak?'Damage is the value shown for the recorded character. Existing quadrant transitions and styles are preserved.':'Damage is the value shown for the recorded character. The catalogue and owner corrections supply quadrant transitions, hit directions, styles and attack properties.');
  }
  const earlier=(text:string)=>move.balistafreak||fromVideo||move.frameData?`Earlier source · ${text.replace('This overrides the spreadsheet snapshot.','')}`.trim():text;
  if(move.plusSwordFallback)notes.push('Startup and hit/block advantage come from the original sword catalogue.');
  if(move.plus&&!isMoveAvailable(move,'plus'))notes.push('Unavailable in Plus bare-hand selection: startup is below the 12F minimum. Older decks retain this record for replacement or removal.');
  if(move.plusCorrection)notes.push(earlier(move.plusCorrection));
  if(move.ownerNotes)notes.push(...move.ownerNotes.map(earlier));
  if(move.plus){
    notes.push(`Earlier Absolver Plus change-list spreadsheet, Barehands row ${move.plus.row}. Snapshot: September 27, 2026.`);
    if(move.plus.inheritedAdvantages.length)notes.push(`The sheet lists no replacement for ${move.plus.inheritedAdvantages.map(x=>x==='guard'?'block advantage':'hit advantage').join(' and ')} (blank or N/A); values from the original standard snapshot are retained.`);
    notes.push(...move.plus.notes.map(earlier));
  }
  if(move.duplicateName)notes.push('The source lists another entry with this name and different data. Both records are preserved.');
  if(!move.height&&move.lands)notes.push('Hit height is taken from the source’s “lands” field.');
  if(!move.hits&&move.side)notes.push('Hit side is taken from the source’s “side” field.');
  if(!move.art)notes.push('No matching move artwork was included in the original repository.');
  return notes;
}
