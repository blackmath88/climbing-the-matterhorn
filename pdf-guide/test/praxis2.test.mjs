import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve as absolute} from 'node:path';
import {readFileSync} from 'node:fs';

const root=process.env.PRAXIS_CODE?pathToFileURL(absolute(process.env.PRAXIS_CODE)+'/'):new URL('../../',import.meta.url);
const {readPDF}=await import(new URL('pdf-guide/upstream/reader.mjs',root));
const {read}=await import(new URL('pdf-guide/reader.mjs',root));
const {makePackets}=await import(new URL('pdf-guide/packets.mjs',root));
const {outline}=await import(new URL('pdf-guide/outline.mjs',root));
const {check}=await import(new URL('pdf-last-rules/check.mjs',root));
const file=name=>fileURLToPath(new URL('praxis-pdfs/'+name+'.pdf',import.meta.url));

test('Einfache Schrift mit falschem CMap-Codebereich behält die Einbyte-Zuordnung',()=>{
  const p=readPDF(file('einbyte-mit-zweibyte-bereich')).pages[0];
  assert.equal(p.unmarked.find(x=>x.kind==='text').text,'Klee');
});

test('Viele Vektorpunkte behalten die Grenzen, ohne den folgenden Text zu verlieren',()=>{
  const p=readPDF(file('langer-pfad')).pages[0];
  assert.deepEqual(p.unmarked[0].box,[4,5,50,59]);
  assert.equal(p.unmarked[0].points,undefined);
  assert.equal(p.unmarked[1].text,'Klee');
});

test('Markierter Text ohne Tag steht getrennt von Lesestruktur und Dekoration im Abriss',()=>{
  const {document}=read(file('markierung-ohne-tag'));
  const output=outline(makePackets(document,['kein Seitenbild'])[0]);
  assert.match(output,/Markierter Inhalt ohne Lesestruktur:[\s\S]*"Klee".*Ersatztext "Kleeblatt"/);
  assert.equal(document.pages[0].tree.length,0);
  assert.equal(document.pages[0].artifacts.length,1);
});

test('Eng gesetzte Teile sind ein Wort; eine entfernte Textstelle bleibt getrennt',()=>{
  const {document}=read(file('wort-in-stuecken'));
  assert.deepEqual(document.pages[0].unmarked.map(n=>n.text),['Klee','Bach']);
});

test('Ein dekorativer Trennstrich am echten Zeilenwechsel trennt das Lesewort nicht',()=>{
  const {document}=read(file('trennstrich-als-dekoration'));
  assert.equal(document.pages[0].tree[0].items[0].items[0].text,'Kleeblatt im Heft | Band- | ende');
  assert.equal(document.pages[0].artifacts[0].text,'-');
});

test('Ein eigener Tag mit weichem Trennstrich liefert das ganze Wort, ohne die Tags zu verändern',()=>{
  const {document}=read(file('weicher-trennstrich-im-tag'));
  const p=document.pages[0];
  assert.deepEqual(p.continued.map(x=>x.text),['Kleeblatt']);
  assert.equal(p.tree[0].items[0].items[1].role,'/Span');
  assert.match(outline(makePackets(document,['kein Seitenbild'])[0]),/Lesewörter über weiche Trennstriche:[\s\S]*"Kleeblatt"/);
});

test('Nur die sichtbare, gewählte Anmerkungsdarstellung liefert ihren eingebetteten Formtext',()=>{
  const {document}=read(file('text-im-anmerkungsbild'));
  const p=document.pages[0];
  assert.deepEqual(p.appearanceText.map(x=>x.text),['Feldnotiz']);
  assert.equal(p.tree[0].items.length,0);
  assert.match(outline(makePackets(document,['kein Seitenbild'])[0]),/Sichtbarer Text in Anmerkungsbildern:[\s\S]*"Feldnotiz"/);
});

test('Eine benannte Ligatur ist ohne ToUnicode lesbar; ein unbekannter Glyphenname bleibt offen',()=>{
  const p=readPDF(file('kodierung-mit-ligatur')).pages[0];
  assert.equal(p.unmarked[0].text,'Pflanze [nicht lesbar]');
  assert.equal(p.unmarked[0].unreadable,1);
});

test('Standardrollen sind trotz verbotener Rollenzuordnung lesbar; die Regel meldet weiter',()=>{
  const f=file('standardrolle-mit-kreis');
  assert.deepEqual(readPDF(f).nodes.map(n=>n.role),['/Document','/P']);
  const ids=check(readFileSync(f)).findings.map(x=>x.condition);
  assert.ok(ids.includes('02-003')&&ids.includes('02-004'));
});

test('Zwei unterschiedliche Breiten einer Schrift ergeben genau einen Befund; die Grenze bleibt gleich',()=>{
  const hits=check(readFileSync(file('mehrere-zeichenbreiten'))).findings.filter(x=>x.condition==='31-016');
  assert.equal(hits.length,1);
  assert.match(hits[0].why,/2 abweichende Zeichenbreiten/);
});
