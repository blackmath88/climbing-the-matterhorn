import {headingLevel, isolated, locate, nodeText} from './finding-repairs.mjs';
import {fail, list} from './pdf.mjs';
import {bound as bulletBoundary} from './page-list.mjs';
import {outline, outside, overlap, parentEntry, picture, ready, writeBacklinks} from './page-repairs.mjs';

const blocks=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const bullet=/^(?:[•◦▪‣–-]|\(?[1-9]\d{0,6}[.)])(?=\s|$)/u;
const number=/^(\()?([1-9]\d{0,6})([.)])$/u;
const shape=n=>n.dict['/ActualText']===undefined&&n.dict['/Alt']===undefined&&n.dict['/Lang']===undefined;
const height=b=>b[3]-b[1];
const width=b=>b[2]-b[0];
const horizontal=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0]);
const top=(a,b)=>a[1]>=b[3]-.03*Math.min(height(a),height(b));
const safeText=(n,page)=>n.page===page&&!n.objects.length&&n.marks.length===n.items.length&&
  n.marks.length>0&&n.marks.every(m=>!m.artifact&&!m.children.length&&m.page===page&&m.events.length&&
    m.events.every(e=>e.kind==='text'&&!e.clipped&&!e.invisible&&e.text));
const kids=(d,n)=>list(d.c.get(n.dict['/K']));
const union=bs=>[Math.min(...bs.map(b=>b[0])),Math.min(...bs.map(b=>b[1])),
  Math.max(...bs.map(b=>b[2])),Math.max(...bs.map(b=>b[3]))];
const matchesMark=(d,k,m,p)=>{
  const a=d.c.get(k);
  return a===m.mcid||a?.['/MCID']===m.mcid&&a['/Stm']===undefined&&(a['/Pg']===undefined||a['/Pg']===p.ref);
};
function safeLabel(label,peer,side){
  if(!peer||peer.role!=='/LI'||peer.items.length!==2||peer.children[0]?.role!=='/Lbl'||peer.children[1]?.role!=='/LBody')
    return false;
  const other=nodeText(peer.children[0]), a=label.match(number),b=other.match(number);
  return a&&b?a[1]===b[1]&&a[3]===b[3]&&Number(b[2])-Number(a[2])===side:
    !a&&!b&&other===label;
}
function listRepair(d,f,hit){
  const p=d.c.pages[f.page-1], base=hit.n;
  const merged=f.condition==='09-005';
  const body=merged?base:base.role==='/LI'&&base.children.length===1?base.children[0]:base;
  const li=merged?body:body.parent, container=merged?body.parent:li?.parent;
  if(!p||!body||li?.role!==(merged?'/P':'/LI')||body.role!==(merged?'/P':'/LBody')||
     container?.role!=='/L'||!isolated(d,li)||!isolated(d,body)||!shape(body)||
     !safeText(body,f.page)||!merged&&(li.items.length!==1||li.children[0]!==body)||
     ['/LI','/Lbl','/LBody'].some(role=>Object.hasOwn(d.c.get(d.c.root['/RoleMap'])??{},role)))return null;
  const label=bullet.exec(nodeText(body))?.[0], index=container.children.indexOf(li);
  const peers=[[-1,container.children[index-1]],[1,container.children[index+1]]]
    .filter(([,n])=>n?.role==='/LI'&&n.page===f.page);
  if(!label||index<0||!peers.length||peers.some(([side,n])=>!safeLabel(label,n,side)))return null;
  const [m]=body.marks, slots=kids(d,body);
  if(m.scope!==p.ref||!Number.isSafeInteger(m.mcid)||Object.keys(m.props??{}).length!==1||
     slots.length!==body.items.length||!matchesMark(d,slots[0],m,p))return null;
  let slot;
  try {slot=parentEntry(d,p.ref);}catch{return null;}
  if(slot.backlinks[m.mcid]!==body.ref)return null;
  const separate=body.marks.length>1&&nodeText({items:[m]})===label;
  let target=null;
  if(!separate)try {target=bulletBoundary(d,m,label);}catch{return null;}
  if(!separate&&!target||merged&&Object.keys(body.dict).some(k=>!['/Type','/P','/Pg','/S','/K'].includes(k)))return null;
  const box=picture(p,base.box);
  return outline(d,f,{object:base.ref,box,area:'breiten-listenzeichen:'+body.ref,
    title:'Gehört «'+label+'» als Listenzeichen vor diesen Text?',
    before:'Zeichen und Inhalt stehen ohne getrennte Kennzeichnung im selben Listenpunkt.',
    after:'Das Listenzeichen steht getrennt vor dem Text. Die übrigen Einträge bleiben unverändert.',
    change:'Wortlaut, Einzüge und sichtbare Seitenbefehle bleiben gleich.',
    edit:{op:'page-wide-list-item',object:base.ref,li:li.ref,body:body.ref,merged,mcid:m.mcid,page:p.ref,target,
      slot:{tree:slot.tree,key:slot.key,index:slot.index}}});
}

