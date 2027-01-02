import {isolated, nodeText} from './finding-repairs.mjs';
import {dict, list} from './pdf.mjs';
import {assertPrivateStream, streamBytes, textUnits} from './page-proof.mjs';
import {markPairs, parseStream} from './page-stream.mjs';
import {outline, outside, parentEntry, picture, proposePage, ready} from './page-repairs.mjs';

const containers=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const show=new Set(['Tj','TJ',"'",'"']);
const painting=new Set(['Do','sh','f','f*','F','s','S','b','B','B*','b*']);
const boundary=new Set(['BDC','BMC','EMC']);
const title=n=>nodeText(n).slice(0,100)||'gekennzeichneter Teil';
const space=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
const width=b=>b[2]-b[0],height=b=>b[3]-b[1];
const boxes=(xs)=>[Math.min(...xs.map(b=>b[0])),Math.min(...xs.map(b=>b[1])),
  Math.max(...xs.map(b=>b[2])),Math.max(...xs.map(b=>b[3]))];
const includes=(a,b)=>a&&b&&b[0]>=a[0]-.18*height(b)&&b[2]<=a[2]+.18*height(b)&&
  b[1]>=a[1]-.18*height(b)&&b[3]<=a[3]+.18*height(b);

// An MCR dictionary and its short integer spelling name the same paint run.
// Check the page and stream as well as the number before accepting either.
export function markKidPositions(get,kids,mcid,page){
  return kids.flatMap((k,i)=>{
    const v=get(k);
    return v===mcid||dict(v)&&v['/Type']==='/MCR'&&v['/MCID']===mcid&&
      v['/Stm']===undefined&&(v['/Pg']===undefined||v['/Pg']===page)?[i]:[];
  });
}
export const anotherMark=(get,k,id)=>Number.isInteger(get(k))?id:{...get(k),'/MCID':id};

function decode(o,decoder){
  const {u,decoder:read}=decoder??{};
  if(![1,2].includes(u)||!read)return null;
  const forms=o.op==='TJ'?o.args[0]:[o.args.at(-1)];
  if(!Array.isArray(forms))return null;
  let word='';
  for(const a of forms){
    if(typeof a==='number'){
      if(a< -180&&word&&!word.endsWith(' '))word+=' ';
    }else{
      if(!Buffer.isBuffer(a)||a.length%u)return null;
      const decoded=read(a);
      if(!decoded||decoded.some(g=>g.unreadable||!g.text||/[\u0000\uFFFD]/u.test(g.text)))return null;
      word+=decoded.map(g=>g.text).join('');
    }
  }
  return space(word);
}
function findText(d,f,p){
  const candidates=[],textOps=[],sources=[];
  if(p.invisible.length||!f.place.box)return null;
  for(const [position,id] of d.rawJSON.pages[p.n-1].contents.entries()){
    const {ops}=parseStream(streamBytes(d.raw,id)), pairs=markPairs([ops]);
    if(ops.length>40000)return null;
    const at=textUnits(d,p.n,position,{decode:true});
    const opens=new Set(pairs.map(m=>m.index)),closes=new Set(pairs.map(m=>m.endIndex));
    sources.push(ops);
    let active=0, bt=null;
    for(const [i,o] of ops.entries()){
      if(opens.has(i))active++;
      if(o.op==='BT')bt={position,id,from:i,entries:[],clean:active===0};
      if(bt&&(boundary.has(o.op)||painting.has(o.op)))bt.clean=false;
      if(show.has(o.op)){
        if(!bt)return null;
        if(!active){
          const text=decode(o,at(i));if(!text)return null;
          const step={text,position};
          bt.entries.push(step);textOps.push(step);
        }else bt.clean=false;
      }
      if(o.op==='ET'){
        if(!bt)return null;
        if(bt.clean&&bt.entries.length)candidates.push({...bt,through:i});
        bt=null;
      }
      if(closes.has(i))active--;
    }
  }
  const read=p.unmarked.filter(e=>e.kind==='text');
  if(!read.length||read.length!==textOps.length||read.some((e,i)=>!e.text||space(e.text)!==textOps[i].text))return null;
  for(const [i,o] of textOps.entries())o.event=read[i];
  const fits=e=>!e.clipped&&!e.invisible&&e.straight&&e.exact&&includes(f.place.box,picture(p,e.box));
  const matching=candidates.filter(b=>(!f.place.object||[p.ref,b.id].includes(f.place.object))&&b.entries.every(e=>fits(e.event)));
  if(!matching.length||matching.length>12)return null;
  const [first]=matching,last=matching.at(-1);
  if(first.position!==last.position)return null;
  const ops=sources[first.position];
  if(matching.some((b,i)=>i>0&&ops.slice(matching[i-1].through+1,b.from).some(o=>
    painting.has(o.op)||show.has(o.op)||boundary.has(o.op))))return null;
  // An unmatched text show inside the reported area makes the full paragraph
  // uncertain, even if a shorter compatible run exists.
  const selected=new Set(matching.flatMap(b=>b.entries));
  if(textOps.some(e=>fits(e.event)&&!selected.has(e)))return null;
  assertPrivateStream(d,p.n,first.position);
  const events=[...selected].map(e=>e.event);
  return {target:{page:p.n,position:first.position,from:first.from,through:last.through},
    box:boxes(events.map(e=>picture(p,e.box))),text:events.map(e=>e.text).join(' ')};
}

