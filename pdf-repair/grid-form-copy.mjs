import {isDeepStrictEqual as equal} from 'node:util';
import {isolated} from './finding-repairs.mjs';
import {dict,fail,list,ref} from './pdf.mjs';
import {pageMark,parentEntry} from './page-repairs.mjs';
import {referenceCount,streamBytes} from './page-proof.mjs';
import {parseStream} from './page-stream.mjs';

export const copies='Eigene Zeichnung je Verwendung';
const no=()=>fail('Die Verwendungen der Zeichnung lassen sich nicht eindeutig trennen.');
export function copyPlan(d,object,uses,marks){
  if(uses.length>16||uses.some(u=>u.page!==uses[0].page||u.stream!==uses[0].stream||
      u.depth!==0||u.name!==uses[0].name||!u.owner||u.artifact||u.appearance)||
     marks.some(m=>m.artifact||m.events.some(e=>e.kind==='text')||!m.box))return null;
  const {page,stream,name}=uses[0], pg=d.c.pages[page-1].ref, pageDict=d.c.get(pg),
    resources=d.c.get(pageDict['/Resources']), xobjects=d.c.get(resources?.['/XObject']);
  if(!dict(xobjects)||xobjects[name]!==object||referenceCount(d.raw,object)!==1)return null;
  const tree=d.c.root['/ParentTree'], table=d.c.get(tree), root=d.c.catalog['/StructTreeRoot'];
  if(!ref(tree)||!ref(root)||!dict(table)||table['/Kids']!==undefined||table['/Limits']!==undefined)return null;
  const pageSlot=parentEntry(d,pg);
  if(pageSlot.tree!==tree)return null;
  const owners=[], indices=new Set(), targets=new Set();
  for(const u of uses){
    const m=u.owner, n=m.node;
    const kids=list(d.c.get(n?.dict['/K']));
    if(!n||m.stream!==stream||m.scope!==pg||m.artifact||m.events.length||n.items.length!==1||
       !['/Figure','/P','/Span','/Div'].includes(n.role)||!isolated(d,n)||targets.has(n.ref)||
       pageSlot.backlinks[m.mcid]!==n.ref||kids.length!==1||kids[0]!==m.mcid)return null;
    const {mark,ops}=pageMark(d,m,{untouched:true});
    if(mark.parent||mark.children.length||Object.keys(m.props).length!==1)return null;
    const range=ops.slice(mark.index+1,mark.endIndex);
    if(!range.every(o=>['q','Q','cm','Do'].includes(o.op)))return null;
    const calls=range.map((o,i)=>[o,i+mark.index+1]).filter(([o])=>o.op==='Do');
    if(calls.length!==1||calls[0][0].args[0]!==name||indices.has(calls[0][1]))return null;
    const index=calls[0][1];indices.add(index);targets.add(n.ref);
    owners.push({index,start:mark.index,end:mark.endIndex,owner:n.ref,oldMCID:m.mcid});
    if(ops.filter(o=>o.op==='Do'&&o.args[0]===name).length!==uses.length)return null;
  }
  const keys=[...d.c.parentTree.keys()];
  const next=Math.max(d.c.root['/ParentTreeNextKey']??0,keys.reduce((a,b)=>Math.max(a,b),-1)+1);
  if(!Number.isSafeInteger(next)||next<0||next+uses.length>2**31)return null;
  return {pg,stream,name,tree,root,next,pageSlot:{index:pageSlot.index,key:pageSlot.key},owners};
}

export function stageCopies(d,raw,e){
  const c=e.copy;
  if(!c)no();
  const value=r=>raw['obj:'+r]?.value, object=r=>raw['obj:'+r];
  const source=object(e.object).stream, base=streamBytes(raw,c.stream), {ops}=parseStream(base), edits=[];
  const page=value(c.pg), table=value(c.tree), root=value(c.root);
  const resources={...d.c.get(page['/Resources'])}, xobjects={...d.c.get(resources['/XObject'])};
  const nums=[...list(d.c.get(table['/Nums']))], links=[...list(d.c.get(nums[c.pageSlot.index+1]))];
  if(nums[c.pageSlot.index]!==c.pageSlot.key||xobjects[c.name]!==e.object)no();
  const formOps=parseStream(Buffer.from(source.data,'base64')).ops, first=formOps[0];
  let max=Object.keys(raw).reduce((a,k)=>Math.max(a,Number(k.match(/^obj:(\d+) /)?.[1]??0)),
    d.rawJSON.qpdf[0].maxobjectid??0);
  const aliases=new Map();
  for(const [i,t] of c.owners.entries()){
    const index=c.next+i, mcid=i, obj=(++max)+' 0 R', prev=ops[t.index], owner=value(t.owner);
    let alias='/EigeneZeichnung'+(i+1);
    while(Object.hasOwn(xobjects,alias))alias+='A';
    const begin=ops[t.start], end=ops[t.end], bytes=Buffer.from(source.data,'base64');
    const span=(o,text)=>edits.push([o.start,o.end,text]);
    if(prev.op!=='Do'||prev.args[0]!==c.name||begin.op!=='BDC'||end.op!=='EMC'||links[t.oldMCID]!==t.owner)no();
    span(begin,'');span(end,'');span(prev,alias+' Do');
    const marked=Buffer.concat([bytes.subarray(0,first.start),
      Buffer.from(first.args[0]+' << /MCID '+mcid+' >> BDC'),bytes.subarray(first.end)]);
    if(!equal(formOps.slice(1).map(o=>o.bytes),parseStream(marked).ops.slice(1).map(o=>o.bytes)))no();
    raw['obj:'+obj]={stream:{dict:{...source.dict,'/StructParents':index},data:marked.toString('base64')}};
    xobjects[alias]=obj;aliases.set(alias,c.name);
    links[t.oldMCID]=null;
    const cells=Array(mcid+1).fill(null);cells[mcid]=t.owner;nums.push(index,cells);
    owner['/K']={'/Type':'/MCR','/Pg':c.pg,'/Stm':obj,'/MCID':mcid};
  }
  delete xobjects[c.name];
  const before=ops.filter((_,i)=>!c.owners.some(t=>i===t.start||i===t.end));
  const chunks=[];let pos=0;
  for(const [a,b,text] of edits.sort(([a],[b])=>a-b)){
    if(a<pos)no();
    chunks.push(base.subarray(pos,a),Buffer.from(text));pos=b;
  }
  chunks.push(base.subarray(pos));
  const result=Buffer.concat(chunks), after=parseStream(result).ops;
  if(before.length!==after.length||before.some((o,i)=>o.bytes!==after[i].bytes&&
     !(o.op==='Do'&&after[i].op==='Do'&&aliases.get(after[i].args[0])===o.args[0])))no();
  object(c.stream).stream.data=result.toString('base64');
  resources['/XObject']=xobjects;page['/Resources']=resources;
  nums[c.pageSlot.index+1]=links;table['/Nums']=nums;root['/ParentTreeNextKey']=c.next+c.owners.length;
}