export function stageWideItem(d,raw,e,{get,allocate,enqueue,nextId,editedNodes}){
  for(const key of new Set([e.li,e.body])){
    if(editedNodes.has(key))fail('Zwei Freigaben ändern denselben Listenpunkt.');
    editedNodes.add(key);
  }
  const li=get(e.li), body=get(e.body), rest=[...list(get(body['/K']))];
  const m=d.c.nodes.find(n=>n.ref===e.body)?.marks[0], page=d.c.pages.find(p=>p.ref===e.page);
  if(!li||!body||!m||m.mcid!==e.mcid||!page||!matchesMark(d,rest[0],m,page))
    fail('Die Kennzeichnung des Listenpunkts hat sich geändert.');
  const base={'/Type':'/StructElem','/Pg':e.page,'/P':e.li};
  const old=rest.shift(), label=allocate({...base,'/S':'/Lbl','/K':old});
  let bodyRef=e.body;
  if(e.merged){
    bodyRef=allocate({...base,'/S':'/LBody','/K':rest});
    li['/S']='/LI';
  }
  li['/K']=[label,bodyRef];
  writeBacklinks(d,raw,e.slot,links=>{
    if(links[e.mcid]!==e.body)fail('Die Zuordnung des Listenzeichens hat sich geändert.');
    links[e.mcid]=label;
    if(e.merged)for(const m of d.c.nodes.find(n=>n.ref===e.body).marks.slice(1)){
      if(m.scope!==e.page||links[m.mcid]!==e.body)fail('Eine weitere Markierung gehört nicht eindeutig zum Listenpunkt.');
      links[m.mcid]=bodyRef;
    }
    if(e.target){
      const newId=nextId(links,e.page);links[newId]=bodyRef;
      const right=d.c.get(old);
      rest.unshift(right===e.mcid?newId:{...right,'/MCID':newId});
      const t=e.target;
      enqueue(t,{kind:'split',at:t.at,before:t.before,text:t.text,reframe:t.reframe,
        left:{tag:'/Lbl',props:{'/MCID':e.mcid}},right:{tag:'/LBody',props:{'/MCID':newId}}});
    }
  });
  if(!rest.length)fail('Für den Listenpunkt bleibt kein Text übrig.');
  get(bodyRef)['/K']=rest;
}

function figureAndCaption(d,f,n,p,g,caption,measured,box){
  if(p.children.length!==2||caption.page!==f.page||!caption.box||!isolated(d,caption)||
     !safeText(caption,f.page)||!isolated(d,n)||p.items.length!==p.children.length+p.marks.length)return null;
  const ordered=p.children, a=ordered[0].box,b=ordered[1].box, gap=a[1]-b[3];
  if(gap<0||gap>2*height(caption.box)||horizontal(a,b)<.65*Math.min(width(a),width(b)))return null;
  const pair=union([a,b]), kids=g.children;
  if(overlap(pair,measured)||kids.some(k=>k.role==='/Caption'&&k.page===f.page&&k.box&&
     horizontal(k.box,n.box)>.65*Math.min(width(k.box),width(n.box))&&
     Math.min(Math.abs(k.box[1]-n.box[3]),Math.abs(n.box[1]-k.box[3]))<2*height(k.box)))return null;
  const shown=k=>k===p?measured:k.box;
  const witness=(k,pre)=>k.page===f.page&&shown(k)&&horizontal(shown(k),pair)>=.55*Math.min(width(shown(k)),width(pair))&&
    (pre?top(shown(k),pair):top(pair,shown(k)));
  const slots=[];
  for(let i=0;i<=kids.length;i++){
    const first=kids[i-1], next=kids[i];
    if(first&&first.page>f.page||next&&next.page<f.page)continue;
    if(![first&&witness(first,true),next&&witness(next,false)].some(Boolean))continue;
    if(kids.every((k,j)=>k.page!==f.page||witness(k,j<i)))slots.push(i);
  }
  if(slots.length!==1)return slots.length?outside('Mehr als eine Lesestelle passt zu Abbildung und Legende.'):null;
  return outline(d,f,{object:n.ref,box,area:'bildpaar-aus-überschrift:'+n.ref,
    title:'Gehören Abbildung und Legende zusammen ausserhalb der Überschrift?',
    before:'Beide stehen innerhalb der Überschrift. Legende: «'+nodeText(caption).slice(0,100)+'».',
    after:'Abbildung und Legende bleiben zusammen an ihrer eindeutigen Lesestelle.',
    change:'Nur die Leseposition ändert sich. Die Seite bleibt sichtbar gleich.',
    edit:{op:'grid-placement',object:n.ref,mode:'figure-pair',from:p.ref,into:g.ref,index:slots[0],parts:ordered.map(k=>k.ref)}});
}
export function writeWideFigurePair(d,e,at){
  const source=at(e.from), into=at(e.into), a=[...list(d.c.get(source['/K']))], b=[...list(d.c.get(into['/K']))];
  if(e.parts.length!==2||!e.parts.every(r=>a.filter(k=>k===r).length===1&&!b.includes(r))||
     e.index<0||e.index>b.length)fail('Die Lesestelle von Abbildung und Legende hat sich geändert.');
  const kept=a.filter(k=>!e.parts.includes(k));
  source['/K']=kept.length===1?kept[0]:kept;
  b.splice(e.index,0,...e.parts);into['/K']=b;
  for(const r of e.parts)at(r)['/P']=e.into;
}

