import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {locate, nodeText} from './finding-repairs.mjs';
import {outline, ready} from './page-repairs.mjs';
import {tableGrid} from './page-table.mjs';

const section=new Set(['/THead','/TBody','/TFoot']);
const tableOf=n=>section.has(n?.parent?.parent?.role)?n.parent.parent.parent:n?.parent?.parent;
const text=(d,x)=>pdfString(d.c.get(x));
const within=(lo,size,start,len)=>lo>=start&&lo+size<=start+len;
const overlap=(lo,size,start,len)=>lo<start+len&&start<lo+size;
const touches=(h,c,axis)=>axis==='/Row'?h.c+h.cs<=c.c&&overlap(c.r,c.rs,h.r,h.rs):
  h.r+h.rs<=c.r&&overlap(c.c,c.cs,h.c,h.cs);
const covers=(h,c,axis)=>touches(h,c,axis)&&(axis==='/Row'?within(c.r,c.rs,h.r,h.rs):
  within(c.c,c.cs,h.c,h.cs));
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const scope=(d,c)=>d.c.get(c.a.table['/Scope']);
const readHeaders=(d,c)=>d.c.get(c.a.table['/Headers']);
const ids=(d,g)=>{
  const counts=new Map();
  for(const n of d.c.nodes){
    const id=text(d,n.dict['/ID']);
    if(id)counts.set(id,(counts.get(id)??0)+1);
  }
  const map=new Map();
  for(const h of g.cells){
    const raw=d.c.get(h.n.dict['/ID']), id=text(d,raw);
    if(id&&counts.get(id)===1)map.set(id,{h,raw});
  }
  return map;
};
const label=(c)=>'«'+nodeText(c.n).slice(0,100)+'»';
function uses(d,g,h){
  const id=text(d,h.n.dict['/ID']);
  return id?g.cells.filter(k=>k!==h&&Array.isArray(readHeaders(d,k))&&
    readHeaders(d,k).some(x=>text(d,x)===id)):[];
}
function axisFromUses(d,g,h){
  const refs=uses(d,g,h);
  if(!refs.length)return [];
  return ['/Row','/Column'].filter(axis=>refs.every(k=>covers(h,k,axis)));
}

function promote(d,f,g,c,base){
  if(c.n.role!=='/TD'||Object.hasOwn(d.c.get(d.c.root['/RoleMap'])??{},'/TH'))return null;
  const axis=f.condition==='15-001'?'/Row':'/Column', known=scope(d,c);
  if(known!==undefined&&known!==axis)return null;
  const column=axis==='/Column';
  const sameTrack=g.cells.filter(h=>h.n.role==='/TH'&&
    (column?h.r===c.r:h.c===c.c&&h.r!==c.r));
  const potential=g.cells.filter(k=>k!==c&&covers(c,k,axis)&&(column||k.n.role==='/TD'));
  if(!potential.length||!nodeText(c.n))return null;
  const explicit=uses(d,g,c), map=ids(d,g);
  const key=text(d,c.n.dict['/ID']);
  const linked=key&&map.get(key)?.h===c&&explicit.length&&same(axisFromUses(d,g,c),[axis]);
  // A scope preserved on a TD belongs only to a plausible header position.
  // Without a scope, matching existing Headers links are stronger than style.
  const fitsPlace=column?c.group==='/THead'||c.r<g.headRows||sameTrack.length>0&&
    sameTrack.every(h=>h.group===c.group&&scope(d,h)!=='/Row') :
    c.c===0||sameTrack.some(h=>scope(d,h)==='/Row');
  if(!fitsPlace||!linked&&!(known===axis&&sameTrack.some(h=>scope(d,h)===axis)))return null;
  let edit={op:'role',object:c.n.ref,role:'/TH'};
  if(!column&&!known&&readHeaders(d,c)===undefined&&sameTrack.length&&sameTrack.every(h=>scope(d,h)===axis)){
    const a=c.a;
    edit={op:'easy-local',mode:'scope',object:c.n.ref,rename:true,target:'Zeile',
      entries:a.entries,index:a.owner,wasArray:a.wasArray};
  }
  return outline(d,f,{...base,title:'Ist '+label(c)+' ein '+(column?'Spaltenkopf':'Zeilenkopf')+'?',
    before:'Die Stelle ist als Datenzelle gekennzeichnet.',after:'Die Stelle wird als Tabellenkopf gelesen.',
    edit,change:'Die sichtbare Zelle, bestehende Bezüge und verbundene Felder bleiben erhalten.'});
}

