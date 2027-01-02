#!/usr/bin/env node
import {linkSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as equal} from 'node:util';
import {rules as guideRules} from '../pdf-guide/findings.mjs';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {args, buildPlan, readJSONFile} from './plan.mjs';
import {detect, patch} from './rules.mjs';
import {documentData, extracted, fail, inspect, inTemp, pageData, samePixels, snapshot, writeCandidate} from './pdf.mjs';
import {titleSlot} from './title.mjs';

function choose(plan, decisions) {
  if(decisions?.version!==1||decisions.planId!==plan.planId||!Array.isArray(decisions.decisions))
    fail('Die Entscheidungen gehören nicht zu diesem Plan.');
  const seen=new Set(), selected=[];
  for(const entry of decisions.decisions){
    const item=plan.items.find(a=>a.id===entry?.id);
    if(!item||!item.edit||seen.has(entry.id)||!['übernehmen','nicht übernehmen'].includes(entry.choice))
      fail('Eine Entscheidung ist unbekannt, nicht möglich oder doppelt vorhanden.');
    if(Object.keys(entry).some(k=>!['id','choice','text','order'].includes(k)))fail('Eine Entscheidung enthält unbekannte Angaben.');
    seen.add(entry.id);
    if(entry.choice==='nicht übernehmen')continue;
    if(item.order){
      if(entry.text!==undefined||!Array.isArray(entry.order)||entry.order.length!==item.order.length||
         entry.order.some(i=>!Number.isInteger(i)||i<0||i>=item.order.length)||
         new Set(entry.order).size!==entry.order.length||entry.order.every((i,j)=>i===j))
        fail('Die neue Reihenfolge fehlt oder enthält nicht genau die gezeigten Nachbarn.');
      selected.push([item,entry.order]);continue;
    }
    if(entry.order!==undefined)fail('Für diese Änderung ist keine Reihenfolge vorgesehen.');
    const value=typeof entry.text==='string'?entry.text.trim():null;
    if(item.ask&&(!value||value.length>2000||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value)))
      fail('Für '+item.condition+' fehlt eine gültige Eingabe.');
    if(!item.ask&&entry.text!==undefined)fail('Für diese Änderung ist keine Eingabe vorgesehen.');
    if(item.options&&!item.options.includes(value))fail('Die gewählte Eingabe ist nicht vorgesehen.');
    selected.push([item,value]);
  }
  const order=new Map(plan.items.map((a,i)=>[a.id,i]));
  return selected.sort(([a],[b])=>order.get(a.id)-order.get(b.id));
}
function compareFindings(before, after, key, message) {
  const counts=new Map();
  for(const f of before){const k=key(f);counts.set(k,(counts.get(k)??0)+1);}
  for(const f of after){const k=key(f), n=counts.get(k)??0;if(!n)fail(message);counts.set(k,n-1);}
}
function nodeKey(d,n) {
  const marks=[];
  const add=x=>{
    for(const m of x.marks)marks.push([m.page,d.c.pages[m.page-1]?.marks.indexOf(m)]);
    for(const ch of x.children)add(ch);
  };
  add(n);
  return JSON.stringify(marks.sort(([a,b],[c,d])=>a-c||b-d));
}
function actionKey(d,a) {
  const match=a.anchor.match(/^(node|grid):(\d+)$/);
  const n=match&&d.c.nodes[Number(match[2])];
  return a.condition+' '+(n?match[1]+':'+nodeKey(d,n):a.anchor);
}
export function prove(before, candidate, expected, selected, tmp) {
  const after=inspect(candidate);
  if(!equal(pageData(before),pageData(after))||!equal(extracted(before),extracted(after)))
    fail('Nachweis fehlgeschlagen: Seiteninhalt oder gelesener Seitentext hat sich geändert.');
  samePixels(before.file,candidate,tmp,before.c.pages.length);
  if(!equal(documentData(expected),documentData(after.raw)))
    fail('Nachweis fehlgeschlagen: Die neue Datei enthält nicht genau die genehmigten Änderungen.');
  const findings=detect(after);
  for(const [a,v] of selected){
    if(findings.some(b=>actionKey(before,a)===actionKey(after,b)))
      fail('Nachweis fehlgeschlagen: Der Hinweis '+a.condition+' besteht weiterhin.');
    if(a.edit.op==='title'&&titleSlot(after)?.title!==v)
      fail('Nachweis fehlgeschlagen: Der genehmigte Titel ist nicht lesbar.');
    if(a.edit.op==='formula') {
      const old=before.c.nodes[Number(a.anchor.split(':')[1])], key=nodeKey(before,old);
      const n=after.c.nodes.find(x=>x.role==='/Formula'&&nodeKey(after,x)===key);
      if(n?.role!=='/Formula'||pdfString(after.c.get(n.dict['/Alt']))!==v||n.dict['/ActualText']!==undefined)
        fail('Nachweis fehlgeschlagen: Die Formelbeschreibung ist nicht lesbar.');
    }
  }
  compareFindings(detect(before).map(a=>actionKey(before,a)),findings.map(a=>actionKey(after,a)),f=>f,
    'Nachweis fehlgeschlagen: Ein neuer Reparaturhinweis ist aufgetaucht.');
  compareFindings(before.fileChecks.findings,after.fileChecks.findings,
    f=>JSON.stringify([f.condition,f.page,f.why]),'Nachweis fehlgeschlagen: Eine Dateiregel meldet einen neuen Hinweis.');
  // The number of unanswered technical checks may shrink, never increase.
  compareFindings(before.fileChecks.abstained,after.fileChecks.abstained,
    f=>f.condition,'Nachweis fehlgeschlagen: Eine Dateiregel konnte neu nicht ausgeführt werden.');
  compareFindings(guideRules(before.c),guideRules(after.c),
    f=>JSON.stringify([f.condition,f.page,f.evidence]),'Nachweis fehlgeschlagen: PDF Guide meldet einen neuen Hinweis.');
  compareFindings(before.c.issues,after.c.issues,x=>x,
    'Nachweis fehlgeschlagen: Ein neuer Teil der Lesestruktur konnte nicht gelesen werden.');
  return after;
}
export function runApply(o,{testMutate}={}) {
  const supplied=readJSONFile(o.plan), decisions=readJSONFile(o.decisions);
  return inTemp(dirname(o.out),tmp=>{
    const d=inspect(snapshot(o.file,tmp));
    if(d.pdfHash!==supplied?.pdfHash)fail('Die PDF hat sich seit der Planung geändert oder gehört nicht zu diesem Plan.');
    const plan=buildPlan(d,supplied.report);
    if(!equal(plan,supplied))fail('Der Plan stimmt nicht mit der Datei oder den Regeln überein.');
    const selected=choose(plan,decisions);
    if(!selected.length)return {created:false};
    const expected=patch(d,selected);
    if(!equal(pageData(d),pageData(d,expected)))fail('Mindestens eine Änderung würde gemeinsam genutzte Seitendaten berühren.');
    const candidate=writeCandidate(d,expected,tmp);
    if(testMutate)testMutate(candidate,d,tmp);
    const after=prove(d,candidate,expected,selected,tmp);
    const receipt=join(tmp,'nachweis.md');
    const safe=v=>v.replace(/[<>\x60*_]/g,' ');
    const lines=selected.map(([a,v])=>'- '+a.condition+(a.page?' (Seite '+a.page+')':'')+': '+
      (a.order?'Neue Folge (Nummern aus der vorherigen Liste): '+v.map(i=>i+1).join(', ')+'.':
        a.change+(v?' Eingabe: '+safe(v):'')));
    writeFileSync(receipt,[
      '# Nachweis zur PDF-Reparatur','',...lines,'',
      'qpdf hat die neue Datei ohne Warnung gelesen. Alle '+d.c.pages.length+' Seiten haben bei 144 dpi exakt dieselben Bildpunkte.',
      'Seiteninhalt und ausgelesener Seitentext sind unverändert. Genau die genehmigten Änderungen sind gespeichert. Die wiederholten lokalen Regeln melden keine neuen Hinweise.',
      'Dies bestätigt keine Barrierefreiheit und keine Übereinstimmung mit PDF/UA. Die Originaldatei wurde nicht geändert.','',
      'Original (SHA-256): '+d.pdfHash,'Neue Datei (SHA-256): '+after.pdfHash,''
    ].join('\n'),{mode:0o600});
    // Both names are exclusive. On any failure, only our own newly linked file is removed.
    linkSync(candidate,o.out);
    try {linkSync(receipt,o.out+'.nachweis.md');} catch(e) {unlinkSync(o.out);throw e;}
    return {created:true,changes:selected.length,pages:d.c.pages.length};
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try{
    const r=runApply(args(process.argv.slice(2),['--plan','--decisions','--out']));
    console.log(r.created?'Neue PDF geprüft. Der Nachweis liegt neben der Datei.':'Nichts übernommen. Keine neue PDF geschrieben.');
  }catch(e){console.error('Reparatur abgebrochen: '+(e.code?'Datei nicht lesbar oder Ausgabename bereits belegt.':e.message));process.exitCode=1;}
}
