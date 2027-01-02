import {isolated, locate, nodeText} from './finding-repairs.mjs';
import {list, ref} from './pdf.mjs';
import {outline, outside, ready} from './page-repairs.mjs';
import {tableGrid} from './page-table.mjs';

const spans=new Set(['/THead','/TBody','/TFoot']);
const cells=new Set(['/TD','/TH']);
const hosts=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const rect=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3];
const w=b=>b[2]-b[0],h=b=>b[3]-b[1];
const xShared=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0]);
const yShared=(a,b)=>Math.min(a[3],b[3])-Math.max(a[1],b[1]);
const leftAligned=(a,b)=>Math.abs(a[0]-b[0])<=Math.min(h(a),h(b))*.65;
const high=(a,b)=>a[1]>=b[3]-.08*Math.min(h(a),h(b));
const near=(a,b)=>high(a,b)&&a[1]-b[3]<=4*Math.min(h(a),h(b));
const parts=(d,n)=>list(d.c.get(n.dict['/K']));
const shape=(d,n)=>Boolean(n?.ref&&n.items.length===n.children.length&&parts(d,n).length===n.children.length&&
  parts(d,n).every((k,i)=>ref(k)&&k===n.children[i].ref)&&isolated(d,n));
const allPage=(n,page)=>n.page===page&&n.marks.every(m=>m.page===page)&&n.objects.every(o=>o.page===page)&&
  n.children.every(k=>allPage(k,page));
const bounded=(n,page)=>allPage(n,page)&&rect(n.box);
const firstLine=n=>{
  for(const item of n?.items??[]){
    const b=item.items?firstLine(item):item.events?.find(e=>e.kind==='text'&&!e.clipped&&rect(e.box))?.box;
    if(b)return b;
  }
};
const rowLine=(a,b)=>{
  const x=firstLine(a),y=firstLine(b);
  return x&&y&&yShared(x,y)>=.55*Math.min(h(x),h(y));
};
function rebuilt(table,source,dest,node,slot){
  function clone(n,parent){
    const k={...n,parent}, children=n.children.filter(x=>x!==node);
    if(n===dest)children.splice(slot,0,node);
    k.children=children.map(x=>spans.has(x.role)||x.role==='/TR'?clone(x,k):x);k.items=k.children;
    return k;
  }
  if(!(source===table||source===table.parent||table.children.includes(source)))return null;
  return clone(table,table.parent);
}
const tableRows=t=>t.children.flatMap(n=>spans.has(n.role)?n.children:[n]).filter(n=>n.role==='/TR');
function cellSlots(d,n,p,page){
  const table=spans.has(p.role)?p.parent:p;
  if(table?.role!=='/Table'||!shape(d,table)||!bounded(n,page)||!firstLine(n))return [];
  if(p.children.filter(k=>cells.has(k.role)).length!==1)return [];
  const proposals=[];
  for(const row of tableRows(table)){
    if(spans.has(p.role)&&row.parent!==p||!shape(d,row)||row.page!==page||!row.children.length||
       !row.children.every(k=>cells.has(k.role)&&bounded(k,page)))continue;
    const peers=row.children;
    if(!peers.some(k=>rowLine(k,n))||peers.some(k=>xShared(k.box,n.box)>0))continue;
    const index=peers.filter(k=>k.box[2]<=n.box[0]).length;
    if(peers.slice(0,index).some(k=>k.box[2]>n.box[0])||peers.slice(index).some(k=>k.box[0]<n.box[2]))continue;
    const grid=tableGrid(d,rebuilt(table,p,row,n,index));
    if(!grid)continue;
    const cell=grid.cells.find(k=>k.n===n);
    // At least one visible cell must support this row, including when another
    // cell was inherited through a row span. Competing rows are never ranked.
    if(!cell||!grid.cells.some(k=>k.r===cell.r&&k.n!==n&&rowLine(k.n,n)))continue;
    proposals.push({dest:row,index,label:'Zeile mit '+peers.map(k=>'«'+nodeText(k).slice(0,55)+'»').join(', ')});
  }
  return proposals;
}

