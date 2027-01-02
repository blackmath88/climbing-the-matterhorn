import {isolated, locate, nodeText} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {fail} from './pdf.mjs';
import {outside, picture, ready} from './page-repairs.mjs';

const parents=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const blocks=new Set(['/Sect','/Div','/P']);
const images=new Set(['/Figure','/Caption']);
const exact=(d,n,page)=>n.page===page&&n.box&&n.ref&&isolated(d,n)&&n.marks.every(m=>m.page===page)&&
  n.objects.every(o=>o.page===page)&&n.children.every(k=>k.page===page&&onePage(k,page));
function onePage(n,page){
  return n.marks.every(m=>m.page===page)&&n.objects.every(o=>o.page===page)&&
    n.children.every(k=>k.page===page&&onePage(k,page));
}
const height=b=>b[3]-b[1], width=b=>b[2]-b[0];
const span=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0]);
const baseline=(a,b)=>Math.min(a[3],b[3])-Math.max(a[1],b[1]);
const union=boxes=>[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),
  Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
const preview=(d,n)=>nodeText(n).slice(0,105)||readString(d,n.dict['/Alt']).trim().slice(0,105);
const realBlock=(d,n,page)=>blocks.has(n?.role)&&exact(d,n,page)&&preview(d,n)&&
  (n.role!=='/P'||new Set(n.marks.flatMap(m=>m.events.filter(e=>e.kind==='text'&&e.box).map(e=>e.box[1]))).size>=2);
const formsColumns=group=>group.every((a,i)=>group.slice(i+1).every(b=>
  span(a.box,b.box)<=0&&baseline(a.box,b.box)>=.55*Math.min(height(a.box),height(b.box))))&&
  Math.min(...group.map(a=>a.box[3]))>Math.max(...group.map(a=>a.box[1]));
function columns(d,f,n,children,index){
  if(!realBlock(d,n,f.page))return null;
  const found=[];
  for(let first=Math.max(0,index-2);first<=index;first++){
    for(let length=2;length<=3;length++){
      const slice=children.slice(first,first+length);
      if(slice.length===length&&slice.includes(n)&&slice.every(k=>realBlock(d,k,f.page))&&formsColumns(slice))
        found.push({first,slice});
    }
  }
  const candidates=found.filter(k=>!found.some(a=>a.slice.length>k.slice.length&&k.slice.every(t=>a.slice.includes(t))));
  if(candidates.length!==1)return candidates.length?{ambiguous:true}:null;
  const [{first,slice}]=candidates;
  if(slice.every((a,i)=>i===0||slice[i-1].box[2]<=a.box[0]))return null;
  // A fourth possible column is a larger group, not a three-part choice.
  if([children[first-1],children[first+slice.length]].some(k=>realBlock(d,k,f.page)&&formsColumns([...slice,k])))
    return {ambiguous:true};
  return {first,slice,parts:slice.map(n=>[n]),names:slice.map(n=>'Spalte: '+preview(d,n))};
}
function captionNear(fig,legend){
  const a=fig.box,b=legend.box;
  if(span(a,b)<.65*Math.min(width(a),width(b)))return false;
  const gap=b[1]>=a[3]?b[1]-a[3]:a[1]>=b[3]?a[1]-b[3]:Infinity;
  return gap<1.6*height(b);
}
function figures(d,f,n,children,index){
  if(!images.has(n.role))return null;
  const nearby=k=>images.has(k?.role)&&exact(d,k,f.page);
  let first=index,end=index+1;
  while(nearby(children[first-1]))first--;
  while(nearby(children[end]))end++;
  const slice=children.slice(first,end), figs=slice.filter(k=>k.role==='/Figure'), captions=slice.filter(k=>k.role==='/Caption');
  if(figs.length<2||figs.length>3||captions.length>figs.length)return null;
  const matches=new Map();
  for(const cap of captions){
    const near=figs.filter(a=>captionNear(a,cap));
    if(near.length!==1||matches.has(near[0]))return {ambiguous:true};
    matches.set(near[0],cap);
  }
  const groups=figs.map(fig=>{
    const cap=matches.get(fig);
    return cap?(cap.box[1]>=fig.box[3]?[cap,fig]:[fig,cap]):[fig];
  });
  const physical=figs.map((k,i)=>[k,i]).sort(([a],[b])=>b.box[3]-a.box[3]||a.box[0]-b.box[0]);
  // Keep the scope to vertically separated image groups. Horizontal reading
  // may need a different convention than this one-column stack.
  const boxes=physical.map(([,i])=>union(groups[i].map(n=>n.box)));
  if(boxes.some((b,i)=>i>0&&(baseline(boxes[i-1],b)>0||span(boxes[i-1],b)<=0)))return null;
  if(physical.every(([,id],i)=>id===i)&&groups.flat().every((q,i)=>q===slice[i]))return null;
  const names=figs.map(fig=>'Abbildung: '+(matches.get(fig)?preview(d,matches.get(fig)):preview(d,fig)));
  if(names.some(k=>k==='Abbildung: '))return null;
  return {first,slice,parts:groups,names,figs};
}

