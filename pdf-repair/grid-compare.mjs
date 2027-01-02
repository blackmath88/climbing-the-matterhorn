// Test-only differential comparisons. Reading order is never sorted.
import {isDeepStrictEqual as equal} from 'node:util';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {picture,overlap} from './page-repairs.mjs';

const structural=new Set(['/K','/P','/Pg','/S','/Type','/A']);
function value(d,x,seen=new Set()){
  if(typeof x==='string'&&/^\d+ \d+ R$/.test(x)){
    if(seen.has(x)||seen.size>=40)return ['Nicht aufgelöster Verweis'];
    return value(d,d.c.get(x),new Set([...seen,x]));
  }
  if(Array.isArray(x))return x.map(v=>value(d,v,seen));
  if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,value(d,x[k],seen)]));
  return typeof x==='string'&&/^[ub]:/.test(x)?pdfString(x):x;
}
const paint=e=>[e.page,e.kind,e.text??null,e.box??null,e.paint??null,e.points??null,e.color??null,
  e.clipped??false,e.invisible??false,e.actual??'',e.lang??''];
const props=(d,m)=>value(d,Object.fromEntries(Object.entries(m.props??{}).filter(([k])=>k!=='/MCID')));
const everywhere=()=>true;
export function readingSnapshot(d,includes=everywhere,replace=new Map()){
  const visit=n=>{
    const items=[];
    for(const k of n.items){
      if(k.items){
        const child=visit(k);
        if(child)items.push(child);
      }else if(k.events){
        const events=replace.get(k)??k.events;
        for(const e of events.filter(includes))items.push(['Inhalt',props(d,k),paint(e)]);
        // A marked piece without visible events is preserved in the full comparison.
        if(!events.length&&includes===everywhere)items.push(['Leere Kennzeichnung',k.page,props(d,k)]);
      }else if(includes===everywhere||includes({page:k.page,box:d.c.get(k.dict?.['/Rect'])})){
        items.push(['Verweis',k.page,k.missing??null,k.dict?.['/Subtype']??null,
          value(d,k.dict?.['/Rect']),value(d,k.dict?.['/Contents']),value(d,k.dict?.['/TU'])]);
      }
    }
    if(!items.length&&includes!==everywhere)return null;
    const parentOK=n.dict['/P']===(n.parent?.ref??d.c.catalog['/StructTreeRoot']);
    return [n.rawRole,n.role,n.ownLang,parentOK,value(d,d.c.attributes(n)),
      value(d,Object.fromEntries(Object.entries(n.dict).filter(([k])=>!structural.has(k)))),items];
  };
  return d.c.nodes.filter(n=>!n.parent).map(visit).filter(Boolean);
}
const sorted=rows=>rows.map(x=>JSON.stringify(x)).sort();
export function decorationSnapshot(d,includes=everywhere,attributes=true,ignore=new Set()){
  return sorted(d.c.marks.filter(m=>m.artifact&&!ignore.has(m)).flatMap(m=>{
    const content=m.events.filter(includes);
    if(!m.events.length&&includes===everywhere&&!m.children.length)
      return [[m.page,'Leere Schmuckmarkierung',attributes?props(d,m):null]];
    // At the twin only identity and place are compared. In particular the
    // reader's current fill colour is not the colour of a stroked path.
    return content.map(e=>attributes?[paint(e),props(d,m)]:
      [e.page,e.kind,e.text??null,e.box??null,e.paint??null,e.points??null]);
  }));
}
function remaining(d){
  return sorted([...d.c.pages.flatMap(p=>p.unmarked),...d.c.marks.filter(m=>!m.node&&!m.artifact).flatMap(m=>m.events)].map(paint));
}
export function unchangedContent(original,result){
  if(!equal(readingSnapshot(original),readingSnapshot(result)))return 'Lesetext, Reihenfolge, Eltern oder Attribute wurden verändert.';
  if(!equal(decorationSnapshot(original),decorationSnapshot(result)))return 'Schmuckinhalt, Ort oder Attribute wurden verändert.';
  if(!equal(remaining(original),remaining(result)))return 'Nicht zugeordneter Seiteninhalt wurde verändert.';
  return null;
}
const area=(d,f)=>e=>e.page===f.page&&overlap(f.place.box,picture(d.c.pages[e.page-1],e.box));
export function promotionComparison(original,twin,result,{findings}){
  if(findings.length!==1)return undefined;
  const [f]=findings, includes=area(original,f);
  const hints=original.c.pages[f.page-1].marks.filter(m=>!m.artifact&&m.node&&!m.events.length&&
    m.children.length===1&&m.children[0].artifact&&m.children[0].events.length&&
    m.children[0].events.every(e=>e.kind==='text'&&includes(e)));
  if(hints.length!==1)return undefined;
  const [outer]=hints, [inner]=outer.children, key=JSON.stringify(inner.events.map(paint));
  // Only move the exact original events if the twin independently reads them
  // with the same role. All other changes remain forbidden.
  const witness=twin.c.pages[f.page-1].marks.filter(m=>!m.artifact&&m.node?.role===outer.node.role&&
    JSON.stringify(m.events.map(paint))===key);
  if(witness.length!==1)return undefined;
  const moved=new Map([[outer,inner.events]]);
  if(!equal(readingSnapshot(original,everywhere,moved),readingSnapshot(result))||
     !equal(decorationSnapshot(original,everywhere,true,new Set([inner])),decorationSnapshot(result))||
     !equal(remaining(original),remaining(result)))return 'Ausser dem nachgewiesenen Textstück wurde Inhalt verändert.';
  if(!equal(readingSnapshot(twin,area(twin,f)),readingSnapshot(result,area(result,f))))
    return 'Das aufgenommene Textstück wird nicht wie im Zwilling gelesen.';
  return null;
}
export function nestingComparison(original,twin,result,{findings,untouched=original}){
  const different=unchangedContent(original,result);
  if(different)return different;
  for(const finding of findings){
    const match=area(result,finding), expected=area(twin,finding);
    const source=area(untouched,finding);
    if(!equal(readingSnapshot(result,match),readingSnapshot(untouched,source))||
       !equal(decorationSnapshot(result,match),decorationSnapshot(untouched,source)))
      return 'Der Prüfbereich hat sich gegenüber dem unberührten Original verändert.';
    // The twin settles the intended placement and classification. Its artifact subtype
    // is not authoritative when the original has another one: the full original
    // comparison above already requires exact preservation of decoration attributes.
    if(!equal(readingSnapshot(result,match),readingSnapshot(twin,expected)))
      return 'Der geordnete Lesetext im Prüfbereich entspricht nicht dem Zwilling.';
    const decoration=decorationSnapshot(result,match,false);
    if(!decoration.length||!equal(decoration,decorationSnapshot(twin,expected,false)))
      return 'Schmuckorte im Prüfbereich entsprechen nicht dem Zwilling.';
    for(const m of result.c.pages[finding.page-1].marks.filter(m=>!m.artifact)){
      const nested=m=>m.children.some(n=>n.artifact&&n.events.some(match)||nested(n));
      if(nested(m))return 'Schmuck ist noch Teil einer Lesemarkierung.';
    }
  }
  return null;
}