function figureRepair(d,f,hit){
  const {n,box}=hit,p=n.parent,g=p?.parent;
  if(n.role!=='/Figure'||!headingLevel(p?.role)||!blocks.has(g?.role)||!shape(p)||p.page!==f.page||
     !isolated(d,p)||!isolated(d,g)||!n.box||!p.marks.length||g.items.length!==g.children.length||
     !p.marks.every(m=>!m.artifact&&m.events.every(e=>e.kind==='text'&&!e.clipped))||
     !p.children.every(k=>k===n||['/Span','/Caption'].includes(k.role)))return null;
  const headingBoxes=p.marks.map(m=>m.box).filter(Boolean);
  if(!headingBoxes.length)return null;
  const measured=union(headingBoxes);
  if(overlap(n.box,measured))return null;
  const host=kids(d,g), slot=host.indexOf(p.ref);
  if(slot<0||host.length!==g.children.length||host.some((r,i)=>r!==g.children[i].ref))return null;
  const inside=p.children.filter(k=>k.role==='/Caption');
  if(inside.length)return inside.length===1?figureAndCaption(d,f,n,p,g,inside[0],measured,box):null;
  const caption=[];
  for(const [i,k] of g.children.entries()){
    if(k.role!=='/Caption'||k.page!==f.page||!k.box||!isolated(d,k))continue;
    if(horizontal(n.box,k.box)<.65*Math.min(width(n.box),width(k.box)))continue;
    if(k.box[1]>=n.box[3]&&k.box[1]-n.box[3]<=1.5*height(k.box))caption.push(i+1);
    if(n.box[1]>=k.box[3]&&n.box[1]-k.box[3]<=1.5*height(k.box))caption.push(i);
  }
  if(caption.length>1)return outside('Zu dieser Abbildung passen mehrere Legenden.');
  const shown=k=>k===p?measured:k?.page===f.page?k.box:null;
  const fit=a=>a&&horizontal(a,n.box)>=.55*Math.min(width(a),width(n.box));
  const byPosition=[];
  if(!caption.length)for(const i of [slot,slot+1]){
    const a=shown(g.children[i-1]),b=shown(g.children[i]);
    if((!a||fit(a)&&top(a,n.box))&&(!b||fit(b)&&top(n.box,b))&&(a||b))byPosition.push(i);
  }
  const to=caption.length?caption:byPosition;
  if(to.length!==1)return null;
  return outline(d,f,{object:n.ref,box,area:'bild-aus-überschrift:'+n.ref,
    title:'Soll die Abbildung unabhängig von der Überschrift gelesen werden?',
    before:'Die Abbildung liegt innerhalb der Überschrift «'+nodeText(p).slice(0,100)+'».',
    after:caption.length?'Die Abbildung steht bei ihrer sichtbaren Legende.':'Die Abbildung steht als eigener Nachbar neben der Überschrift.',
    change:'Nur die Leseposition ändert sich. Die Seite bleibt sichtbar gleich.',
    edit:{op:'grid-placement',object:n.ref,mode:'move',from:p.ref,into:g.ref,index:to[0]}});
}
export function proposeWideNesting(d,f){
  if(!['09-002','09-005','01-006'].includes(f.condition)||!ready(d)||!f.page||!f.place.object)return null;
  const hit=locate(d,f);
  if(!hit?.box)return null;
  return f.condition==='09-002'?figureRepair(d,f,hit):listRepair(d,f,hit);
}
export function wideListFindings(d){
  if(!ready(d))return [];
  return d.c.nodes.flatMap(n=>{
    if(!n.page||!n.ref||!n.box||!n.parent||!n.marks.length)return [];
    const condition=n.role==='/P'&&n.parent.role==='/L'?'09-005':
      n.role==='/LBody'&&n.parent.role==='/LI'&&n.parent.items.length===1&&n.parent.parent?.role==='/L'?'01-006':null;
    if(!condition||!bullet.test(nodeText(n)))return [];
    const box=picture(d.c.pages[n.page-1],n.box);
    if(!box)return [];
    const f={id:'breiten-listenzelle:'+n.ref,condition,page:n.page,place:{object:n.ref,anchor:'',box},
      label:'Listenzeichen und Listentext',meaning:'Das Listenzeichen fehlt in der Lesestruktur.',
      evidence:['Der sichtbare Eintrag beginnt mit demselben Zeichen wie seine Nachbarn oder setzt ihre Nummerierung fort.']};
    return listRepair(d,f,{n,box})?.edit?[f]:[];
  });
}
