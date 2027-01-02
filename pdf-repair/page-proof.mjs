import {isDeepStrictEqual as equal} from 'node:util';
import {spawnSync} from 'node:child_process';
import {dict, fail, pageData, ref, samePixels} from './pdf.mjs';
import {editStream, markPairs, parseStream, proveStream} from './page-stream.mjs';
import {cmap} from '../pdf-guide/upstream/syntax.mjs';
import {localToolEnv} from '../pdf-guide/providers.mjs';

const no=s=>fail('Seitennachweis: '+s);
const entry=(raw,r)=>raw['obj:'+r];
export function streamBytes(raw,r){
  const s=entry(raw,r)?.stream;
  if(!s||s.dict?.['/Filter']!==undefined||typeof s.data!=='string')no('Ein Seitenstrom lässt sich nicht verlustfrei lesen.');
  return Buffer.from(s.data,'base64');
}
const pages=d=>d.rawJSON.pages;
const get=(raw,x)=>ref(x)?entry(raw,x)?.value:x;
export function referenceCount(raw,id){
  let count=0;
  const walk=x=>{
    if(x===id)count++;
    else if(Array.isArray(x))x.forEach(walk);
    else if(dict(x))Object.values(x).forEach(walk);
  };
  for(const x of Object.values(raw))walk(x.value??x.stream?.dict);
  return count;
}
export function assertPrivateStream(d,page,position){
  const p=pages(d)[page-1], r=p?.contents[position];
  if(!r||referenceCount(d.raw,r)!==1||pages(d).flatMap(p=>p.contents).filter(x=>x===r).length!==1)
    no('Der Seitenstrom wird mehrfach oder an einer anderen Stelle verwendet.');
  const contents=d.c.get(p.object)?.['/Contents'];
  if(contents!==r&&(!Array.isArray(d.c.get(contents))||ref(contents)&&referenceCount(d.raw,contents)!==1))
    no('Die Liste der Seitenströme ist nicht eindeutig.');
  if(d.c.get(r)?.['/Subtype']!==undefined)no('Ein Formobjekt wird hier nicht direkt geändert.');
  return r;
}
function inheritedResources(d,pageObject){
  let parent=pageObject;
  for(let i=0;parent&&i<64;i++){
    const obj=d.c.get(parent);
    if(Object.hasOwn(obj??{},'/Resources'))return d.c.get(obj['/Resources']);
    parent=obj?.['/Parent'];
  }
  if(parent)no('Die Seitenressourcen sind nicht eindeutig.');
}
// A Form reference can appear only once in the object graph but be invoked by
// many pages through shared/inherited resources. Count actual invocations too.
function forms(d){
  const found=[], cache=new Map();
  let budget=0;
  const ops=r=>{
    if(!cache.has(r))cache.set(r,parseStream(streamBytes(d.raw,r)).ops);
    return cache.get(r);
  };
  function walk(r,resources,path,page,active){
    if(++budget>12000||active.size>=40)no('Zu viele Aufrufe von Formobjekten.');
    let doIndex=-1;
    for(const o of ops(r)){
      if(o.op!=='Do')continue;
      doIndex++;
      const name=o.args[0], id=d.c.get(resources?.['/XObject'])?.[name], form=d.c.get(id);
      if(!ref(id)||o.args.length!==1||!['/Form','/Image'].includes(form?.['/Subtype']))
        no('Ein XObject-Aufruf ist nicht eindeutig.');
      if(form['/Subtype']!=='/Form')continue;
      if(active.has(id))no('Formobjekte rufen einander im Kreis auf.');
      const next=[...path,{name,doIndex}];
      found.push({id,page,path:next});
      active.add(id);
      walk(id,d.c.get(form['/Resources'])??resources,next,page,active);
      active.delete(id);
    }
  }
  for(const [i,p] of pages(d).entries()){
    const resources=inheritedResources(d,p.object);
    for(const [stream,r] of p.contents.entries())walk(r,resources,[{stream}],i+1,new Set());
  }
  return found;
}
export function privateFormPath(d,page,id,{untouched=false}={}){
  const hits=forms(d).filter(x=>x.id===id);
  if(hits.length!==1||hits[0].page!==page||!untouched&&referenceCount(d.raw,id)!==1)
    no('Das Formobjekt wird geteilt oder mehrfach aufgerufen.');
  return hits[0].path;
}
function privateFormAt(d,page,path){
  const all=forms(d), hit=all.find(x=>x.page===page&&equal(x.path,path));
  if(!hit||all.filter(x=>x.id===hit.id).length!==1||referenceCount(d.raw,hit.id)!==1)
    no('Der Einsatzort des Formobjekts ist nicht mehr eindeutig.');
  return hit.id;
}
export function textUnits(d,page,position,{decode=false}={}){
  const p=pages(d)[page-1], resources=inheritedResources(d,p.object);
  const fonts=d.c.get(resources?.['/Font']), score=new Map(), stack=[];
  let u=0,mode=0,uncertain=false, decoder=null;
  for(let k=0;k<=position;k++){
    const ops=parseStream(streamBytes(d.raw,p.contents[k])).ops;
    for(const [i,o] of ops.entries()){
      if(o.op==='q')stack.push([u,mode,uncertain,decoder]);
      if(o.op==='Q'){
        if(!stack.length)return ()=>0;
        [u,mode,uncertain,decoder]=stack.pop();
      }
      if(o.op==='gs')uncertain=true;
      if(o.op==='Tr')mode=o.args.length===1?o.args[0]:NaN;
      if(o.op==='Tf'){
        const f=d.c.get(fonts?.[o.args[0]]);
        const subtype=d.c.get(f?.['/Subtype']), enc=d.c.get(f?.['/Encoding']);
        u=o.args.length!==2||!Number.isFinite(o.args[1])?0:
          ['/Type1','/MMType1','/TrueType'].includes(subtype)?1:
          subtype==='/Type0'&&['/Identity-H','/Identity-V'].includes(enc)?2:0;
        if(decode){
          decoder=null;
          if(f?.['/ToUnicode'])decoder=cmap(streamBytes(d.raw,f['/ToUnicode']).toString('latin1'));
          else if(u===1&&(!enc||['/WinAnsiEncoding','/MacRomanEncoding','/StandardEncoding'].includes(enc))&&
            !/(?:Symbol|ZapfDingbats)$/.test(f?.['/BaseFont']??''))
            decoder=b=>b.every(x=>x>=32&&x<127&&x!==39&&x!==96)?[{text:b.toString('ascii')}]:null;
        }
      }
      if(k===position&&!uncertain&&[0,1,2,3].includes(mode))score.set(i,decode?{u,decoder}:u);
    }
  }
  return index=>score.get(index)??0;
}
export function stageStream(d,raw,page,position,requests,form){
  const r=form?privateFormAt(d,page,form):assertPrivateStream(d,page,position);
  const s=editStream(streamBytes(d.raw,r),requests,{fontAt:form?undefined:textUnits(d,page,position)});
  raw['obj:'+r].stream.data=s.bytes.toString('base64');
  return {page,position,splits:s.splits,...(form?{form}:{})};
}

