import assert from 'node:assert/strict';
import {join} from 'node:path';
import {inTemp} from './pdf.mjs';
import {sample, verify} from './note-fixture.mjs';
import {nodeText} from './finding-repairs.mjs';

for(const widget of [false,true])for(const mode of ['repair','shift','refuse','control'])inTemp(null,tmp=>{
  const file=join(tmp,'Bogen-'+mode+'.pdf'),s=sample(file,{shift:mode==='shift'?37:0,compact:mode==='shift'});
  const {r,R,L,box,add,elem,doc,page,objr,write}=s;
  const p=r(),a=r(),tag=mode==='control'?r():null;
  const tail=tag?R(tag):widget?objr(a):'1 2';
  const condition=widget?'28-010':'28-011';
  if(widget){
    add(a,'/Type /Annot /Subtype /Widget /FT /Tx /Rect '+box([48,246,142,267])+' /F 4 /P '+R(page)+
      ' /T (lagerfach) /TU ('+(mode==='refuse'?'Anderer Name':'Lagerfach')+') /StructParent 1');
    elem(p,'P',doc,'[0 '+tail+']');
    if(tag)elem(tag,'Form',p,objr(a));
    write({lines:[L(0,'Lagerfach',48,274)],children:[p],owners:[p],entries:[[1,tag??p]],annotations:[a],fields:[a]});
  }else{
    const hit=mode==='refuse'?[91,251,111,286]:[48,251,124,286];
    const quads=mode==='refuse'?'':' /QuadPoints '+box([90,274,121,274,90,286,121,286,48,251,85,251,48,263,85,263]);
    add(a,'/Type /Annot /Subtype /Link /Rect '+box(hit)+' /P '+R(page)+' /StructParent 1 /F 4 /Border [0 0 0]'+quads+
      ' /Contents (Faltplan im Depot) /A << /S /URI /URI (https://ablage.example/plan) >>');
    elem(p,'P',doc,'[0 '+tail+' 3]');
    if(tag)elem(tag,'Link',p,'[1 2 '+objr(a)+']');
    write({lines:[L(0,'Siehe: ',48,275),L(1,'Plan ',90,275),L(2,'Depot',48,252),L(3,' fertig.',86,252)],children:[p],
      owners:[p,tag??p,tag??p,p],entries:[[1,tag??p]],annotations:[a]});
  }
  verify(file,tmp,[{id:'Probe',condition,page:1,place:{object:R(a)}}],['repair','shift'].includes(mode),(after,before,edits)=>{
    const [o]=after.c.objects;
    assert.equal(edits.length,1);
    assert.equal(o.node.role,widget?'/Form':'/Link');
    assert.equal(o.node.parent.role,'/P');
    assert.equal(o.node.marks.length,widget?0:2);
    if(!widget)assert.equal(nodeText(o.node),'Plan Depot');
    assert.equal(after.c.parentTree.get(o.dict['/StructParent']),o.node.ref);
    assert.deepEqual(o.dict['/Rect'],before.c.get(R(a))['/Rect']);
  });
  console.log(condition+' '+mode+' geprüft.');
});