function linePair(n){
  if(n?.role!=='/LI'||n.children.length!==2||n.items.length!==2||
     n.children[0].role!=='/Lbl'||n.children[1].role!=='/LBody')return null;
  const [a,b]=n.children, id=nodeText(a), x=firstLine(a),y=firstLine(b);
  return id&&x&&y&&x[2]<=y[0]&&yShared(x,y)>.4*Math.min(h(x),h(y))?{id,x,y}:null;
}
function sameList(a,b,direction){
  const x=linePair(a),y=linePair(b);
  if(!x||!y||!leftAligned(x.x,y.x)||!leftAligned(x.y,y.y))return false;
  const number=/^(\(?)(([1-9]\d{0,7}))([.)])$/u;
  const u=x.id.match(number),v=y.id.match(number);
  return u&&v?u[1]===v[1]&&u[4]===v[4]&&Number(v[2])-Number(u[2])===direction:
    /^[•◦▪‣–-]$/u.test(x.id)&&x.id===y.id;
}
function tocParts(n){
  const text=[];
  function visit(o){
    for(const k of o.items)if(k.items)visit(k);else if(k.events)
      text.push(...k.events.filter(e=>e.kind==='text'&&!e.clipped&&rect(e.box)&&e.text?.trim()));
  }
  visit(n);
  if(text.length<2||!/^\d{1,5}$/u.test(text.at(-1).text.trim()))return null;
  const x=text[0].box,y=text.at(-1).box;
  return y[0]>x[2]+.3*h(x)&&yShared(x,y)>.5*Math.min(h(x),h(y))?{x,y}:null;
}
function sameToc(a,b){
  const x=tocParts(a),y=tocParts(b);
  return x&&y&&leftAligned(x.x,y.x)&&Math.abs(x.y[2]-y.y[2])<.7*Math.min(h(x.y),h(y.y));
}
function rowMatches(row,target){
  const a=row.children,b=target.children;
  const align=(x,y)=>{
    const u=firstLine(x),v=firstLine(y);
    if(!u||!v||xShared(x.box,y.box)<=0)return false;
    const tol=.65*Math.min(h(u),h(v));
    return leftAligned(u,v)||Math.abs(u[2]-v[2])<=tol||Math.abs(u[0]+u[2]-v[0]-v[2])<=2*tol;
  };
  if(xShared(row.box,target.box)<.70*Math.min(w(row.box),w(target.box)))return false;
  if(a.length===b.length)return a.every((x,i)=>align(x,b[i]));
  // Spans can change the number of cells; require agreement at every
  // independently matched visual column and a rectangular rebuilt grid.
  const small=a.length<b.length?a:b,large=small===a?b:a;
  const hits=small.map(x=>large.filter(y=>align(x,y)));
  return hits.every(m=>m.length===1)&&new Set(hits.flat()).size===small.length;
}
function insertions(n,models,compatible,page){
  return Array.from({length:models.length+1},(_,i)=>i).filter(i=>{
    const prior=models[i-1],next=models[i], sized=peer=>peer&&bounded(peer,page);
    if((prior&&!sized(prior))||(next&&!sized(next)))return false;
    return !!(prior||next)&&(!prior||high(prior.box,n.box)&&compatible(n,prior,-1))&&
      (!next||high(n.box,next.box)&&compatible(n,next,1))&&
      ((prior&&near(prior.box,n.box))||(next&&near(n.box,next.box)));
  });
}
function blockSlots(d,n,source,page){
  const role={'/TR':'/Table','/LI':'/L','/TOCI':'/TOC'}[n.role];
  if(!role||!hosts.has(source.role)||!bounded(n,page))return [];
  const index=source.children.indexOf(n), out=[];
  for(const container of source.children.slice(Math.max(index-1,0),index+2)){
    if(container.role!==role||!shape(d,container))continue;
    const sets=n.role==='/TR'&&container.children.some(k=>spans.has(k.role))?
      container.children.filter(k=>spans.has(k.role)):[container];
    for(const dest of sets){
      if(!shape(d,dest))continue;
      const peer=dest.children.filter(k=>k.role===n.role);
      if(!peer.length||dest!==container&&peer.length!==dest.children.length)continue;
      if(n.role==='/TR'&&(!shape(d,n)||!n.children.every(k=>cells.has(k.role)&&bounded(k,page))))continue;
      const matches=n.role==='/LI'?sameList:n.role==='/TOCI'?sameToc:rowMatches;
      for(const i of insertions(n,peer,matches,page)){
        const index=i===peer.length?dest.children.indexOf(peer.at(-1))+1:dest.children.indexOf(peer[i]);
        if(n.role==='/TR'&&!tableGrid(d,rebuilt(container,source,dest,n,index)))continue;
        out.push({dest,index,label:'in die Gruppe mit «'+nodeText(peer[Math.min(i,peer.length-1)]).slice(0,70)+'»'});
      }
    }
  }
  return n.role==='/TR'&&out.length>1?rowGroups(d,n,out):out;
}