// Check both directions: mark -> one structure kid -> parent array, and every
// non-null parent array slot -> the same live kid. A set of reader errors alone
// would miss duplicate kids within one owner and stale array slots.
export function usedParentKeys({c}){
  return new Set([
    ...c.pages.map(p=>c.get(p.ref)?.['/StructParents']),
    ...c.marks.filter(m=>m.mcid!==null).map(m=>c.get(m.scope)?.['/StructParents']),
    ...c.objects.map(o=>c.get(o.object)?.['/StructParent'])
  ]);
}
export function proveTree(d, unchangedOrphan=()=>false){
  const {c}=d, locations=new Map(), scopes=new Map(), parents=new Map(), markedScopes=new Set(),
    kidCount=new Map(), markCount=new Map(), markOwner=new Map();
  if(!c.root||c.issues.some(i=>/marked content|structure kid|structure element|ParentTree|object reference|inline image/i.test(i)))
    no('Die Lesestruktur oder Zuordnung der Markierungen ist nicht vollständig lesbar.');
  for(const p of c.pages)scopes.set(p.ref,c.get(p.ref)?.['/StructParents']);
  for(const n of c.nodes){
    for(const m of n.marks){markCount.set(m,(markCount.get(m)??0)+1);markOwner.set(m,n);}
    for(const m of n.items)if(m.events)kidCount.set(m,(kidCount.get(m)??0)+1);
  }
  for(const m of c.marks){
    if(m.mcid===null){
      if(Object.hasOwn(m.props??{},'/MCID'))no('Eine Markierungsnummer hat kein gültiges Zahlenformat.');
      continue;
    }
    if(!Number.isSafeInteger(m.mcid)||m.mcid<0||m.mcid>100000||m.artifact)
      no('Eine Markierungsnummer ist ungültig oder liegt an einem Schmuckelement.');
    const key=m.scope+':'+m.mcid;
    if(locations.has(key))no('Eine Markierungsnummer kommt mehrfach vor.');
    locations.set(key,m);scopes.set(m.scope,c.get(m.scope)?.['/StructParents']);markedScopes.add(m.scope);
    const owner=m.node;
    if(!owner?.ref||markCount.get(m)!==1||kidCount.get(m)!==1||
       markOwner.get(m)!==owner||owner.dict['/P']!==(owner.parent?.ref??c.catalog['/StructTreeRoot']))
      no('Eine Markierung hat nicht genau einen Eintrag in der Lesestruktur.');
  }
  for(const [scope,key] of scopes){
    if(key===undefined){
      if(markedScopes.has(scope))no('Für eine Markierung fehlt die Elterntabelle.');
      continue;
    }
    if(!Number.isSafeInteger(key)||key<0||parents.has(key))no('Zwei Stellen teilen eine Elterntabelle.');
    parents.set(key,scope);
  }
  const arrays=new Map();
  for(const [key,scope] of parents){
    const values=c.get(c.parentTree.get(key));
    if(!Array.isArray(values))no('Eine Elterntabelle fehlt.');
    arrays.set(scope,values);
    for(const [i,owner] of values.entries())if(owner!==null&&locations.get(scope+':'+i)?.node?.ref!==owner)
      no('Die Elterntabelle enthält eine falsche oder verwaiste Zuordnung.');
  }
  for(const m of locations.values())if(arrays.get(m.scope)?.[m.mcid]!==m.node.ref)
    no('Die Elterntabelle stimmt nicht mit der Lesestruktur überein.');
  for(const o of c.objects){
    const k=c.get(o.object)?.['/StructParent'];
    if(!Number.isSafeInteger(k)||k<0||parents.has(k)||c.parentTree.get(k)!==o.node.ref)
      no('Die Elterntabelle enthält einen falschen Objektverweis.');
    parents.set(k,o.object);
  }
  for(const [k,v] of c.parentTree)if(!parents.has(k)&&!unchangedOrphan(k,v))
    no('Die Elterntabelle enthält einen neuen oder geänderten verwaisten Schlüssel.');
}
function strictRender(command,args,refusal){
  const r=spawnSync(command,args,{stdio:['ignore','pipe','pipe'],timeout:120_000,maxBuffer:160*1024*1024,env:localToolEnv()});
  if(r.error?.code==='ENOENT')no('pdftoppm fehlt.');
  if(r.error||r.signal||r.status!==0||r.stderr?.toString().trim())no(refusal);
}

