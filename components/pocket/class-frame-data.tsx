import data from '@/lib/data/feint-class-data-2026-11-25.json' with { type: 'json' };
import {GUIDELINE_CATEGORIES,type GuidelineCategory} from '@/lib/guidelines';

type Ability = {name:string;stance?:string;fields:{label:string;frames:number;sourceFrames:number;cell:string}[]};

/** Bundled reference stays available offline and never replaces the owner's notes. */
export function ClassFrameData({category}:{category:GuidelineCategory}) {
  if(category==='general')return null;
  const entry=data.classes.categories[category];
  return <section className="class-frame-reference" aria-label={`${GUIDELINE_CATEGORIES[category]} class frame data`}>
    <h3>Class frame data · 30 FPS</h3>
    <p>From <a href={data.source.url} target="_blank" rel="noreferrer">Absolver moves frame data</a> · {data.classes.sheet}. Converted from 60 FPS by dividing by two and rounding up.</p>
    <p className="muted">{data.source.classCaveat}</p>
    <div className="class-ability-list">{(entry.abilities as Ability[]).map(ability=><section className="class-ability" key={`${ability.stance??''}:${ability.name}`}>
      <h4>{ability.name}{ability.stance&&<span>{ability.stance}</span>}</h4>
      <dl>{ability.fields.map(field=><div key={field.label} title={`Source: ${field.sourceFrames}F at 60 FPS · ${data.classes.sheet}!${field.cell}`}><dt>{field.label}</dt><dd>{field.frames}F</dd></div>)}</dl>
    </section>)}</div>
    {entry.notes.length>0&&<ul className="class-frame-notes">{entry.notes.map(note=><li key={note}>{note}</li>)}</ul>}
  </section>;
}
