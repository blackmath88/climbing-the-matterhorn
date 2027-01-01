import { dict, nonnull } from './pdf.mjs';
import { annotations } from './annotations.mjs';
export function mediaClips(pdf,abstain) {
  const out=[], actions=new Map(), renditions=new Map(), clips=new Map(), names=new Set();
  function seen(cache,n,page) {
    if(!cache.has(n)) cache.set(n,new Set());
    const s=cache.get(n);
    if(s.has(page)) return true;
    s.add(page);
    return false;
  }
  function clip(raw,page,from,ancestors=new Set()) {
    const n=pdf.val(raw);
    if(!dict(n)) {abstain('Unresolved media clip dictionary');return;}
    if(ancestors.has(n)) {abstain('Cyclic media clip section');return;}
    if(seen(clips,n,page)) return;
    const s=pdf.get(n,'S');
    if(s==='/MCD') out.push({raw:pdf.id(raw)?raw:from,n,page});
    else if(s==='/MCS') clip(n['/D'],page,pdf.id(raw)?raw:from,new Set([...ancestors,n]));
    else abstain('Unknown media clip subtype');
  }
  const renditionNames=new Map();
  try {
    for (const [k,v] of pdf.tree(pdf.get(pdf.catalog,'Names')?.['/Renditions'],'Names'))
      renditionNames.set(k,v);
  } catch(e) {abstain(e.message);}
  function rendition(raw,page,from) {
    const n=pdf.val(raw);
    if(typeof n==='string' && /^[bu]:/.test(n)) {
      const r=renditionNames.get(n);
      if(nonnull(r)&&!names.has(n)) {
        names.add(n); rendition(r,page,from); names.delete(n);
      } else abstain('Unresolved or circular named rendition');
      return;
    }
    if(!dict(n)) {abstain('Unresolved rendition dictionary');return;}
    if(seen(renditions,n,page)) return;
    const host=pdf.id(raw)?raw:from, s=pdf.get(n,'S');
    if(s==='/MR') {
      if(nonnull(pdf.get(n,'C'))) clip(n['/C'],page,host);
    } else if(s==='/SR') {
      const rr=pdf.get(n,'R');
      if(!Array.isArray(rr)) {abstain('Invalid selector rendition array');return;}
      for (const r of rr) rendition(r,page,host);
    } else abstain('Unknown rendition subtype');
  }
  function action(raw,page,from) {
    const n=pdf.val(raw);
    if(!dict(n)||seen(actions,n,page)) return;
    const host=pdf.id(raw)?raw:from;
    if(pdf.get(n,'S')==='/Rendition'&&nonnull(pdf.get(n,'R'))) {
      const a=pdf.get(n,'AN');
      // If an action targets an annotation, use that target's applicability, not the trigger's page.
      if(!dict(a)||eligible.has(a)) rendition(n['/R'],eligible.get(a)??page,host);
    }
    for (const next of pdf.list(n['/Next'])) action(next,page,host);
  }
  function additional(n,page,from) {
    const aa=pdf.get(n,'AA');
    if(dict(aa)) for(const r of Object.values(aa)) action(r,page,from);
  }
  const eligible=new Map(), aa=[...annotations(pdf,abstain,s=>s==='/Screen'||s==='/Link'||s==='/Widget')];
  for (const a of aa) eligible.set(a.n,a.page);
  for (const a of aa) {action(a.n['/A'],a.page,a.raw); additional(a.n,a.page,a.raw);}
  action(pdf.catalog['/OpenAction'],null,pdf.rawCatalog);
  additional(pdf.catalog,null,pdf.rawCatalog);
  for (const p of pdf.pages()) additional(p.n,p.page,p.raw);
  const ent=new Set();
  function branches(r,fields) {
    const n=pdf.val(r);
    if(!dict(n)||ent.has(n)) return;
    ent.add(n);
    // Widget field dictionaries are also page annotations; avoid reintroducing excluded widgets.
    if(pdf.get(n,'Subtype')!=='/Widget'||eligible.has(n)) {
      action(n['/A'],eligible.get(n)??null,r); additional(n,eligible.get(n)??null,r);
    }
    if(fields) for(const k of pdf.list(n['/Kids'])) branches(k,true);
    else { branches(n['/First'],false); branches(n['/Next'],false); }
  }
  branches(pdf.get(pdf.catalog,'Outlines')?.['/First'],false);
  for (const f of pdf.list(pdf.get(pdf.catalog,'AcroForm')?.['/Fields'])) branches(f,true);
  for (const r of renditionNames.values()) rendition(r,null,pdf.rawCatalog);
  // A named entry that is also reachable from an annotation has a better page coordinate.
  return out.filter(x=>x.page!=null||!out.some(y=>y.n===x.n&&y.page!=null))
    .filter((x,i,a)=>a.findIndex(y=>y.n===x.n&&y.page===x.page)===i);
}
