'use client';

import { Swords } from 'lucide-react';
import {memo} from 'react';
import { LABELS, hitSide, endStance, formatAdv, formatFeint, feintDescription, type Move, type Stance, type Weapon } from '@/lib/deck';

export const StanceMark=memo(function StanceMark({stance,className='',label}:{stance:Stance;className?:string;label?:string}) {
  const x=stance.endsWith('RIGHT')?17:3;
  const y=stance.startsWith('FRONT')?3:17;
  return <svg className={`stance-mark ${className}`} viewBox="0 0 32 32" role="img" aria-label={label??LABELS[stance]} data-stance={stance}>
    <title>{label??LABELS[stance]}</title>
    <rect x="1" y="1" width="30" height="30" rx="5" fill="#101c28" stroke="#6e8399"/>
    <path d="M16 2v28M2 16h28" stroke="#61758b"/>
    <rect x={x} y={y} width="12" height="12" rx="2" fill="#edc68d"/>
  </svg>;
});

export const Art=memo(function Art({move,className='',showFeint=false}:{move:Move;className?:string;showFeint?:boolean}) {
  return <span className={`move-art ${className}${showFeint?' has-feint':''}`}>{move.art?<img src={move.art} alt="" loading="lazy"/>:<Swords aria-label="No source artwork"/>}{showFeint&&<span className="feint-badge" title={feintDescription(move)} aria-label={feintDescription(move)}><small>Feint</small><strong>{formatFeint(move)}</strong></span>}</span>;
});

export function MoveIcon({move,origin,weapon,className=''}:{move:Move;origin:Stance|null;weapon:Weapon;className?:string}) {
  const side=origin?hitSide(move,origin):'—',ending=origin?endStance(move,weapon,origin):undefined;
  return <span className={`combat-icon ${className}`}>
    <Art move={move} showFeint/>
    <span className={`hit-direction hit-${side.toLowerCase()}`} aria-label={`${side} hit`} title={`${side} hit`}>{side}</span>
    {ending&&<StanceMark className="icon-ending" stance={ending} label={`Ends in ${LABELS[ending].toLowerCase()}`}/>}
    <span className="icon-advantages"><span title="Advantage on hit" aria-label={`Hit advantage ${formatAdv(move.frames.advantage.hit)} frames`}><small>H</small>{formatAdv(move.frames.advantage.hit)}</span><span title="Advantage on block" aria-label={`Block advantage ${formatAdv(move.frames.advantage.guard)} frames`}><small>B</small>{formatAdv(move.frames.advantage.guard)}</span></span>
  </span>;
}