function associations(d,f,g,target,base){
  if(target.n.role!=='/TD'||readHeaders(d,target)!==undefined)return null;
  const map=ids(d,g), known=new Map();
  for(const h of g.cells.filter(k=>k.n.role==='/TH')){
    const v=scope(d,h);
    const mode=v==='/Both'?['/Row','/Column']:['/Row','/Column'].includes(v)?[v]:
      v===undefined?axisFromUses(d,g,h):[];
    const key=text(d,h.n.dict['/ID']);
    if(mode.length&&map.get(key)?.h===h)known.set(h,{mode,key,raw:map.get(key).raw});
  }
  const profile=c=>{
    const result=[];
    for(const h of g.cells.filter(k=>k.n.role==='/TH')){
      const m=known.get(h);
      if(!m){
        const above=covers(h,c,'/Column')&&h.r<g.headRows;
        const left=covers(h,c,'/Row')&&h.c===0&&h.r===c.r;
        if(above||left)return null;
        continue;
      }
      const related=m.mode.filter(axis=>touches(h,c,axis));
      if(related.some(axis=>!covers(h,c,axis))||related.length>1)return null;
      if(related.length)result.push({...m,h,axis:related[0]});
    }
    return result.sort((a,b)=>a.axis===b.axis?(a.axis==='/Row'?a.h.c-b.h.c:a.h.r-b.h.r):
      a.axis==='/Row'?-1:1);
  };
  const intended=profile(target);
  if(!intended?.length||!intended.some(k=>k.axis==='/Column'))return null;
  const pattern=p=>p.map(x=>x.axis);
  const witnesses=[];
  for(const other of g.cells){
    if(other===target||other.n.role!=='/TD'||other.n.page!==target.n.page)continue;
    const refs=readHeaders(d,other);
    if(!Array.isArray(refs)||!refs.length)continue;
    const modeled=profile(other);
    if(!modeled||!same(pattern(modeled),pattern(intended)))continue;
    const observed=refs.map(v=>text(d,v)), order=observed.map(id=>modeled.findIndex(h=>h.key===id));
    if(order.includes(-1)||new Set(order).size!==order.length)return null;
    const shared=modeled.some(k=>intended.some(h=>h.key===k.key));
    witnesses.push({order,shared});
  }
  if(!witnesses.some(w=>w.shared)||witnesses.some(w=>!same(w.order,witnesses[0].order)))return null;
  const chosen=witnesses[0].order.map(i=>intended[i]);
  if(!chosen.some(k=>k.axis==='/Column'))return null;
  const a=target.a, attrs=[...a.entries], next={...a.table,'/O':'/Table','/Headers':chosen.map(k=>k.raw)};
  if(a.owner<0)attrs.push(next);else attrs[a.owner]=next;
  return outline(d,f,{...base,title:'Gehören diese Tabellenköpfe zu '+label(target)+'?',
    before:'Die einzelne Datenzelle hat keine Verknüpfungen zu ihren Köpfen.',
    after:chosen.map(k=>label(k.h)).join(', ')+'.',
    edit:{op:'grid-table',object:target.n.ref,mode:'headers',attrs:a.wasArray||attrs.length!==1?attrs:attrs[0],assign:[]},
    change:'Nur die Kopfbezüge dieser Zelle werden ergänzt. Das Seitenbild bleibt gleich.'});
}

export function proposeWideHeaders(d,f){
  if(!['15-001','15-002','15-005'].includes(f.condition)||!ready(d)||!f.page)return null;
  const hit=locate(d,f), n=hit?.n,g=tableGrid(d,tableOf(n));
  const c=g?.cells.find(k=>k.n===n);
  if(!hit?.box||!c)return null;
  const base={object:n.ref,box:hit.box,area:'breiten-tabellenkopf:'+n.ref};
  return f.condition==='15-005'?associations(d,f,g,c,base):promote(d,f,g,c,base);
}
