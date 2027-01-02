import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {isolated, locate, nodeText} from './finding-repairs.mjs';
import {dict, fail, list} from './pdf.mjs';
import {outline, outside, picture, ready} from './page-repairs.mjs';
import {tableGrid} from './page-table.mjs';

const groups=new Set(['/THead','/TBody','/TFoot']);
const tableOf=n=>groups.has(n?.role)?n.parent:n;
const own=(d,n)=>n?.ref&&isolated(d,n);
const within=(a,l,b,m)=>b<=a&&a+l<=b+m;
const intersects=(a,l,b,m)=>a<b+m&&b<a+l;
const exactKids=n=>n.items.length===n.children.length&&n.children.every((x,i)=>n.items[i]===x);
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const str=(d,x)=>pdfString(d.c.get(x));
const text=n=>nodeText(n).slice(0,120);

function headers(d,f,n,box) {
  const no=()=>outside('Prüfen Sie im Ausgangsprogramm das Zellraster, die Kopfbereiche und die Kennungen. Diese Zuordnung ist nicht eindeutig.');
  if(n.role!=='/TD'||n.parent?.role!=='/TR')return no();
  const g=tableGrid(d,tableOf(n.parent.parent)), target=g?.cells.find(x=>x.n===n);
  if(!target||target.a.table['/Headers']!==undefined||
     !g.cells.some(c=>c.cs>1||c.rs>1))return no();
  const heads=g.cells.filter(c=>c.n.role==='/TH'), directions=new Map();
  for(const h of heads){
    let scope=d.c.get(h.a.table['/Scope']);
    if(scope===undefined){
      const row=g.cells.filter(x=>x.r===h.r);
      if(h.group==='/THead'&&row.every(x=>x.n.role==='/TH'))scope='/Column';
      else if(h.group==='/TBody'&&h.c===0&&row.some(x=>x.n.role==='/TD'))scope='/Row';
    }
    if(!['/Row','/Column','/Both'].includes(scope)||h.n.page!==f.page||!text(h.n))return no();
    directions.set(h,scope);
  }
  if(!heads.length)return no();
  const idOf=h=>str(d,h.n.dict['/ID']);
  const existing=new Map(), reserved=new Set();
  for(const k of d.c.nodes){
    if(k.dict['/ID']===undefined)continue;
    const raw=d.c.get(k.dict['/ID']), id=str(d,raw);
    if(!id||reserved.has(id))return no();
    reserved.add(id);existing.set(id,[raw,k.ref]);
  }
  const related=c=>{
    const rows=[],cols=[];
    for(const h of heads){
      const dir=directions.get(h);
      if(dir!=='/Column'&&h.c+h.cs<=c.c&&intersects(h.r,h.rs,c.r,c.rs)){
        if(!within(c.r,c.rs,h.r,h.rs))return null;
        rows.push(h);
      }
      if(dir!=='/Row'&&h.r+h.rs<=c.r&&intersects(h.c,h.cs,c.c,c.cs)){
        if(!within(c.c,c.cs,h.c,h.cs))return null;
        cols.push(h);
      }
    }
    if(!cols.length)return null;
    return [...rows,...cols];
  };
  let wanted=related(target);
  if(!wanted?.length)return no();
  const permutations=[];
  let corroborated=false;
  for(const c of g.cells.filter(c=>c!==target&&c.n.role==='/TD'&&c.a.table['/Headers']!==undefined)){
    const evidence=d.c.get(c.a.table['/Headers']), inferred=related(c);
    if(!Array.isArray(evidence)||!inferred)return no();
    const observed=evidence.map(x=>str(d,x)), predicted=inferred.map(idOf);
    if(!same([...observed].sort(),[...predicted].sort())||new Set(observed).size!==observed.length)return no();
    if(same(inferred.map(h=>directions.get(h)),wanted.map(h=>directions.get(h))))
      permutations.push(observed.map(id=>predicted.indexOf(id)));
    corroborated=true;
  }
  if(permutations.some(order=>!same(order,permutations[0])))return no();
  if(permutations.length)wanted=permutations[0].map(i=>wanted[i]);
  if(!corroborated&&!wanted.some(h=>h.rs>1||h.cs>1))return no();
  const assign=[], values=[];
  for(const h of wanted){
    const old=idOf(h);
    if(old){values.push(existing.get(old)[0]);continue;}
    if(h.n.dict['/ID']!==undefined||!own(d,h.n))return no();
    const base='Tabellenkopf-'+(h.r+1)+'-'+(h.c+1);
    let id=base, i=1;
    while(reserved.has(id))id=base+'-'+(++i);
    reserved.add(id);
    const raw='u:'+id;
    values.push(raw);assign.push([h.n.ref,raw]);existing.set(id,[raw,h.n.ref]);
  }
  // Only rebuild a new flat name tree when every key can be sorted as ASCII bytes.
  const root=d.c.catalog['/StructTreeRoot'];
  let names=null;
  if(assign.length){
    if([...existing].some(([id,[raw,r]])=>!/^[ -~]+$/.test(id)||raw!=='u:'+id||!r))return no();
    const old=d.c.get(d.c.root['/IDTree']);
    if(old!==undefined){
      if(!dict(old)||Object.keys(old).some(k=>!['/Names','/Limits'].includes(k)))return no();
      const pairs=d.c.get(old['/Names']), limits=d.c.get(old['/Limits']);
      if(!Array.isArray(pairs)||pairs.length%2||
        (limits!==undefined&&(!Array.isArray(limits)||!same(limits,[pairs[0],pairs.at(-2)]))))return no();
      const seen=new Set();
      for(let i=0;i<pairs.length;i+=2){
        const id=str(d,pairs[i]), entry=existing.get(id);
        if(!entry||entry[1]!==pairs[i+1]||seen.has(id))return no();
        seen.add(id);
      }
    }
    names=[...existing].sort(([a],[b])=>a<b?-1:a>b?1:0).flatMap(([,pair])=>pair);
  }
  const a=target.a, attrs=[...a.entries], next={...a.table,'/O':'/Table','/Headers':values};
  if(a.owner<0)attrs.push(next);else attrs[a.owner]=next;
  return outline(d,f,{object:n.ref,box,area:'zelle:'+n.ref,title:'Gehören diese Köpfe zur Zelle «'+text(n)+'»?',
    before:'Die Zelle nennt ihre Tabellenköpfe nicht.',after:wanted.map(h=>'«'+text(h.n)+'»').join(', ')+'.',
    edit:{op:'grid-table',object:n.ref,mode:'headers',attrs:a.wasArray||attrs.length!==1?attrs:attrs[0],assign,root,names},
    change:'Nur die Verknüpfungen zu den Tabellenköpfen ändern sich.'});
}

