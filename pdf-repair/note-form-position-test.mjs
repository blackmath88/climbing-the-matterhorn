import assert from 'node:assert/strict';
import {join} from 'node:path';
import {inTemp} from './pdf.mjs';
import {sample, verify} from './note-fixture.mjs';
import {nodeText} from './finding-repairs.mjs';

for(const mode of ['repair','shift','refuse','control'])inTemp(null,tmp=>{
  const file=join(tmp,'Bogen-'+mode+'.pdf'),s=sample(file,{shift:mode==='shift'?43:0,compact:mode==='shift'});
  const {r,R,L,box,add,elem,doc,page,objr,write}=s;
  const intro=r(),label=r(),next=r(),form=r(),widget=r();
  elem(intro,'P',doc,'0');elem(label,'P',doc,'1');elem(next,'P',doc,'2');
  add(widget,'/Type /Annot /Subtype /Widget /FT /Tx /Rect '+box([48,200,170,221])+' /F 4 /P '+R(page)+
    ' /T (lagerfach) /TU (Nummer des Fachs) /V (17) /StructParent 1');
  elem(form,'Form',doc,objr(widget));
  const order=mode==='control'?[intro,label,form,next]:[intro,label,next,form];
  write({lines:[L(0,'Inventarkarte',48,280),L(1,'Lagerfach',48,228),
    L(2,'Danach eintragen',48,mode==='refuse'?238:165)],children:order,owners:[intro,label,next],
    entries:[[1,form]],annotations:[widget],fields:[widget]});
  const proposed=['repair','shift'].includes(mode);
  verify(file,tmp,[{id:'Probe',condition:'28-001',page:1,place:{object:R(widget)}}],
    proposed?a=>({text:a.options[0]}):false,(d,b,edits)=>{
      assert.deepEqual(edits[0].options,['Nach «Lagerfach»']);
      const [o]=d.c.objects,n=o.node,k=n.parent.children,i=k.indexOf(n);
      assert.equal(nodeText(k[i-1]),'Lagerfach');
      assert.equal(nodeText(k[i+1]),'Danach eintragen');
      assert.equal(o.dict['/V'],b.c.get(R(widget))['/V']);
      assert.equal(d.c.parentTree.get(o.dict['/StructParent']),n.ref);
    });
  console.log('28-001 '+mode+' geprüft.');
});
