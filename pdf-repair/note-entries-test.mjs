import assert from 'node:assert/strict';
import {join} from 'node:path';
import {inTemp} from './pdf.mjs';
import {sample, verify} from './note-fixture.mjs';

for(const mode of ['unused','used','alias','control'])inTemp(null,tmp=>{
  const file=join(tmp,mode+'.pdf'),{r,R,L,elem,doc,write}=sample(file,{shift:mode==='unused'?29:0,compact:mode==='unused'});
  const p=r();elem(p,mode==='used'?'BlattVerweis':'Satzmarke',doc,'0');
  const map='<< /Satzmarke /P'+(mode==='control'?'':' /BlattVerweis /Unerklaert')+(mode==='alias'?' /VerweisForm /BlattVerweis':'')+' >>';
  write({lines:[L(0,'Im Kartenfach',50,217)],children:[p],owners:[p],roleMap:map});
  verify(file,tmp,[],mode==='unused',(d,b,edits)=>{
    assert.deepEqual(d.c.get(d.c.root['/RoleMap']),{'/Satzmarke':'/P'});
    assert.equal(d.c.nodes.find(n=>n.role==='/P')?.rawRole,'/Satzmarke');
    assert.equal(edits.length,1);
  });
  console.log('02-001 '+mode+' geprüft.');
});

for(const mode of ['confirm','typed','ambiguous','present','publisher'])inTemp(null,tmp=>{
  const file=join(tmp,mode+'.pdf'),{r,L,elem,doc,write}=sample(file,{shift:mode==='typed'?29:0,compact:mode==='typed'});
  const p=r();elem(p,'P',doc,'0');
  const value='Inventar & Ablage <Nord>';
  const packet=`<?xpacket begin="﻿"?>
<m:xmpmeta xmlns:m="adobe:ns:meta/" xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<r:RDF xmlns:d="http://purl.org/dc/elements/1.1/">
  <r:Description r:about="" xmlns:o="urn:invented:office"><o:rubric>Karton</o:rubric></r:Description>
  <r:Description r:about="" d:format="application/pdf"${mode==='present'?' d:title="Vorhanden"':''}/>
  ${mode==='ambiguous'?'<r:Description r:about=""><d:source>Heft</d:source></r:Description>':''}
</r:RDF></m:xmpmeta>
<?xpacket end="w"?>`;
  write({lines:[L(0,'Kartonliste',50,217)],children:[p],owners:[p],metadata:packet,infoTitle:mode==='confirm'?value:''});
  const condition=mode==='publisher'?'06-002':'06-003';
  verify(file,tmp,[{id:'Probe',condition,page:1,place:{}}],mode==='confirm'||mode==='typed'?
    a=>a.ask?{text:value}:{}
    :false,(d,b,edits)=>{
      const read=y=>Buffer.from(y.c.stream(y.c.catalog['/Metadata']),'latin1').toString('utf8');
      const after=read(d),before=read(b);
      assert.match(after,/<d:title><r:Alt><r:li xml:lang="x-default">Inventar &amp; Ablage &lt;Nord&gt;<\/r:li><\/r:Alt><\/d:title>/u);
      assert.ok(after.includes('<o:rubric>Karton</o:rubric>')&&before.includes('<o:rubric>Karton</o:rubric>'));
      assert.equal(Boolean(edits[0].ask),mode==='typed');
      assert.doesNotMatch(after,/pdfuaid|www\.aiim\.org/u);
    });
  console.log(condition+' '+mode+' geprüft.');
});