function masked(raw,refs){
  const out={...raw};
  for(const r of refs){
    const s=entry(raw,r).stream;
    out['obj:'+r]={stream:{dict:s.dict,data:'[geprüfter Seitenstrom]'}};
  }
  return out;
}
export function provePages(before,after,edits,tmp,base=before.raw,unchangedOrphan){
  const a=[],b=[], seen=new Set(), touched=new Set();
  if(pages(before).length!==pages(after).length)no('Die Seitenzahl hat sich geändert.');
  for(const e of edits){
    const r=e.form?privateFormAt(before,e.page,e.form):assertPrivateStream(before,e.page,e.position),
      s=e.form?privateFormAt(after,e.page,e.form):assertPrivateStream(after,e.page,e.position);
    if(seen.has(r))no('Zwei Freigaben ändern denselben Seitenstrom.');
    seen.add(r);a.push(r);b.push(s);touched.add(e.page);
    proveStream(streamBytes(before.raw,r),streamBytes(after.raw,s),e.splits,{fontAt:e.form?undefined:textUnits(before,e.page,e.position)});
  }
  for(const page of touched)for(const d of [before,after]){
    const p=pages(d)[page-1];
    markPairs(p.contents.map(r=>parseStream(streamBytes(d.raw,r)).ops));
  }
  if(!equal(pageData(before,masked(base,a)),pageData(after,masked(after.raw,b))))
    no('Andere Seitendaten, Ressourcen oder Formobjekte haben sich geändert.');
  samePixels(before.file,after.file,tmp,pages(before).length,strictRender);
  proveTree(after,unchangedOrphan);
}
