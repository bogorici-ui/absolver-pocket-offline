'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useDesktopLayout } from '@/hooks/use-desktop-layout';

// A real multiple select opens the system's multiple-choice picker on phones.
// Wide screens use a compact checkbox menu without changing the phone picker.
export function MultiChoice({label,allLabel,values,onChange,options,summary,selectionHelp='Match any selected option',selectionJoin=' or '}:{
  label:string;allLabel:string;values:string[];onChange:(values:string[])=>void;
  options:[string,string][];summary?:ReactNode;selectionHelp?:string;selectionJoin?:string;
}){
  const desktop=useDesktopLayout();
  const text=values.length?options.filter(([value])=>values.includes(value)).map(([,name])=>name).join(selectionJoin):allLabel;
  if(desktop)return <div className="desktop-multi-choice">
    <span className="desktop-filter-label">{label.replace(/^Filter /,'')}</span>
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild><button type="button" className="desktop-multi-trigger" aria-label={`${label}: ${text}`} title={text}><span>{values.length&&summary?summary:text}</span><ChevronDown size={16}/></button></DropdownMenuTrigger>
      <DropdownMenuContent className="desktop-filter-menu" align="start" onKeyDown={e=>e.stopPropagation()}>
        <DropdownMenuLabel>{selectionHelp}</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={values.length===0} onSelect={e=>e.preventDefault()} onCheckedChange={()=>onChange([])}>{allLabel}</DropdownMenuCheckboxItem>
        <DropdownMenuSeparator/>
        {options.map(([value,name])=><DropdownMenuCheckboxItem key={value} checked={values.includes(value)} onSelect={e=>e.preventDefault()} onCheckedChange={checked=>onChange(checked?[...values,value]:values.filter(v=>v!==value))}>{name}</DropdownMenuCheckboxItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>;
  return <div className="multi-choice">
    <span className="multi-choice-summary" aria-hidden="true" title={text}>{values.length&&summary?summary:<span className="multi-choice-text">{text}</span>}</span>
    <NativeSelect multiple className="choice multi-select" aria-label={label} aria-description={`Choose one or more. ${selectionHelp}. Choose All to reset this filter.`} value={values.length?values:['all']} onKeyDown={e=>e.stopPropagation()} onChange={e=>{
      const next=Array.from(e.currentTarget.selectedOptions,option=>option.value);
      // All is exclusive. Picking an option from All starts a specific selection.
      onChange(next.includes('all')&&values.length?[]:next.filter(value=>value!=='all'));
    }}>
      <NativeSelectOption value="all">{allLabel}</NativeSelectOption>
      {options.map(([value,name])=><NativeSelectOption key={value} value={value}>{name}</NativeSelectOption>)}
    </NativeSelect>
  </div>;
}
