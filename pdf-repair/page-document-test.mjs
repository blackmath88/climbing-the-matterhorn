import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {assertPrivateStream, privateFormPath} from './page-proof.mjs';
import {applyFindings} from './page-integration-test.mjs';
import {inTemp, inspect, writeCandidate} from './pdf.mjs';
import {picture} from './page-repairs.mjs';
import {composePDF} from '../pdf-tests-tags/writer.mjs';

const root=resolve(process.argv[2]);
inTemp(null,tmp=>{
  const file=join(root,'twins','01-001-printed-folio-bad.pdf'), initial=inspect(file);
  const original=readFileSync(file);
  const raw=structuredClone(initial.raw), p=initial.c.pages[0];
  const page=raw['obj:'+p.ref].value, parent=raw['obj:'+page['/Parent']].value;
  const extra=(initial.rawJSON.qpdf[0].maxobjectid+1)+' 0 R';
  raw['obj:'+extra]={stream:{dict:{},data:Buffer.from('% Zweiter Strom\nq Q\n').toString('base64')}};
  page['/Contents']=[page['/Contents'],extra];
  parent['/Resources']=page['/Resources'];delete page['/Resources'];
  const separate=writeCandidate(initial,raw,tmp), compressed=join(tmp,'objektstroeme.pdf');
  execFileSync('qpdf',['--object-streams=generate',separate,compressed]);
  const d=inspect(compressed), m=d.c.marks.find(m=>m.node&&m.events.some(e=>e.text==='1'));
  const f={id:'folge',condition:'01-001',page:1,place:{object:m.node.ref,box:picture(p,m.box)}};
  assert.equal(d.rawJSON.pages[0].contents.length,2);
  assert.ok(d.c.get(d.c.pages[0].ref)['/Resources']===undefined);
  const repaired=applyFindings(d,[f],()=>'Seitenzahl');
  assert.equal(repaired.status,'geschrieben',repaired.reason);
  assert.ok(repaired.after.c.marks.some(m=>m.artifact&&m.events.some(e=>e.text==='1')));
  const attack=applyFindings(d,[f],()=>'Seitenzahl',{testMutate(candidate){
    const x=inspect(candidate), raw=structuredClone(x.raw), pg=x.c.pages[0].ref,
      r=raw['obj:'+pg].value['/Parent'];
    const resources=raw['obj:'+r].value['/Resources'], rr=x.c.get(resources);
    raw['obj:'+r].value['/Resources']={...rr,'/ProcSet':['/PDF']};
    inTemp(null,t=>copyFileSync(writeCandidate(x,raw,t),candidate));
  }});
  assert.equal(attack.status,'verweigert');
  assert.match(attack.reason,/Andere Seitendaten, Ressourcen oder Formobjekte|nicht genau die genehmigten/);
  const cloned=structuredClone(d.raw);
  cloned['obj:'+d.c.pages[0].ref].value['/Contents']=[d.rawJSON.pages[0].contents[0],d.rawJSON.pages[0].contents[0]];
  const shared=inTemp(null,t=>inspect(writeCandidate(d,cloned,t)));
  assert.throws(()=>assertPrivateStream(shared,1,0),/mehrfach/);
  const form=inspect(join(root,'pdf-tests-meaning','18-002-xobject-footer-no-subtype-fail.pdf'));
  const mForm=form.c.marks.find(m=>m.scope!==form.c.pages[0].ref);
  assert.ok(privateFormPath(form,1,mForm.scope));
  const formRaw=structuredClone(form.raw), r=form.rawJSON.pages[0].contents[0],
    s=formRaw['obj:'+r].stream;
  s.data=Buffer.concat([Buffer.from(s.data,'base64'),Buffer.from('\nq /FmFooter Do Q\n')]).toString('base64');
  const duplicate=inTemp(null,t=>inspect(writeCandidate(form,formRaw,t)));
  const id=duplicate.c.marks.find(m=>m.scope!==duplicate.c.pages[0].ref).scope;
  assert.throws(()=>privateFormPath(duplicate,1,id),/mehrfach/);
  assert.deepEqual(readFileSync(file),original);
  const visible=['1. Erste Probe','2. Zweite Probe'];
  const listPdf=composePDF({title:'Prüfliste zur gezeichneten Seite',lang:'de-CH',
    pages:[{buildContent(ctx){
      return visible.map((s,i)=>{
        let body=ctx.paintText(s,48,700-i*35);
        if(i===1)body=body.replace(/(<[\da-f]+>)\s+Tj/i,'[$1 0] TJ');
        return '/Span << /MCID '+i+' >> BDC\n'+body+'\nEMC';
      }).join('\n');
    }}],structTree:{rootKids:['doc'],nodes:{doc:{role:'Document',kids:['a','b']},
      a:{role:'P',kids:[{mcid:0}]},b:{role:'P',kids:[{mcid:1}]}}}});
  const listFile=join(tmp,'textgrenze.pdf');writeFileSync(listFile,listPdf.bytes);
  const li=inspect(listFile), first=li.c.nodes.find(n=>n.role==='/P');
  const fixed=applyFindings(li,[{id:'liste',condition:'16-003',page:1,place:{object:first.ref,box:picture(li.c.pages[0],first.box)}}],()=>null);
  assert.equal(fixed.status,'geschrieben',fixed.reason);
  const labels=fixed.after.c.nodes.filter(n=>n.role==='/Lbl').map(n=>n.marks[0].events[0].text);
  const bodies=fixed.after.c.nodes.filter(n=>n.role==='/LBody').map(n=>n.marks[0].events[0].text.trim());
  assert.deepEqual(labels,['1.','2.']);assert.deepEqual(bodies,['Erste Probe','Zweite Probe']);
  console.log('Mehrere Seitenströme, geerbte Ressourcen und komprimierte Objekte: geprüft. Geteilte Ströme, mehrfach gerufene Formen und eine Ressourcenänderung: verweigert.');
  console.log('Listenzeichen innerhalb von Tj und TJ: getrennt, Glyphen und Pixel unverändert.');
});
