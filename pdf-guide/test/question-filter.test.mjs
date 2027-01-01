import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fixture} from './fixture.mjs';
import {read} from '../reader.mjs';
import {makePackets,validateAnswer} from '../packets.mjs';
import {outline} from '../outline.mjs';
import {questions} from '../questions.mjs';
import {selectQuestions} from '../question-filter.mjs';

function document(t,options) {
  const tmp=mkdtempSync(join(tmpdir(),'guide-filter-'));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  const pdf=join(tmp,'test.pdf'), bytes=fixture(options);
  writeFileSync(pdf,bytes);
  const {document,core}=read(pdf);
  return {document,core,packets:makePackets(document,document.pages.map(()=>''),bytes)};
}

test('Jede ausgelassene Frage hat auf einer nachweislich leeren Seite eine notwendige Voraussetzung weniger',t=>{
  const {core,packets:[p]}=document(t,{count:1,emptyLast:true}), page=core.get(core.pages[0].ref);
  assert.equal(page['/Contents'],undefined);
  assert.equal(page['/Annots'],undefined);
  assert.equal(page['/AA'],undefined);
  for(const key of ['/OpenAction','/AA','/AcroForm','/Names','/Threads']) assert.equal(core.catalog[key],undefined);
  assert.equal(core.root['/RoleMap'],undefined);
  assert.deepEqual(core.nodes.map(n=>n.role),['/Document']);
  const absent={
    roleMapAbsent:['02-002'],mediaAbsent:['03-002'],scriptAbsent:['03-003','05-003','29-001'],
    mediaAnnotAbsent:['05-001'],soundAbsent:['05-002'],textAbsent:['08-001','08-002'],linkAbsent:['13-002'],
    tableTagAbsent:['15-004'],listAbsent:['16-001','16-002'],artifactAbsent:['18-002'],threadAbsent:['22-001'],
    annotationsAbsent:['28-001','28-003'],imageMapAbsent:['28-013'],
  };
  assert.equal(Object.keys(p.skippedQuestions).length,18);
  for(const [fact,ids] of Object.entries(absent)) for(const id of ids) {
    assert.ok(!Object.hasOwn(p.questions,id));
    assert.equal(p.skippedQuestions[id].fact,fact);
    assert.ok(p.skippedQuestions[id].why.length>10);
    assert.ok(!outline(p).includes('\n'+id+':'));
  }
  assert.equal(Object.keys(p.questions).length+Object.keys(p.skippedQuestions).length,Object.keys(questions).length);
  assert.equal(validateAnswer(p,{packetId:p.packetId,findings:[
    {condition:'03-003',place:p.titleAnchor,evidence:p.title,certainty:'sure'},
  ]}).rejected.length,1);
});

test('Lokale, indirekte und verkettete Skriptaktion: nur auf Seite 2, hart begrenzt und zitiert',t=>{
  const {packets:[a,b]}=document(t,{count:2,scriptPage:2});
  for(const id of ['03-003','05-003','29-001']) {
    assert.equal(a.skippedQuestions[id].fact,'scriptAbsent');
    assert.ok(b.questions[id]);
  }
  assert.match(outline(b),/Auslöser "Fokus erhalten" · Code "app\.beep/);
  assert.equal(b.evidence.scripts[0].code.length,501);
  assert.ok(!outline(b).includes('99-999'));
});

test('Korrekt wirkende vorhandene Merkmale sowie fehlende Beweise bleiben prüfbar',t=>{
  const {packets:[p]}=document(t,{count:1,extra:true});
  for(const id of ['02-002','03-003','05-003','13-002','18-002','22-001','28-003','29-001']) assert.ok(p.questions[id],id);
  assert.equal(p.skippedQuestions['28-013'].fact,'imageMapAbsent');
  assert.deepEqual(selectQuestions().questions,questions);
  assert.deepEqual(selectQuestions({scriptAbsent:false,artifactAbsent:null}).skippedQuestions,{});
});
