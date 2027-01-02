import {pageBox} from '../pdf-guide/reader.mjs';
import {isolated, locate, nodeText} from './finding-repairs.mjs';
import {dict, fail, list, ref} from './pdf.mjs';
import {assertPrivateStream, privateFormPath, referenceCount, stageStream, streamBytes} from './page-proof.mjs';
import {markPairs, parseStream, semanticMark} from './page-stream.mjs';
import {proposeSplitList, stageList} from './page-list.mjs';
import {pageTableConditions, proposeTable, stageTable} from './page-table.mjs';
import {pageFigureConditions, proposeFigure, stageFigure} from './page-figure.mjs';

const decoration=new Set(['01-001','18-001','18-002']);
const recovery=new Set(['01-002','01-005']);
const nesting=new Set(['01-003','01-004']);
const leafKeys=new Set(['/Type','/P','/S','/Pg','/K','/Alt','/ActualText','/A','/T','/Lang']);
const containers=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const text=v=>String(v??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim().slice(0,200);
import {stageWideLink} from './wide-annotations.mjs';
import {stageWideItem} from './wide-nesting.mjs';
import {anotherMark, markKidPositions} from './wide-pages.mjs';
export const outside=reason=>({reason});
export const overlap=(a,b)=>Boolean(a&&b&&Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]));
const covers=(a,b,t=0.015)=>b&&b[0]>=a[0]-t&&b[1]>=a[1]-t&&b[2]<=a[2]+t&&b[3]<=a[3]+t;
export function picture(p,b){
  if(!b)return null;
  return pageBox(p,[b[0]-(b[0]===b[2]?2:0),b[1]-(b[1]===b[3]?2:0),b[2]+(b[0]===b[2]?2:0),b[3]+(b[1]===b[3]?2:0)]);
}
export const ready=d=>d.c.root&&!d.c.root['/Namespaces']&&!d.c.catalog['/Extensions']&&!d.c.catalog['/OCProperties']&&
  /^1\.[0-7]$/.test(d.rawJSON.qpdf[0].pdfversion)&&(!d.c.catalog['/Version']||/^\/1\.[0-7]$/.test(d.c.catalog['/Version']));
