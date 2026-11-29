export interface BuilderOptions {
  showSearchBar:boolean;
  overviewLayout:'auto'|'portrait'|'landscape'|'classic';
}
export const DEFAULT_BUILDER_OPTIONS:BuilderOptions={showSearchBar:false,overviewLayout:'auto'};
export function readBuilderOptions(value:unknown):BuilderOptions {
  const input=value&&typeof value==='object'?value as Record<string,unknown>:{};
  return {
    showSearchBar:input.showSearchBar===true,
    overviewLayout:input.overviewLayout==='landscape'||input.overviewLayout==='portrait'||input.overviewLayout==='classic'?input.overviewLayout:'auto',
  };
}