function slotsNear(d,p,target){
  const selected=[];
  const alongside=b=>Math.min(target[2],b[2])-Math.max(target[0],b[0])>=.55*Math.min(width(target),width(b));
  const margin=height(target)*.12, reach=height(target)*3.2;
  for(const parent of d.c.nodes){
    if(!containers.has(parent.role)||!parent.ref||parent.items.length!==parent.children.length||
       !parent.children.length||!isolated(d,parent))continue;
    const a=parent.children, stored=list(d.c.get(parent.dict['/K']));
    if(stored.length!==a.length||stored.some((r,i)=>r!==a[i].ref))continue;
    for(let i=0;i<=a.length;i++){
      const prev=a[i-1],next=a[i];
      const pbox=prev?.page===p.n?picture(p,prev.box):null, nbox=next?.page===p.n?picture(p,next.box):null;
      if(!pbox&&!nbox||pbox&&pbox[3]>target[1]+margin||nbox&&nbox[1]<target[3]-margin)continue;
      const back=pbox&&alongside(pbox),front=nbox&&alongside(nbox);
      if(!back&&!front||pbox&&!back||nbox&&!front)continue;
      if(!(back&&target[1]-pbox[3]<=reach)&&!(front&&nbox[1]-target[3]<=reach))continue;
      const shown=back&&front?'zwischen «'+title(prev)+'» und «'+title(next)+'»':
        back?'nach «'+title(prev)+'»':'vor «'+title(next)+'»';
      selected.push({parent:parent.ref,index:i,score:Number(Boolean(back))+Number(Boolean(front)),shown});
    }
  }
  const high=Math.max(0,...selected.map(s=>s.score));
  return selected.filter(s=>s.score===high);
}
function roles(d){
  const map=d.c.get(d.c.root['/RoleMap']);
  if(map&&Object.hasOwn(map,'/P'))return [];
  return ['/P',...Object.keys(map??{}).filter(k=>/^\/[A-Za-z][A-Za-z0-9._-]{0,80}$/u.test(k)&&d.c.get(map[k])==='/P')];
}
export function proposeWidePage(d,f){
  if(f.condition!=='01-005'||!f.place.box||!ready(d)||!f.page)return null;
  const p=d.c.pages[f.page-1], base=proposePage(d,f), types=roles(d);
  if(!p||!types.length||types.length>12)return null;
  let hit;
  try {hit=findText(d,f,p);}catch{/* The existing page route can still prove a single private stream. */}
  if(!hit&&base?.edit?.op==='page-recover'&&base.edit.slots.length)
    hit={target:base.edit.target,box:base.box,text:base.before};
  if(!hit)return null;
  // Preserve the established fallback on unfamiliar layouts. Only the new
  // multi-command/custom-role path requires this stronger unique slot proof.
  if(types.length===1&&base?.edit)return null;
  const options=slotsNear(d,p,hit.box);
  if(options.length!==1)return outside('Für diesen Text ist kein einzelner Platz zwischen sichtbaren Nachbarn nachgewiesen.');
  const [{parent,index,shown}]=options;
  let slot;
  try {slot=parentEntry(d,p.ref);}catch{return null;}
  const slots=types.map(role=>({parent,index,role,
    label:'Im Lesetext '+shown+' als '+(role==='/P'?'Absatz':'Absatz mit Kennzeichnung '+role.slice(1))}));
  return outline(d,f,{object:f.place.object,box:hit.box,area:'breiten-markierung:'+p.n+':'+hit.target.position+':'+hit.target.from,
    title:'Wie soll dieser sichtbare Text gelesen werden?',before:'Ohne Lesemarkierung: «'+space(hit.text).slice(0,175)+'».',
    after:'Der Text steht am gezeigten Platz mit der gewählten Absatzkennzeichnung.',
    ask:'Absatzkennzeichnung',options:slots.map(s=>s.label),
    edit:{op:'page-recover',target:hit.target,slots,pageRef:p.ref,slot:{tree:slot.tree,key:slot.key,index:slot.index}},
    change:'Nur die unsichtbare Lesemarkierung ändert sich.'});
}