export function proposeWideOrder(d,f){
  if(f.condition!=='09-001'||!ready(d)||d.c.issues.length||!f.page||!f.place.object||!f.place.box)return null;
  const p=d.c.pages[f.page-1], hit=locate(d,f), n=hit?.n, parent=n?.parent;
  if(!parent||!parents.has(parent.role)||p.rotate%360!==0||!isolated(d,parent)||
     parent.items.length!==parent.children.length)return null;
  const ks=d.c.get(parent.dict['/K']), index=parent.children.indexOf(n);
  if(!Array.isArray(ks)||index<0||ks.length!==parent.children.length||ks.some((r,i)=>r!==parent.children[i].ref))return null;
  const group=figures(d,f,n,parent.children,index)??columns(d,f,n,parent.children,index);
  if(group?.ambiguous)return outside('Die Nachbarteile oder Legenden bilden keine eindeutige Gruppe.');
  if(!group||new Set(group.names).size!==group.parts.length)return null;
  const boxes=group.slice.map(k=>picture(p,k.box));
  if(boxes.some(b=>!b))return null;
  const {first,slice,parts,names,figs}=group;
  return {condition:f.condition,object:n.ref,page:n.page,box:union(boxes),anchor:'breiten-reihenfolge:'+parent.ref+':'+first,
    title:figs?'In welcher Reihenfolge sollen diese Abbildungen mit ihren Legenden gelesen werden?':'In welcher Reihenfolge sollen diese Spalten gelesen werden?',
    before:'Die Anordnung unten entspricht der aktuellen Folge der Hauptteile.',after:'Nur die Lesereihenfolge der gezeigten Teile ändert sich.',
    change:'Ordnen Sie die Teile und übernehmen Sie die Reihenfolge ausdrücklich. Eine Legende bleibt bei ihrer Abbildung.',
    certainty:'Die Stellen sind im Seitenbild bestimmt. Die Lesereihenfolge entscheiden Sie.',
    order:names,orderFirst:parts.length===2,ask:null,kind:'clear',
    edit:{op:'order',wide:true,object:parent.ref,refs:(figs??slice).map(k=>k.ref),first,
      source:slice.map(k=>k.ref),parts:parts.map(x=>x.map(k=>k.ref))}};
}
export function writeWideOrder(d,e,v,obj){
  const old=d.c.get(obj['/K']);
  if(!Array.isArray(old)||!e.source.every((r,i)=>old[e.first+i]===r)||
     !Array.isArray(v)||v.length!==e.parts.length||new Set(v).size!==v.length||
     v.some(i=>!Number.isInteger(i)||i<0||i>=e.parts.length)||v.every((i,j)=>i===j))
    fail('Die ausgewählte Folge passt nicht mehr zu den gezeigten Teilen.');
  const group=v.flatMap(i=>e.parts[i]);
  if(group.length!==e.source.length||new Set(group).size!==group.length||group.some(k=>!e.source.includes(k)))
    fail('Die neue Folge enthält nicht genau die gezeigten Teile.');
  obj['/K']=[...old.slice(0,e.first),...group,...old.slice(e.first+group.length)];
}