function orphan(d,f,n,box){
  const no=()=>outside('Ordnen Sie die Zelle im Ausgangsprogramm ihrer Zeile zu. Hier lässt sich keine einzelne passende Zeile nachweisen.');
  const host=n.parent, table=tableOf(host);
  if(n.role!=='/TD'||!['/Table','/TBody'].includes(host?.role)||table?.role!=='/Table'||
     !own(d,host)||!own(d,table)||!exactKids(host)||!exactKids(table))return null;
  const sections=table.children.filter(k=>k!==n);
  if(host.children.filter(k=>k.role==='/TD'||k.role==='/TH').length!==1)return no();
  const rows=(host.role==='/TBody'?host.children:sections.flatMap(k=>groups.has(k.role)?k.children:[k]))
    .filter(r=>r.role==='/TR'&&exactKids(r)&&r.page===f.page&&r.children.length&&own(d,r));
  const hit=[];
  for(const row of rows){
    if(!row.children.every(k=>k.box&&k.page===f.page))continue;
    // Every existing cell must share the orphan's line and leave a single horizontal slot.
    let left=0;
    const fit=row.children.every(k=>{
      if(Math.min(k.box[3],n.box[3])<=Math.max(k.box[1],n.box[1]))return false;
      if(k.box[2]<=n.box[0]){left++;return true;}
      return n.box[2]<=k.box[0];
    });
    if(!fit||row.children.slice(0,left).some(k=>k.box[2]>n.box[0]))continue;
    const clone=x=>{
      const children=x.children.filter(k=>k!==n).map(k=>(k===row||groups.has(k.role))?clone(k):k);
      if(x===row)children.splice(left,0,n);
      return {...x,children,items:children};
    };
    const grid=tableGrid(d,clone(table));
    if(grid)hit.push([row,left]);
  }
  if(hit.length!==1)return no();
  const [[row,index]]=hit;
  return outline(d,f,{object:n.ref,box,area:'zelle:'+n.ref,title:'Gehört «'+text(n)+'» in diese Zeile?',
    before:'Die Zelle steht ausserhalb ihrer Zeile.',after:'Zeile mit '+row.children.map(k=>'«'+text(k)+'»').join(', ')+'.',
    edit:{op:'grid-table',object:n.ref,mode:'move',from:host.ref,into:row.ref,index},
    change:'Die Zelle erhält ihren Platz in der Lesestruktur. Die sichtbare Tabelle bleibt gleich.'});
}

export function proposeGridTable(d,f){
  if(!['15-005','09-004'].includes(f.condition)||!ready(d))return null;
  const hit=locate(d,f);
  if(!hit?.box||!hit.n.box)return null;
  return f.condition==='15-005'?headers(d,f,hit.n,hit.box):orphan(d,f,hit.n,hit.box);
}
export function writeGridTable(d,e,at){
  const n=at(e.object);
  if(e.mode==='headers'){
    n['/A']=e.attrs;
    for(const [r,id] of e.assign)at(r)['/ID']=id;
    if(e.names)at(e.root)['/IDTree']={'/Names':e.names};
  }else if(e.mode==='move'){
    const from=at(e.from), into=at(e.into);
    const source=list(d.c.get(from['/K'])).slice(), dest=list(d.c.get(into['/K'])).slice();
    const i=source.indexOf(e.object);
    if(i<0||dest.includes(e.object)||e.index>dest.length)fail('Die Tabellenzeile hat sich geändert.');
    source.splice(i,1);dest.splice(e.index,0,e.object);
    from['/K']=source;into['/K']=dest;n['/P']=e.into;
  }else fail('Unbekannte Tabellenänderung.');
}
