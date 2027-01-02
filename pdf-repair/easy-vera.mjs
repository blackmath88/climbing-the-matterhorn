import {dict} from './pdf.mjs';
import {effectiveLang, languageCode, readString} from './language.mjs';
import {headingLevel, skipNodes} from './finding-repairs.mjs';
import {entryCandidates, entryRules} from './easy-entries.mjs';
import {tagCandidates, tagRules} from './easy-tags.mjs';
import {fontCandidates, fontRules} from './easy-font.mjs';
import {localLinkCandidates,localScopeCandidates} from './easy-refusals.mjs';
import {fieldActions, linkActions} from './note-links.mjs';
import {nestingActions} from './note-nesting.mjs';
import {splitTitleAction} from './note-entries.mjs';
import {wideAnnotationActions} from './wide-annotations.mjs';

const prefix='veraPDF:UA1:';
const none=x=>x===undefined||x===null;
const string=(d,x)=>readString(d,x).trim();

// Guide deliberately supplies only the rule number. Re-read the PDF to find
// candidates; the normal repair guards still have to accept each one.
export function localizeVera(d,f,legacy) {
  if(!f.condition.startsWith(prefix)||f.page||f.place.object)return [f];
  const c=d.c, root=d.raw.trailer.value['/Root'], lang=x=>languageCode(x);
  const hits=[];
  const push=(condition,page=null,object=null,anchor=null)=>hits.push({...f,condition,page,place:{object,anchor,box:null}});
  const nodes=(condition,predicate)=>{
    for(const n of c.nodes)if(n.ref&&n.page&&predicate(n))push(condition,n.page,n.ref);
  };
  const fromLegacy=(condition,predicate=()=>true)=>{
    for(const a of legacy)if(a.condition===condition&&predicate(a))push(condition,a.page,a.object);
  };
  const missing=(o,key)=>!string(d,o[key]);
  const visible=o=>{
    const flags=c.get(o.dict['/F'])??0;
    const r=c.get(o.dict['/Rect']), p=c.pages[o.page-1]?.box;
    return Number.isInteger(flags)&&!(flags&2)&&Array.isArray(r)&&r.length===4&&p&&
      r.every(Number.isFinite)&&Math.min(r[2],p[2])>Math.max(r[0],p[0])&&
      Math.min(r[3],p[3])>Math.max(r[1],p[1]);
  };
  const objects=(condition,predicate)=>{
    for(const o of c.objects)if(visible(o)&&predicate(o))push(condition,o.page,o.node.ref);
  };
  const noCatalog=!lang(string(d,c.catalog['/Lang']));
  const noLang=n=>!lang(effectiveLang(d,n));
  const ownBad=n=>n.dict['/Lang']!==undefined&&noLang(n);
  const clause=f.condition.slice(prefix.length);
  switch(clause){
    case '7.1-6': fromLegacy('02-003');break;
    case '7.1-7': fromLegacy('02-004');break;
    case '7.2-2':
      if(noCatalog&&dict(c.get(c.catalog['/Outlines'])))push('11-003',null,root);
      break;
    case '7.2-21': case '7.2-22': case '7.2-23': {
      const field={'7.2-21':'/ActualText','7.2-22':'/Alt','7.2-23':'/E'}[clause];
      nodes('11-002',n=>noLang(n)&&!missing(n.dict,field));
      break;
    }
    case '7.2-24': case '7.2-25': {
      const widget=clause==='7.2-25';
      objects(widget?'11-005':'11-004',o=>(o.dict['/Subtype']==='/Widget')===widget&&
        noLang(o.node)&&!missing(o.dict,widget?'/TU':'/Contents'));
      break;
    }
    case '7.2-29':
      if(noCatalog&&c.catalog['/Lang']!==undefined)push('11-006',null,root);
      nodes('11-001',ownBad);
      break;
    case '7.2-33':
      if(noCatalog)push('11-006',null,root);
      break;
    case '7.2-34': {
      const text=n=>noLang(n)&&n.marks.some(m=>!m.lang&&m.events.some(e=>e.kind==='text'&&!e.clipped));
      if(noCatalog&&c.nodes.some(n=>text(n)&&!ownBad(n)))push('11-006',null,root);
      nodes('11-001',n=>text(n)&&(!noCatalog||ownBad(n)));
      break;
    }
    case '7.3-1':
      nodes('13-004',n=>n.role==='/Figure'&&missing(n.dict,'/Alt')&&none(c.get(n.dict['/ActualText'])));
      break;
    case '7.4.2-1': {
      const first=c.nodes.find(n=>headingLevel(n.role)), skips=new Set(skipNodes(c.nodes));
      nodes('14-002',n=>n===first&&skips.has(n));
      nodes('14-003',n=>n!==first&&skips.has(n));
      break;
    }
    case '7.7-1':
      fromLegacy('17-002',a=>none(c.get(c.get(a.object)?.['/ActualText'])));
      break;
    case '7.5-1':
      for(const a of localScopeCandidates(d))push(a.condition,a.page,a.object);
      break;
    case '7.18.5-1':
      for(const a of [...localLinkCandidates(d),...linkActions(d),...wideAnnotationActions(d,'28-011')])push(a.condition,a.page,a.object);
      break;
    case '7.18.4-1':
      for(const a of [...entryCandidates(d,'28-010'),...fieldActions(d),...wideAnnotationActions(d,'28-010')])push(a.condition,a.page,a.object);
      break;
    case '7.9-1':
      nodes('19-003',n=>n.role==='/Note'&&n.dict['/ID']===undefined);
      break;
    // A location-free duplicate warning cannot identify which note keeps its ID.
    // The local file findings already give each note its own concrete location.
    case '7.9-2': break;
    case '7.18.1-2':
      objects('28-004',o=>o.node.role==='/Annot'&&o.dict['/Subtype']!=='/Widget'&&
        missing(o.dict,'/Contents')&&missing(o.node.dict,'/Alt'));
      break;
    case '7.18.1-3':
      objects('28-005',o=>o.node.role==='/Form'&&o.dict['/Subtype']==='/Widget'&&
        missing(o.dict,'/TU')&&missing(o.node.dict,'/Alt'));
      break;
    default:
      for(const condition of entryRules[clause]??[]){
        if(['06-002','25-001','26-002'].includes(condition)||(condition==='06-001'&&c.catalog['/Metadata']===undefined))push(condition,null,root);
        else for(const a of [...entryCandidates(d,condition),...(condition==='06-003'?[splitTitleAction(d)].filter(Boolean):[])])push(condition,a.page,a.object);
      }
      if(tagRules[clause])for(const a of [...tagCandidates(d,tagRules[clause]),...nestingActions(d,tagRules[clause])])push(a.condition,a.page,a.object);
      for(const condition of fontRules[clause]??[])for(const a of fontCandidates(d,condition))push(a.condition,a.page,a.object,a.anchor);
      break;
  }
  const unique=new Map(hits.map(h=>[JSON.stringify([h.condition,h.page,h.place.object,h.place.anchor]),h]));
  return unique.size?[...unique.values()]:[f];
}