export function pageMark(d,m,{untouched=false}={}){
  const p=d.rawJSON.pages[m.page-1];
  const form=m.scope!==p.object?privateFormPath(d,m.page,m.stream,{untouched}):null;
  const position=form?form[0].stream:p.contents.indexOf(m.stream);
  const r=form?m.stream:assertPrivateStream(d,m.page,position);
  const ops=parseStream(streamBytes(d.raw,r)).ops, pairs=markPairs([ops]);
  const mark=pairs.find(x=>x.ordinal===m.ordinal);
  if(!mark||!semanticMark(mark.o)||mark.o.args[0]!==m.tag||
     (mark.o.args[1]?.['/MCID']??null)!==m.mcid)
    fail('Die Markierung ist im Seitenstrom nicht eindeutig zu finden.');
  return {page:m.page,position,at:mark.index,mark,ops,pairs,...(form?{form}:{})};
}
export function physical(d,f,marks) {
  const p=d.c.pages[f.page-1];
  if(!p)return [];
  const exact=marks.filter(m=>m.object===f.place.object);
  if(exact.length)return exact.filter(m=>!f.place.box||overlap(f.place.box,picture(p,m.box)));
  if(!f.place.box&&f.place.object)return marks.filter(m=>m.stream===f.place.object);
  if(!f.place.box)return [];
  const matching=marks.filter(m=>!f.place.object||m.stream===f.place.object);
  return matching.filter(m=>overlap(f.place.box,picture(p,m.box)));
}
export function parentEntry(d,pageRef){
  const c=d.c, key=c.get(pageRef)?.['/StructParents'];
  const root=c.root['/ParentTree'], visited=new Set(), hits=[];
  function walk(r,depth=0){
    if(depth>32||!ref(r)||visited.has(r)||referenceCount(d.raw,r)!==1)
      fail('Die Elterntabelle lässt sich nicht getrennt bearbeiten.');
    visited.add(r);
    const n=c.get(r);
    if(!dict(n))fail('Die Elterntabelle fehlt.');
    const nums=c.get(n['/Nums']), kids=c.get(n['/Kids']);
    if(Array.isArray(nums)&&!kids){
      for(let i=0;i<nums.length;i+=2)if(nums[i]===key)hits.push({tree:r,key,index:i,backlinks:c.get(nums[i+1])});
    }else if(!nums&&Array.isArray(kids))kids.forEach(k=>walk(k,depth+1));
    else fail('Die Elterntabelle hat einen unbekannten Aufbau.');
  }
  if(!Number.isSafeInteger(key)||key<0)fail('Die Seite hat keine Elterntabelle.');
  walk(root);
  if(hits.length!==1||!Array.isArray(hits[0].backlinks))fail('Die Zuordnung dieser Seite ist nicht eindeutig.');
  return hits[0];
}
export function writeBacklinks(d,raw,slot,update){
  const get=x=>ref(x)?raw['obj:'+x]?.value:x;
  const node=get(slot.tree), nums=[...get(node['/Nums'])];
  if(nums[slot.index]!==slot.key)fail('Der Schlüssel der Elterntabelle hat sich geändert.');
  const links=[...get(nums[slot.index+1])];
  update(links);
  nums[slot.index+1]=links;node['/Nums']=nums;
}
export function outline(d,f,{object,box,area,title,before,after,ask=null,options,edit,change}){
  return {condition:f.condition,object,page:f.page,box,anchor:'page:'+area,
    title,before,after,ask,...(options?{options}:{}),edit,change,
    certainty:'Die Stelle ist markiert. Ob die Änderung passt, entscheiden Sie.',kind:ask?'word':'clear'};
}
const modes={
  'Schmuck im Seitenbild':{'/Type':'/Layout'},
  'Schmuck im Hintergrund':{'/Type':'/Background'},
  'Kopfzeile':{'/Type':'/Pagination','/Subtype':'/Header'},
  'Fusszeile':{'/Type':'/Pagination','/Subtype':'/Footer'},
  'Seitenzahl':{'/Type':'/Pagination'}
};
function preserved(p){
  const keep={};
  for(const k of Object.keys(p??{})){
    if(!['/Type','/Subtype','/BBox','/Attached'].includes(k))fail('Die Schmuckmarkierung hat zusätzliche Angaben, die nicht verloren gehen dürfen.');
    if(k==='/BBox'||k==='/Attached')keep[k]=p[k];
  }
  return keep;
}
function proposeDecoration(d,f){
  const {c}=d,p=c.pages[f.page-1];
  if(!p)return outside('Für diesen Hinweis fehlt die Seite.');
  const suitable=p.marks.filter(m=>m.artifact&&!m.node&&m.mcid===null&&
    (f.condition==='18-002'?[undefined,'/Pagination']:[undefined,'/Layout','/Background']).includes(m.props?.['/Type'])&&
    m.props?.['/Subtype']===undefined&&m.events.length&&!m.children.length);
  const preMarked=f.condition==='18-001'?physical(d,f,suitable):[];
  const labelOnly=f.condition==='18-002'||preMarked.length===1;
  let n, marks;
  if(labelOnly){
    marks=preMarked.length?preMarked:physical(d,f,suitable);
    if(marks.length!==1)return outside('Der nicht benannte Kopf oder Fuss lässt sich nicht eindeutig finden.');
  }else{
    let hit=locate(d,f);
    if(!hit&&f.place.box){
      const candidates=c.nodes.filter(n=>n.page===f.page&&['/P','/Span','/Figure'].includes(n.role)&&
        n.marks.length&&!n.children.length&&!n.objects.length&&overlap(f.place.box,picture(p,n.box))&&isolated(d,n));
      if(candidates.length===1&&(!f.place.object||candidates[0].marks.some(m=>m.stream===f.place.object)))
        hit={n:candidates[0]};
    }
    n=hit?.n;
    if(!n||!['/P','/Span','/Figure'].includes(n.role)||!n.parent||!containers.has(n.parent.role)||
       !isolated(d,n.parent)||n.children.length||n.objects.length||!n.marks.length||n.items.length!==n.marks.length||
       Object.keys(n.dict).some(k=>!leafKeys.has(k))||n.marks.some(m=>m.page!==p.n||m.scope!==p.ref||m.artifact||m.mcid===null||!m.events.length||m.children.length))
      return outside('Die Stelle lässt sich nicht als eigener Absatz aus dem Lesetext lösen.');
    marks=n.marks;
  }
  const targets=marks.map(m=>{
    const t=pageMark(d,m);
    if(t.mark.parent)fail('Die Markierung ist in eine andere Markierung eingebettet.');
    return {page:m.page,position:t.position,at:t.at,...(t.form?{form:t.form}:{}),...(labelOnly?{keep:preserved(m.props)}:{})};
  });
  const box=picture(p,n?.box??marks[0].box);
  if(!box)return outside('Die Stelle lässt sich im Seitenbild nicht sicher zeigen.');
  const slot=n?parentEntry(d,p.ref):null;
  const kids=n?list(c.get(n.parent.dict['/K'])):[];
  if(n&&(kids.length<2||new Set(marks.map(m=>m.mcid)).size!==marks.length||marks.some(m=>slot.backlinks[m.mcid]!==n.ref)))
    return outside('Der Absatz teilt seine Zuordnung oder ist das einzige Element der Gruppe.');
  const quote=n?nodeText(n):marks.flatMap(m=>m.events.map(e=>e.text??'')).join(' ');
  const options=f.condition==='01-001'?Object.keys(modes):f.condition==='18-001'?['Kopfzeile','Fusszeile','Seitenzahl']:['Kopfzeile','Fusszeile'];
  return outline(d,f,{object:n?.ref??marks[0].object,box,area:targets.map(t=>[t.page,t.position,t.at,JSON.stringify(t.form??null)].join('.')).join(','),
    title:labelOnly&&f.condition==='18-002'?'Ist diese Stelle eine Kopfzeile oder eine Fusszeile?':'Wie soll diese Stelle ausserhalb des Lesetexts gekennzeichnet werden?',
    before:(labelOnly?'Schmuck ohne Angabe als Kopf- oder Fusszeile':'Teil des Lesetexts')+(quote?' «'+text(quote)+'».':'.'),
    after:labelOnly?'Die Stelle bleibt ausserhalb des Lesetexts und erhält die gewählte Kennzeichnung.':'Die Stelle wird nicht mehr als Lesetext gelesen. Sie erhält die gewählte Kennzeichnung.',
    ask:'Art der Stelle',options,change:'Auf der Seite bleibt die Stelle sichtbar.',
    edit:{op:'page-decor',targets,...(n?{object:n.ref,parent:n.parent.ref,mcids:marks.map(m=>m.mcid),
      slot:{tree:slot.tree,key:slot.key,index:slot.index}}:{})}});
}
export function proposePage(d,f){
  if(!decoration.has(f.condition)&&!recovery.has(f.condition)&&!nesting.has(f.condition)&&f.condition!=='16-003'&&
    !pageTableConditions.has(f.condition)&&!pageFigureConditions.has(f.condition))return null;
  // Keep the former refusal for merely named running headers and paragraphs.
  // The new path needs spatial evidence before hiding text or rebuilding a list.
  if(['18-001','16-003'].includes(f.condition)&&!f.place.box)return null;
  if(!ready(d))return outside('Die Lesestruktur dieser PDF lässt sich nicht sicher bearbeiten.');
  try{return pageFigureConditions.has(f.condition)?proposeFigure(d,f):
    pageTableConditions.has(f.condition)?proposeTable(d,f):f.condition==='16-003'?proposeSplitList(d,f):recovery.has(f.condition)?proposeRecovery(d,f):
    nesting.has(f.condition)?proposeNesting(d,f):proposeDecoration(d,f);}
  catch(e){return outside(e.message);}
}
const visibleOps=new Map([
  ...['Tj','TJ','\'','"'].map(o=>[o,'text']),
  ...['S','s','f','f*','F','B','B*','b','b*'].map(o=>[o,'path']),
  ['Do','image'],['sh','shading']
]);
const hasPaint=(ops,lo,hi)=>ops.slice(lo,hi+1).some(o=>visibleOps.has(o.op));
function proposeNesting(d,f){
  const {c}=d,p=c.pages[f.page-1], artifactInside=f.condition==='01-003';
  if(!p)return outside('Für diesen Hinweis fehlt die Seite.');
  const candidates=p.marks.flatMap(m=>{
    if(m.scope!==p.ref||m.artifact!==!artifactInside||m.children.length!==1)return [];
    const child=m.children[0];
    if(child.scope!==p.ref||child.artifact!==artifactInside||child.children.length||
       !(artifactInside?m:child).node)return [];
    return [{outer:m,inner:child}];
  });
  const choices=candidates.filter(({outer,inner})=>[outer,inner].some(m=>
    (!f.place.object||[m.object,m.stream,m.node?.ref].includes(f.place.object))&&
    (!f.place.box||overlap(f.place.box,picture(p,m.box)))));
  if(choices.length===0){
    for(const inner of p.marks.filter(m=>m.scope!==p.ref&&m.artifact===artifactInside&&!m.children.length))
      if(!f.place.object||!p.marks.some(m=>m.stream===f.place.object&&m.scope!==p.ref)||inner.stream===f.place.object){
        const path=privateFormPath(d,p.n,inner.stream,{untouched:true});
        if(path.length!==2)continue;
        const pos=path[0].stream, r=d.rawJSON.pages[p.n-1].contents[pos];
        const ops=parseStream(streamBytes(d.raw,r)).ops, pairs=markPairs([ops]);
        const call=path[1], index=ops.map((o,i)=>[o,i]).filter(([o])=>o.op==='Do')[call.doIndex]?.[1];
        if(index===undefined)continue;
        const open=pairs.filter(m=>m.index<index&&m.endIndex>index);
        if(open.length!==1||open[0].children.length)continue;
        const outer=p.marks.find(m=>m.stream===r&&m.ordinal===open[0].ordinal);
        if(!outer||outer.artifact===artifactInside||!(artifactInside?outer:inner).node||
           f.place.object&&![outer,inner].some(m=>[m.object,m.stream,m.node?.ref].includes(f.place.object))||
           f.place.box&&![outer,inner].some(m=>overlap(f.place.box,picture(p,m.box))))continue;
        const local=pageMark(d,inner,{untouched:true});
        if(local.ops.some(o=>o.op==='Do')||local.pairs.length!==1||local.ops.some((o,i)=>
          visibleOps.has(o.op)&&(i<=local.at||i>=local.mark.endIndex)))continue;
        choices.push({outer,inner,call:index});
      }
  }
  if(choices.length!==1)return outside('Die beiden ineinanderliegenden Markierungen sind nicht eindeutig.');
  const {outer,inner,call}=choices[0],a=pageMark(d,outer),{ops}=a;
  const b=call===undefined?pageMark(d,inner):{position:a.position,at:call,mark:{endIndex:call}};
  if(a.position!==b.position||a.mark.parent||b.mark.parent!==undefined&&b.mark.parent.index!==a.at)
    return outside('Die Markierungen liegen in verschiedenen Strömen oder sind mehrfach verschachtelt.');
  const front=hasPaint(ops,a.at+1,b.at-1), back=hasPaint(ops,b.mark.endIndex+1,a.mark.endIndex-1);
  const target={page:p.n,position:a.position};
  const real=artifactInside?outer:inner, art=artifactInside?inner:outer;
  const box=picture(p,inner.box??outer.box);
  if(!box||!real.node?.ref||!isolated(d,real.node)||
     Object.keys(real.props??{}).some(k=>k!=='/MCID')||art.mcid!==null)
    return outside('Die Stelle hat eigene Zusatzangaben oder lässt sich nicht getrennt zeigen.');
  const requests=[];
  let slot;
  if(!front&&!back&&artifactInside&&call!==undefined){
    return outside('Die Lesemarkierung vor dem Formobjekt hat keinen eigenen Inhalt.');
  }else if(!front&&!back&&artifactInside){
    if(!inner.events.length||inner.events.some(e=>e.kind!=='text'||!e.text||e.clipped))
      return outside('Die äussere Markierung hat keinen eigenen Inhalt. Die Bedeutung der inneren Stelle ist nicht eindeutig.');
    requests.push({kind:'remove',at:b.at});
  }else if(!front&&!back){
    requests.push({kind:'remove',at:a.at});
  }else{
    requests.push({kind:'remove',at:a.at});
    const props=artifactInside?{'/MCID':real.mcid}:{...preserved(art.props),
      ...(art.props?.['/Type']?{'/Type':art.props['/Type']}:{}) ,
      ...(art.props?.['/Subtype']?{'/Subtype':art.props['/Subtype']}:{})};
    const mark={tag:outer.tag,...(Object.keys(props).length?{props}:{})};
    if(front)requests.push({kind:'add',from:a.at+1,through:b.at-1,mark});
    if(back)requests.push({kind:'add',from:b.mark.endIndex+1,through:a.mark.endIndex-1,mark,
      newId:Boolean(front&&artifactInside)});
    if(front&&back&&artifactInside){
      slot=parentEntry(d,p.ref);
      if(slot.backlinks[real.mcid]!==real.node.ref||markKidPositions(c.get,list(c.get(real.node.dict['/K'])),real.mcid,p.ref).length!==1)
        return outside('Die geteilte Markierung lässt sich nicht eindeutig mit dem Absatz verbinden.');
    }
  }
  return outline(d,f,{object:inner.object,box,area:[p.n,a.position,a.at,b.at].join('.'),
    title:!front&&!back&&artifactInside?'Soll der innere Text als Teil des Absatzes gelesen werden?':
      'Sollen der Lesetext und der Schmuck getrennt gekennzeichnet werden?',
    before:'Eine Schmuckmarkierung und eine Lesemarkierung liegen ineinander.',
    after:!front&&!back?'Der innere Text bleibt als Lesetext markiert.':'Schmuck und Lesetext haben getrennte Markierungen.',
    change:'Das Seitenbild bleibt gleich.',
    edit:{op:'page-nesting',target,requests,...(slot?{object:real.node.ref,pageRef:p.ref,mcid:real.mcid,
      slot:{tree:slot.tree,key:slot.key,index:slot.index}}:{})}});
}
function missingMark(d,f,p){
  if(!f.place.box)return null;
  if(f.place.object&&d.c.get(f.place.object)?.['/Subtype']==='/Form'){
    const form=privateFormPath(d,p.n,f.place.object), pos=form[0].stream;
    const ops=parseStream(streamBytes(d.raw,f.place.object)).ops;
    const candidates=p.unmarked.filter(e=>e.kind==='path'&&!e.clipped&&overlap(f.place.box,picture(p,e.box)));
    if(form.length!==2||p.unmarked.length!==1||candidates.length!==1||
       markPairs([ops]).length||ops.filter(o=>visibleOps.has(o.op)).length!==1||
       ops.some(o=>['Do','BT','ET'].includes(o.op)))return null;
    return {page:p.n,position:pos,form,from:0,through:ops.length-1,events:candidates,box:picture(p,candidates[0].box)};
  }
  if(p.invisible.length||p.marks.some(m=>m.scope!==p.ref))return null;
  const contents=d.rawJSON.pages[p.n-1].contents;
  const paints=[], textBlocks=[];
  for(const [position,r] of contents.entries()){
    const ops=parseStream(streamBytes(d.raw,r)).ops;
    const pairs=markPairs([ops]);
    let bt=null,fromPath=null;
    for(const [i,o] of ops.entries()){
      if(o.op==='BT')bt={position,from:i,entries:[]};
      if(o.op==='ET'){
        bt.through=i;textBlocks.push(bt);bt=null;
      }
      if(['m','l','re','c','v','y','h'].includes(o.op))fromPath??=i;
      if(o.op==='n')fromPath=null;
      if(!visibleOps.has(o.op))continue;
      if(visibleOps.get(o.op)==='path'&&fromPath===null)return null;
      const e={position,kind:visibleOps.get(o.op),r,marked:pairs.some(m=>m.index<i&&m.endIndex>i)};
      paints.push(e);
      if(bt)bt.entries.push(e);
      else textBlocks.push({position,from:e.kind==='path'?fromPath:i,through:i,entries:[e]});
      fromPath=null;
    }
  }
  const unmarked=new Set(p.unmarked);
  const events=[...p.unmarked,...p.marks.flatMap(m=>m.events)].sort((a,b)=>a.order-b.order);
  if(events.length!==paints.length||events.some((e,i)=>e.kind!==paints[i].kind||paints[i].marked===unmarked.has(e)))return null;
  for(const [i,e] of events.entries())paints[i].event=e;
  const candidates=textBlocks.filter(b=>b.entries.length&&b.entries.every(e=>!e.marked&&
    (!f.place.object||e.r===f.place.object)&&!e.event.clipped&&covers(f.place.box,picture(p,e.event.box))));
  if(candidates.length!==1)return null;
  const a=candidates[0], k=a.entries.map(e=>picture(p,e.event.box));
  assertPrivateStream(d,p.n,a.position);
  return {page:p.n,position:a.position,from:a.from,through:a.through,events:a.entries.map(e=>e.event),
    box:[Math.min(...k.map(x=>x[0])),Math.min(...k.map(x=>x[1])),Math.max(...k.map(x=>x[2])),Math.max(...k.map(x=>x[3]))]};
}
const sample=n=>text(nodeText(n))||n.role?.slice(1)||'Abschnitt';
function insertion(d,p){
  const options=[];
  for(const n of d.c.nodes){
    if(!containers.has(n.role)||!isolated(d,n)||!n.children.length||
       n.items.length!==n.children.length||n.children.some(k=>!k.ref))continue;
    const kids=list(d.c.get(n.dict['/K']));
    if(kids.length!==n.children.length)continue;
    for(let i=0;i<=kids.length;i++){
      if(n.children[i]?.page!==p.n&&n.children[i-1]?.page!==p.n)continue;
      const before=n.children[i],after=n.children[i-1];
      const adjacent=before&&after?'zwischen «'+sample(after)+'» und «'+sample(before)+'»':
        before?'vor «'+sample(before)+'»':'nach «'+sample(after)+'»';
      options.push({label:(options.length+1)+'. Im Lesetext '+adjacent,parent:n.ref,index:i});
      if(options.length>100)fail('Es gibt zu viele mögliche Stellen in der Lesereihenfolge.');
    }
  }
  return options;
}
function proposeRecovery(d,f){
  const {c}=d,p=c.pages[f.page-1];
  if(!p)return outside('Für diesen Hinweis fehlt die Seite.');
  const wasArtifact=f.condition==='01-002';
  let target, quote;
  if(wasArtifact){
    const matches=physical(d,f,p.marks.filter(m=>m.artifact&&!m.node&&m.mcid===null&&!m.children.length&&!m.lang&&!m.actual&&
      m.events.length&&m.events.every(e=>e.kind==='text'&&e.text&&!e.clipped)));
    if(matches.length!==1)return outside('Der als Schmuck markierte Text ist nicht eindeutig.');
    const m=matches[0], t=pageMark(d,m);
    if(t.mark.parent)return outside('Der Text liegt in einer weiteren Markierung.');
    if(t.form)return outside('Dieser Text liegt in einem Formobjekt und lässt sich nicht an dieser Stelle einordnen.');
    target={page:p.n,position:t.position,at:t.at,box:picture(p,m.box)};
    quote=m.events.map(e=>e.text).join(' ');
  }else{
    target=missingMark(d,f,p);
    if(!target)return outside('Der unmarkierte Bereich ist nicht als eigener Seitenabschnitt nachgewiesen.');
    quote=target.events.map(e=>e.text).filter(Boolean).join(' ');
  }
  if(!target.box)return outside('Die Stelle lässt sich im Seitenbild nicht sicher zeigen.');
  const textOnly=wasArtifact||target.events.every(e=>e.kind==='text'&&e.text);
  const slots=textOnly?insertion(d,p):[];
  const options=wasArtifact?slots.map(s=>s.label):['Nur Schmuck im Seitenbild',...slots.map(s=>s.label)];
  if(!options.length)return outside('Für diesen Text ist keine eindeutige Stelle in der Lesereihenfolge verfügbar.');
  const slot=slots.length?parentEntry(d,p.ref):null;
  return outline(d,f,{object:f.place.object,box:target.box,area:[p.n,target.position,target.at??target.from].join('.'),
    title:wasArtifact?'Wo soll dieser Text gelesen werden?':slots.length?'Ist diese Stelle nur Schmuck, oder soll sie gelesen werden?':
      'Soll diese unmarkierte Stelle als Schmuck gekennzeichnet werden?',
    before:(wasArtifact?'Als Schmuck markiert':'Ohne Markierung')+(quote?' «'+text(quote)+'».':'.'),
    after:wasArtifact?'Der Text steht an der gewählten Stelle im Lesetext.':slots.length?
      'Die Stelle wird als Schmuck markiert oder in den Lesetext aufgenommen.':
      'Die Stelle erhält eine Schmuckmarkierung. Soll sie gelesen werden, wählen Sie «nicht übernehmen».',
    ask:wasArtifact?'Stelle im Lesetext':slots.length?'Schmuck oder Stelle im Lesetext':'Art der Stelle',options,
    change:'Das Seitenbild bleibt gleich.',
    edit:{op:'page-recover',target:{page:p.n,position:target.position,...(target.form?{form:target.form}:{}),
      ...(wasArtifact?{at:target.at}:{from:target.from,through:target.through})},
      slots,pageRef:p.ref,slot:slot?{tree:slot.tree,key:slot.key,index:slot.index}:null}});
}
const editOf=([a])=>a.edit.op.startsWith('page-');
export const hasPageEdit=selected=>selected.some(editOf);
export function stagePageRepairs(d,raw,selected){
  const plan=new Map(), editedNodes=new Set(), orderedParents=new Map();
  const claimOrder=(r,kind)=>{
    const prior=orderedParents.get(r);
    if(prior&&!(prior==='schmuck'&&kind==='schmuck'))fail('Zwei Freigaben ändern dieselbe Lesereihenfolge.');
    orderedParents.set(r,kind);
  };
  const get=x=>ref(x)?raw['obj:'+x]?.value:x;
  let max=Object.keys(raw).reduce((a,k)=>Math.max(a,Number(k.match(/^obj:(\d+) /)?.[1]??0)),d.rawJSON.qpdf[0].maxobjectid??0);
  const allocate=value=>{const r=(++max)+' 0 R';raw['obj:'+r]={value};return r;};
  const nextId=(links,pageRef)=>{
    const top=d.c.marks.reduce((z,m)=>m.scope===pageRef&&m.mcid!==null?Math.max(z,m.mcid+1):z,links.length);
    if(top>100000)fail('Die Seite hat zu viele Markierungsnummern.');
    while(links.length<=top)links.push(null);
    return top;
  };
  const enqueue=(t,request)=>{
    const k=t.page+':'+t.position+':'+JSON.stringify(t.form??null);
    if(!plan.has(k))plan.set(k,{...t,requests:[]});
    const q=plan.get(k).requests;
    if(q.some(x=>x.at!==undefined&&x.at===request.at))fail('Zwei Freigaben ändern dieselbe Markierung.');
    q.push(request);
  };
  for(const [a,value] of selected.filter(editOf)){
    const e=a.edit;
    if(e.op==='page-wide-link'){claimOrder(e.row,'link');stageWideLink(e,enqueue);continue;}
    if(e.op==='page-wide-list-item'){claimOrder(e.li,'liste');stageWideItem(d,raw,e,{get,allocate,enqueue,nextId,editedNodes});continue;}
    if(e.op.startsWith('page-figure-')){
      if(e.op==='page-figure-merge')claimOrder(e.parent,'bild');
      if(e.op==='page-figure-wrap')claimOrder(e.object,'bild');
      stageFigure(d,raw,e,value,{get,editedNodes,enqueue});continue;
    }
    if(e.op.startsWith('page-table-')){stageTable(d,e,value,{get,editedNodes});continue;}
    if(e.op==='page-list'){
      claimOrder(e.parent,'liste');stageList(d,raw,e,{get,allocate,enqueue,nextId,editedNodes});continue;
    }
    if(e.op==='page-nesting'){
      let id;
      if(e.slot){
        if(editedNodes.has(e.object))fail('Zwei Freigaben ändern dieselbe Lesestelle.');
        editedNodes.add(e.object);
        const node=get(e.object), kids=[...list(get(node['/K']))], positions=markKidPositions(get,kids,e.mcid,e.pageRef);
        if(positions.length!==1)fail('Die Lesemarkierung steht nicht genau einmal im Absatz.');
        const [i]=positions;
        writeBacklinks(d,raw,e.slot,links=>{id=nextId(links,e.pageRef);links[id]=e.object;});
        kids.splice(i+1,0,anotherMark(get,kids[i],id));node['/K']=kids;
      }
      for(const q of e.requests)enqueue(e.target,q.newId?{...q,mark:{tag:q.mark.tag,props:{'/MCID':id}}}:q);
      continue;
    }
    if(e.op==='page-recover'){
      const t=e.target, entry=e.slots.find(s=>s.label===value);
      let mark={tag:'/Artifact',props:{'/Type':'/Layout'}};
      if(entry){
        claimOrder(entry.parent,'einfügen');
        if(editedNodes.has(entry.parent))fail('Zwei Freigaben ändern dieselbe Lesereihenfolge.');
        editedNodes.add(entry.parent);
        const parent=get(entry.parent), kids=[...list(get(parent['/K']))];
        writeBacklinks(d,raw,e.slot,links=>{
          const mcid=nextId(links,e.pageRef);
          const role=entry.role??'/P';
          const node=allocate({'/Type':'/StructElem','/S':role,'/P':entry.parent,'/Pg':e.pageRef,'/K':mcid});
          links[mcid]=node;kids.splice(entry.index,0,node);
          mark={tag:role,props:{'/MCID':mcid}};
        });
        parent['/K']=kids;
      }else if(value!=='Nur Schmuck im Seitenbild')fail('Es fehlt eine gültige Stelle im Lesetext.');
      enqueue(t,t.at!==undefined?{kind:'change',at:t.at,mark}:{kind:'add',from:t.from,through:t.through,mark});
      continue;
    }
    if(e.op!=='page-decor'||!Object.hasOwn(modes,value))fail('Diese Änderung hat keine gültige Auswahl.');
    for(const t of e.targets)enqueue(t,{kind:'change',at:t.at,mark:{tag:'/Artifact',props:{...t.keep,...modes[value]}}});
    if(!e.object)continue;
    claimOrder(e.parent,'schmuck');
    if(editedNodes.has(e.object)||editedNodes.has(e.parent))fail('Zwei Freigaben ändern dieselbe Lesestelle.');
    editedNodes.add(e.object);
    const parent=raw['obj:'+e.parent]?.value;
    const old=list(get(parent?.['/K']));
    if(old.length<2||old.filter(k=>k===e.object).length!==1)fail('Die Stelle lässt sich nicht getrennt aus dem Lesetext nehmen.');
    parent['/K']=old.filter(k=>k!==e.object);
    writeBacklinks(d,raw,e.slot,links=>{
      for(const i of e.mcids){
        if(links[i]!==e.object)fail('Zwei Freigaben ändern dieselbe Zuordnung.');
        links[i]=null;
      }
    });
  }
  return [...plan.values()].map(q=>stageStream(d,raw,q.page,q.position,q.requests,q.form));
}
