import assert from 'node:assert/strict';
import {join} from 'node:path';
import {inTemp} from './pdf.mjs';
import {sample, verify} from './note-fixture.mjs';
import {nodeText} from './finding-repairs.mjs';

for(const kind of ['pair','item','toc-role','toc-move','row','head'])for(const good of [true,false])inTemp(null,tmp=>{
  const file=join(tmp,(good?'Fachbogen':'Gegenprobe')+'.pdf');
  const {r,R,K,L,elem,doc,write}=sample(file,{shift:good?25:0,compact:good});
  const lines=[],owners=[];
  function text(role,parent,runs,tail=''){
    const n=r(),from=lines.length;
    for(const [t,x,y] of runs){const i=lines.length;lines.push(L(i,t,x,y));owners.push(n);}
    const content=Array.from({length:lines.length-from},(_,i)=>from+i);
    elem(n,role,parent,content.length===1?String(content[0]):'['+content.join(' ')+']',tail);
    return n;
  }
  let object, condition, role, parent, children=[];
  if(kind==='pair'||kind==='item'){
    condition='09-005';role=kind==='pair'?'/LBody':'/LI';parent=kind==='pair'?'/LI':'/L';
    const list=r(), li=r(), bad=kind==='item'?r():null;
    const [a,b]=[text('Lbl',bad??list,[[good?'4)':'6)',50,255]]),text('LBody',bad??list,[['Holzspan messen',80,kind==='pair'&&!good?236:255]])];
    const [c,d]=[text('Lbl',li,[['5)',50,233]]),text('LBody',li,[['Kante notieren',80,233]])];
    elem(li,'LI',list,K([c,d]));
    const decimal='/A << /O /List /ListNumbering /Decimal >>';
    if(bad){elem(bad,'LI',doc,K([a,b]));elem(list,'L',doc,K([li]),decimal);children=[bad,list];object=bad;}
    else {elem(list,'L',doc,K([a,b,li]),decimal);children=[list];object=b;}
  }else if(kind.startsWith('toc')){
    condition='09-006';role='/TOCI';parent='/TOC';
    const toc=r(), move=kind==='toc-move';
    const entry=text(move?'TOCI':'P',move?doc:toc,[['Vorgang A',50,270],['2',154,270]]);
    const other=text('TOCI',toc,[['Vorgang B',50,250],['3',good?154:198,250]]);
    if(!good&&!move){
      // The title and number are not adjacent peers of the TOC at all.
      elem(toc,'Div',doc,K([entry,other]));
    }else elem(toc,'TOC',doc,K(move?[other]:[entry,other]));
    object=entry;children=move?[entry,toc]:[toc];
  }else{
    condition='09-004';role=kind==='row'?'/TR':'/THead';parent=kind==='row'?'/TBody':'/Table';
    const table=r(), body=r(), head=kind==='head'?r():null, target=r(), normal=r();
    const headParent=head??body;
    const correctRole=kind==='row'?'TD':'TH';
    const a=text(correctRole,target,[['Probe A',46,kind==='head'?276:225]],kind==='head'?'/A << /O /Table /Scope /Column >>':'');
    const b=text(correctRole,target,[['Probe B',good?142:187,kind==='head'?276:225]],kind==='head'?'/A << /O /Table /Scope /Column >>':'');
    const c=text('TD',normal,[['Material',46,250]]), e=text('TD',normal,[['Menge',142,250]]);
    elem(target,'TR',head??doc,K([a,b]));elem(normal,'TR',body,K([c,e]));
    elem(body,'TBody',table,K([normal]));elem(table,'Table',doc,K([body]));
    if(head)elem(head,'THead',doc,K([target]));
    object=head??target;children=head?[head,table]:[table,target];
  }
  write({lines,children,owners});
  verify(file,tmp,[{id:'Probe',condition,page:1,place:{object:R(object)}}],good,(d,b,edits)=>{
    assert.equal(edits.length,1);
    const old=b.c.nodes.find(x=>x.ref===R(object));
    const n=d.c.nodes.find(x=>x.role===role&&nodeText(x)===nodeText(old));
    assert.equal(n?.parent?.role,parent);
    assert.deepEqual(d.c.marks.map(x=>x.mcid),b.c.marks.map(x=>x.mcid));
  });
  console.log(kind+' '+(good?'Reparatur verschoben':'Verweigerung')+' geprüft.');
});
