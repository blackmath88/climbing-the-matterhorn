import {pageBox} from '../pdf-guide/reader.mjs';
import {canBindAnnotation,inbound,linkAnnotation,ordinaryTags} from './easy-entries.mjs';
import {headingLevel,isolated,locate,nodeText,roleFor,scopes,skipNodes} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {dict,fail,list,ref} from './pdf.mjs';

const groups=new Set(['/THead','/TBody','/TFoot']);
const blocks=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const short=s=>String(s??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,200);
const owner=(d,n)=>d.c.attributes(n).filter(a=>d.c.get(a['/O'])==='/Table');
const rectOverlap=(a,b)=>a&&b?Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*
  Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])):0;
const rectSize=b=>b?(b[2]-b[0])*(b[3]-b[1]):0;
const dims=(d,n)=>n.box&&n.page?pageBox(d.c.pages[n.page-1],n.box):null;
const noMap=(d,r)=>!Object.hasOwn(d.c.get(d.c.root?.['/RoleMap'])??{},r);
const onlyStruct=n=>n&&n.items.length===n.children.length;
const safeNode=(d,n)=>n?.ref&&isolated(d,n);
const action=(f,n,box,title,before,after,edit,ask=null,options=null)=>({
  condition:f.condition,object:n.object??n.ref,anchor:'easy-local:'+f.condition+':'+(n.object??n.ref),page:n.page,box,
  title,before,after,edit,ask,...(options?{options}:{}),kind:ask?'word':'clear',
  change:'Die Seitenanzeige bleibt gleich. Nur diese Lesestelle wird geändert.',
  certainty:'Die Stelle ist genau bestimmt. Die Bedeutung prüfen Sie selbst.'
});