function rowGroups(d,n,options){
  const type=row=>{
    const scopes=row.children.map(k=>[k.role,d.c.get(
      d.c.attributes(k).find(a=>d.c.get(a['/O'])==='/Table')?.['/Scope'])]);
    if(scopes.length&&scopes.every(([r,s])=>r==='/TH'&&s==='/Column'))return '/THead';
    if(scopes.some(([r])=>r==='/TD')&&scopes.every(([r,s])=>r==='/TD'&&s===undefined||r==='/TH'&&s==='/Row'))
      return '/TBody';
    return null;
  };
  const expected=type(n), other=expected==='/THead'?'/TBody':'/THead';
  if(!expected||options.some(({dest})=>![expected,other].includes(dest.role)||!dest.children.length||
     dest.children.some(k=>k.role!=='/TR'||type(k)!==dest.role)))return options;
  const matched=options.filter(({dest})=>dest.role===expected);
  return matched.length===1?matched:options;
}

export function proposeWidePlacement(d,f){
  if(!['09-004','09-005','09-006'].includes(f.condition)||!ready(d)||!f.page)return null;
  const hit=locate(d,f), n=hit?.n,p=n?.parent;
  if(!p||!hit.box||!shape(d,p))return null;
  const cell=f.condition==='09-004'&&cells.has(n.role)&&[...spans,'/Table'].includes(p.role);
  const block={'09-004':'/TR','09-005':'/LI','09-006':'/TOCI'}[f.condition]===n.role;
  if(!cell&&!block)return null;
  const options=cell?cellSlots(d,n,p,f.page):blockSlots(d,n,p,f.page);
  if(options.length!==1)return options.length>1?{...outside('Mehrere Plätze entsprechen dem Seitenbild. Ordnen Sie die Stelle im Ausgangsprogramm zu.'),blocked:true}:null;
  const [{dest,index,label}]=options;
  return outline(d,f,{object:n.ref,box:hit.box,area:'breite-zuordnung:'+n.ref,
    title:'Gehört «'+(nodeText(n).slice(0,100)||'diese Stelle')+'» '+(cell?'in diese Zeile':'in diese Gruppe')+'?',
    before:'Die Stelle steht ausserhalb ihrer Gruppe.',after:(cell?'Platz '+(index+1)+' in der ':'Lesestelle ')+label+'.',
    edit:{op:'grid-placement',object:n.ref,mode:'move',from:p.ref,into:dest.ref,index},
    change:'Nur die Lesestruktur wird geändert. Das sichtbare Seitenbild bleibt gleich.'});
}