function simpleGrid(d,n) {
  const row=n.parent, section=row?.parent, table=groups.has(section?.role)?section.parent:section;
  if(row?.role!=='/TR'||table?.role!=='/Table'||!onlyStruct(table)||
     table.children.some(k=>k.role!=='/TR'&&k.role!=='/Caption'&&(!groups.has(k.role)||!onlyStruct(k))))return null;
  const rows=table.children.filter(k=>k.role!=='/Caption').flatMap(k=>groups.has(k.role)?k.children:[k]);
  const width=rows[0]?.children.length??0;
  if(width<2||width>30||rows.length<2||rows.length>200||rows.some(r=>r.role!=='/TR'||!onlyStruct(r)||r.children.length!==width||
    r.children.some(k=>!['/TD','/TH'].includes(k.role)||k.dict['/C']!==undefined||k.dict['/ID']!==undefined||
      k.dict['/Headers']!==undefined||d.c.attributes(k).some(a=>a['/Headers']!==undefined||
      ['/RowSpan','/ColSpan'].some(key=>a[key]!==undefined&&d.c.get(a[key])!==1)))))return null;
  return {r:rows.indexOf(row),col:row.children.indexOf(n),row,section,rows};
}
function tableFix(d,f,n,box) {
  const {c}=d, grid=simpleGrid(d,n), cond=f.condition, attrs=owner(d,n);
  if(!grid||!n.marks.length||n.items.length!==n.marks.length||n.marks.some(m=>m.page!==n.page||m.artifact||
    m.events.some(e=>e.kind!=='text'||e.clipped))||attrs.length>1||n.dict['/R']!==undefined)return;
  const original=list(c.get(n.dict['/A']));
  if(original.some(a=>!dict(c.get(a))))return;
  const old=c.get(attrs[0]?.['/Scope']), siblings=grid.row.children.filter(k=>k!==n);
  const allColumn=siblings.length>0&&siblings.every(k=>k.role==='/TH'&&owner(d,k).length===1&&c.get(owner(d,k)[0]['/Scope'])==='/Column');
  let target=null, rename=false, ask=null;
  if(cond==='01-006'&&n.role==='/TH'&&old==='/Row'&&grid.r===0&&grid.section.role==='/THead'&&allColumn)target='Spalte';
  if(cond==='15-003'&&n.role==='/TH'&&old===undefined){
    if(grid.r===0&&grid.section.role==='/THead'&&allColumn)target='Spalte';
    else if(grid.r>0&&grid.col===0&&grid.rows.slice(1).some(r=>r!==grid.row&&r.children[0].role==='/TH'&&
      c.get(owner(d,r.children[0])[0]?.['/Scope'])==='/Row'))target='Zeile';
    else return;
    ask='Gilt für';
  }
  if(['15-001','15-002'].includes(cond)&&n.role==='/TD'&&old===undefined&&noMap(d,'/TH')){
    if(cond==='15-001'&&grid.r>0&&grid.col===0&&grid.rows.slice(1).some(r=>r!==grid.row&&
      c.get(owner(d,r.children[0])[0]?.['/Scope'])==='/Row'))target='Zeile';
    if(cond==='15-002'&&grid.r===0&&grid.section.role==='/THead'&&allColumn)target='Spalte';
    rename=!!target;
  }
  if(!target)return;
  const proposed=action(f,n,box,ask?'Für welche Zellen ist «'+short(nodeText(n))+'» der Kopf?':
    'Soll «'+short(nodeText(n))+'» als Kopf für diese '+target+' gelten?',
    rename?'Diese Zelle ist als Datenzelle gekennzeichnet.':old?'Die Kopfzelle gilt für ihre Zeile.':'Der Kopfzelle fehlt ihre Richtung.',
    ask?'Die Kopfzelle gilt für die gewählte Richtung.':'Die Kopfzelle gilt für diese '+target+'.',
    {op:'easy-local',mode:'scope',object:n.ref,target,rename,
      index:attrs.length?original.findIndex(a=>c.get(a)===attrs[0]):-1,entries:original,wasArray:Array.isArray(c.get(n.dict['/A']))},
    ask,ask?Object.keys(scopes):null);
  return proposed;
}
function topScopes(d,f,n,box) {
  const c=d.c, rows=n.children.filter(k=>k.role!=='/Caption').flatMap(k=>groups.has(k.role)?k.children:[k]);
  const head=rows[0], cols=head?.children??[];
  if(n.role!=='/Table'||cols.length<2||!simpleGrid(d,cols[0])||!rows.slice(1).every(r=>r.children.every(k=>k.role==='/TD'))||
    cols.some(k=>k.role!=='/TH'||!safeNode(d,k)||k.page!==n.page||!dict(c.get(k.dict['/A']))||
      c.get(c.get(k.dict['/A'])['/O'])!=='/Table'||c.get(c.get(k.dict['/A'])['/Scope'])!=='/Row'))return;
  return action(f,n,box,'Sind die Köpfe in der ersten Zeile für die Spalten bestimmt?',
    'Die Kopfzellen sind alle für ihre eigene Zeile eingetragen.','Die Kopfzellen gelten jeweils für die Spalte darunter.',
    {op:'table',cells:cols.map(k=>k.ref)});
}
export function localScopeCandidates(d) {
  if(!ordinaryTags(d))return [];
  return d.c.nodes.flatMap(n=>{
    const box=dims(d,n), f={condition:'15-003'};
    if(!box||n.role!=='/TH'||!safeNode(d,n))return [];
    const a=tableFix(d,f,n,box);return a?[a]:[];
  });
}

function captionTable(d,f,n,box) {
  const p=n.parent;
  if(n.role!=='/P'||!blocks.has(p?.role)||!onlyStruct(p)||!safeNode(d,p)||
    n.items.length!==n.marks.length||!n.marks.length||!noMap(d,'/Caption')||
    !/^(?:table(?:au)?|tabelle|tabella)\s+\d{1,3}[a-z]?\s*[:.–—]\s*\S/iu.test(nodeText(n)))return;
  const i=p.children.indexOf(n);
  const entries=[p.children[i-1],p.children[i+1]].flatMap(t=>{
    if(t?.role!=='/Table'||t.page!==n.page||!t.box||!safeNode(d,t)||!onlyStruct(t)||
       t.children.some(x=>x.role==='/Caption')||Math.min(t.box[2],n.box[2])-Math.max(t.box[0],n.box[0])<.5*(n.box[2]-n.box[0]))return [];
    const above=n.box[1]>=t.box[3]&&n.box[1]-t.box[3]<=30, below=t.box[1]>=n.box[3]&&t.box[1]-n.box[3]<=30;
    return above||below?[{t,above}]:[];
  });
  if(entries.length!==1)return;
  const [{t,above}]=entries;
  if(above===(p.children.indexOf(t)>i))return; // Correct relative order: keep the original caption repair.
  return action(f,n,box,'Gehört «'+short(nodeText(n))+'» fest zu dieser Tabelle?',
    'Die Tabellenüberschrift wird getrennt und in der falschen Reihenfolge gelesen.',
    above?'Die Legende steht als erster Teil der Tabelle.':'Die Legende steht als letzter Teil der Tabelle.',
    {op:'easy-local',mode:'caption',object:n.ref,from:p.ref,into:t.ref,above});
}
function narrowHeading(d,f,n,box) {
  if(!['14-001','14-003'].includes(f.condition)||!n.parent||!blocks.has(n.parent.role)||
     f.condition==='14-001'&&!['/P','/Span'].includes(n.role)||
     f.condition==='14-003'&&!skipNodes(d.c.nodes).includes(n))return;
  for(let p=n.parent;p;p=p.parent)if(!blocks.has(p.role)&&
    !(p.role==='/NonStruct'&&onlyStruct(p)&&safeNode(d,p)&&!['/ActualText','/Alt'].some(k=>p.dict[k]!==undefined)))return;
  const show=x=>x.page===n.page&&!x.objects.length&&x.marks.every(m=>!m.artifact&&m.events.length&&m.events.every(e=>e.kind==='text'&&!e.clipped))&&
    x.children.every(y=>y.role==='/Span'&&safeNode(d,y)&&show(y));
  if(!show(n)||!nodeText(n))return;
  const levels=[1,2,3,4,5,6].filter(i=>noMap(d,'/H'+i)).map(String);
  if(!levels.length)return;
  return action(f,n,box,'Welche Überschriftenebene soll «'+short(nodeText(n))+'» haben?',
    headingLevel(n.role)?'Bisherige Überschriftenebene: '+headingLevel(n.role)+'.':'Die Zeile ist als gewöhnlicher Text gekennzeichnet.',
    'Das Programm erkennt die von Ihnen gewählte Überschriftenebene.',
    {op:'heading',object:n.ref},'Überschriftenebene',levels);
}
function figureText(d,f,n,box) {
  if(n.children.length||n.objects.length||!n.marks.length||!n.marks.some(m=>!m.artifact&&m.events.some(e=>e.kind!=='text'&&!e.clipped))||
     n.marks.some(m=>m.artifact||m.page!==n.page)||!noMap(d,'/Figure')||readString(d,n.dict['/Alt']).trim())return;
  if(f.condition==='13-005'&&n.role==='/Figure'){
    const old=readString(d,n.dict['/ActualText']);
    if(!old.trim())return;
    return action(f,n,box,'Soll die vorhandene Beschreibung «'+short(old)+'» zur Abbildung gehören?',
      'Der Text ersetzt zurzeit die Abbildung vollständig.','Derselbe Text steht als Beschreibung der Abbildung.',
      {op:'easy-local',mode:'fig-alt',object:n.ref});
  }
  if(f.condition==='13-001'&&['/P','/Div'].includes(n.role)&&n.dict['/ActualText']===undefined)
    return action(f,n,box,'Was soll dieses Bild vermitteln?',
      'Die Grafik ist als gewöhnlicher Text gekennzeichnet.','Die Grafik ist als Abbildung mit Ihrer Beschreibung gekennzeichnet.',
      {op:'easy-local',mode:'fig-role',object:n.ref},'Beschreibung der Abbildung');
}
function uniqueLink(d,f) {
  const p=d.c.pages[f.page-1], c=d.c;
  const refs=p?.annotations.filter(r=>c.get(r)?.['/Subtype']==='/Link');
  if(!refs?.length)return null;
  const id=refs.find(r=>r===f.place.object||c.objects.some(o=>o.object===r&&o.node.ref===f.place.object));
  if(!id)return null;
  const obj=c.get(id), box=pageBox(p,c.get(obj['/Rect']));
  if(!box||f.place.box&&!rectOverlap(box,f.place.box)||((obj['/F']??0)&2)||
    c.pages.flatMap(x=>x.annotations).filter(r=>r===id).length!==1)return null;
  return {p,id,obj,box};
}
function linkFix(d,f) {
  const hit=uniqueLink(d,f);
  if(!hit||!noMap(d,'/Link'))return;
  const {p,id,obj,box}=hit,c=d.c;
  const existing=c.objects.filter(x=>x.object===id);
  if(existing.length===1){
    const n=existing[0].node;
    if(!['/P','/Span','/Div'].includes(n.role)||!safeNode(d,n)||n.children.length||n.objects.length!==1||n.marks.length>1||
       !readString(d,obj['/Contents']).trim())return;
    if(n.marks.length&&rectOverlap(n.box,c.get(obj['/Rect']))<rectSize(n.box)*.7)return;
    return action(f,{object:id,page:p.n},box,'Soll diese Stelle als Link gelesen werden?',
      'Der Link hängt an gewöhnlichem Text.','Der Link hat seine eigene Link-Kennzeichnung.',
      {op:'role',object:n.ref,role:'/Link'});
  }
  if(existing.length||!canBindAnnotation(d)||inbound(d,id)!==1||obj['/StructParent']!==undefined||
    !readString(d,obj['/Contents']).trim())return;
  const rect=c.get(obj['/Rect']);
  const dedicated=c.nodes.filter(n=>n.role==='/Link'&&n.page===p.n&&!n.objects.length&&n.marks.length===1&&
    n.items.length===1&&safeNode(d,n)&&rectOverlap(n.box,rect)>.75*rectSize(n.box)&&rectOverlap(n.box,rect)>.6*rectSize(rect));
  if(dedicated.length===1)return action(f,{object:id,page:p.n},box,'Gehört der Link zur markierten Linkbeschriftung?',
    'Der sichtbare Link ist nicht mit der Linkbeschriftung verbunden.','Link und Beschriftung sind miteinander verbunden.',
    {op:'easy-local',mode:'link-add',object:id,row:dedicated[0].ref,page:p.ref});
  if(dedicated.length)return;
  const command=c.get(obj['/A']), uri=readString(d,command?.['/URI']);
  if(command?.['/S']!=='/URI'||!/^https?:\/\/[^\s]+$/iu.test(uri))return;
  const matches=p.marks.filter(m=>{
    const [text,line]=m.events;
    return m.scope===p.ref&&!m.artifact&&m.children.length===0&&m.events.length<=2&&
      text?.kind==='text'&&!text.clipped&&text.text===uri&&(!line||line.kind==='path'&&line.paint==='S'&&!line.clipped&&
        line.box?.[1]===line.box?.[3]&&line.box?.[1]<text.box?.[1]&&text.box[1]-line.box[1]<4&&
        Math.abs(line.box[0]-text.box[0])<1&&Math.abs(line.box[2]-text.box[2])<1)&&
      rectOverlap(m.box,rect)>.8*rectSize(m.box)&&rectOverlap(m.box,rect)>.6*rectSize(rect);
  });
  if(matches.length!==1)return;
  const [m]=matches, n=m.node, key=c.get(p.ref)['/StructParents'], backlinks=c.get(c.parentTree.get(key));
  if(n?.role!=='/P'||!safeNode(d,n)||n.marks.length<2||n.items.length!==n.marks.length||
    n.items.at(-1)!==m||!Number.isInteger(m.mcid)||backlinks?.[m.mcid]!==n.ref)return;
  const kids=list(c.get(n.dict['/K'])), last=kids.at(-1);
  if(c.get(last)!==m.mcid&&c.get(last)?.['/MCID']!==m.mcid)return;
  return action(f,{object:id,page:p.n},box,'Gehört der Link zur sichtbaren Adresse am Absatzende?',
    'Die Adresse wird als Absatztext gelesen. Der Link hat keine Lesestelle.',
    'Die Adresse ist mit dem vorhandenen Link verbunden. Das Ziel bleibt gleich.',
    {op:'easy-local',mode:'link-split-tag',object:id,row:n.ref,page:p.ref,last,key,mcid:m.mcid});
}
export function localLinkCandidates(d) {
  if(!ordinaryTags(d))return [];
  const out=[];
  for(const p of d.c.pages)for(const r of p.annotations){
    const a=linkFix(d,{condition:'28-011',page:p.n,place:{object:r}});
    if(a)out.push(a);
  }
  return out;
}
export function localBefore(d,f) {
  if(f.condition!=='13-003'||!ordinaryTags(d))return null;
  const hit=locate(d,f);
  return hit&&captionTable(d,f,hit.n,hit.box)||null;
}
export function localAfter(d,f) {
  if(f.condition==='28-011')return ordinaryTags(d)?linkFix(d,f):null;
  if(!['14-001','14-003','01-006','15-001','15-002','15-003','13-001','13-005'].includes(f.condition)||!ordinaryTags(d))return null;
  const hit=locate(d,f);
  if(!hit?.box)return null;
  if(f.condition.startsWith('14-'))return narrowHeading(d,f,hit.n,hit.box);
  if(f.condition.startsWith('13-'))return figureText(d,f,hit.n,hit.box);
  return (f.condition==='01-006'&&hit.n.role==='/Table'?topScopes(d,f,hit.n,hit.box):null)??tableFix(d,f,hit.n,hit.box);
}
const kids=(d,o)=>list(d.c.get(o['/K'])).slice();
export function writeLocal(d,e,v,at,allocate) {
  const obj=at(e.object), n=d.c.nodes.find(x=>x.ref===e.object);
  if(e.mode==='caption'){
    const host=at(e.from), table=at(e.into), source=kids(d,host), next=kids(d,table);
    const i=source.indexOf(e.object);
    if(i<0)fail('Die Legende steht nicht mehr an der gezeigten Stelle.');
    source.splice(i,1);if(e.above)next.unshift(e.object);else next.push(e.object);
    host['/K']=source;table['/K']=next;obj['/P']=e.into;obj['/S']=roleFor(d,n,'/Caption');
  }else if(e.mode==='scope'){
    const attr=scopes[v??e.target];
    if(!attr)fail('Die Richtung für die Kopfzelle fehlt.');
    const values=e.entries.slice(), entry={...d.c.get(values[e.index]),'/O':'/Table','/Scope':attr};
    if(e.index<0)values.push(entry);else values[e.index]=entry;
    obj['/A']=e.wasArray||values.length>1?values:values[0];
    if(e.rename)obj['/S']=roleFor(d,n,'/TH');
  }else if(e.mode==='fig-alt'){
    obj['/Alt']=obj['/ActualText'];delete obj['/ActualText'];
  }else if(e.mode==='fig-role'){
    obj['/S']=roleFor(d,n,'/Figure');obj['/Alt']='u:'+v;
  }else if(e.mode==='link-add')linkAnnotation(d,e,at,allocate,null);
  else if(e.mode==='link-split-tag'){
    const host=at(e.row), items=kids(d,host);
    if(items.at(-1)!==e.last&&!dict(e.last))fail('Das markierte Linkstück hat sich verändert.');
    const link=allocate({'/Type':'/StructElem','/S':'/Link','/P':e.row,'/Pg':e.page,'/K':e.last});
    items[items.length-1]=link;host['/K']=items;
    linkAnnotation(d,{...e,row:link},at,allocate,null,{key:e.key,mcid:e.mcid,from:e.row,to:link});
  }else fail('Unbekannte Lesestrukturänderung.');
}
export function localPagePreflight(d,expected,selected) {
  const [a]=selected.find(([a])=>a.edit.op==='easy-local'&&['link-add','link-split-tag'].includes(a.edit.mode))??[];
  if(!a)return expected;
  const k='obj:'+a.edit.object, value={...expected[k].value};
  if(d.c.get(a.edit.object)?.['/Subtype']!=='/Link')fail('Die Stelle ist kein Link.');
  delete value['/StructParent'];
  return {...expected,[k]:{value}};
}
