#!/usr/bin/env node
import {linkSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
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
    if(Object.keys(entry).some(k=>!['id','choice','text'].includes(k)))fail('Eine Entscheidung enthält unbekannte Angaben.');
    seen.add(entry.id);
    if(entry.choice==='nicht übernehmen')continue;
    const value=typeof entry.text==='string'?entry.text.trim():null;
    if(item.ask&&(!value||value.length>2000||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value)))
      fail('Für '+item.condition+' fehlt eine gültige Eingabe.');
    if(!item.ask&&entry.text!==undefined)fail('Für diese Änderung ist keine Eingabe vorgesehen.');
    selected.push([item,value]);
  }
  return selected;
}
function compareFindings(before, after, key, message) {
  const counts=new Map();
  for(const f of before){const k=key(f);counts.set(k,(counts.get(k)??0)+1);}
  for(const f of after){const k=key(f), n=counts.get(k)??0;if(!n)fail(message);counts.set(k,n-1);}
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
    if(findings.some(b=>a.condition===b.condition&&a.anchor===b.anchor))
      fail('Nachweis fehlgeschlagen: Der Hinweis '+a.condition+' besteht weiterhin.');
    if(a.edit.op==='title'&&titleSlot(after)?.title!==v)
      fail('Nachweis fehlgeschlagen: Der genehmigte Titel ist nicht lesbar.');
    if(a.edit.op==='formula') {
      const n=after.c.nodes[Number(a.anchor.split(':')[1])];
      if(n?.role!=='/Formula'||pdfString(after.c.get(n.dict['/Alt']))!==v||n.dict['/ActualText']!==undefined)
        fail('Nachweis fehlgeschlagen: Die Formelbeschreibung ist nicht lesbar.');
    }
  }
  compareFindings(detect(before),findings,f=>f.condition+' '+f.anchor,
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
    if(!selected.length&&!o['force-empty'])return {created:false};
    const expected=patch(d,selected);
    if(!equal(pageData(d),pageData(d,expected)))fail('Mindestens eine Änderung würde gemeinsam genutzte Seitendaten berühren.');
    const candidate=writeCandidate(d,expected,tmp);
    if(testMutate)testMutate(candidate,d,tmp);
    const after=prove(d,candidate,expected,selected,tmp);
    const receipt=join(tmp,'nachweis.md');
    let lines=selected.map(([a,v])=>'- '+a.condition+(a.page?' (Seite '+a.page+')':'')+': '+a.change+(v?' Eingabe: '+v.replace(/[<>\x60*_]/g,' ') : ''));
    if(!lines.length)lines=['- Keine Änderung. Die Ausgabedatei ist eine Kopie.'];
    writeFileSync(receipt,[
      '# Nachweis zur PDF-Reparatur','',...lines,'',
      'qpdf hat die neue Datei ohne Warnung gelesen. Alle '+d.c.pages.length+' Seiten haben bei 144 dpi exakt dieselben Bildpunkte.',
      'Seiteninhalt und ausgelesener Seitentext sind unverändert. Die ausgewählten technischen Hinweise sind weg; die ausgeführten Regeln melden keine neuen Hinweise.',
      'Dies bestätigt keine Barrierefreiheit und keine Übereinstimmung mit PDF/UA. Die Originaldatei wurde nicht geändert.','',
      'Original (SHA-256): '+d.pdfHash,'Neue Datei (SHA-256): '+after.pdfHash,''
    ].join('\n'),{mode:0o600});
    // Both names are exclusive. On any failure, only our own newly linked file is removed.
    linkSync(candidate,o.out);
    try {linkSync(receipt,o.out+'.nachweis.md');} catch(e) {unlinkSync(o.out);throw e;}
    return {created:true,changes:selected.length,pages:d.c.pages.length};
  });
}
if(import.meta.main) {
  try{
    const r=runApply(args(process.argv.slice(2),['--plan','--decisions','--out'],['--force-empty']));
    console.log(r.created?'Neue PDF geprüft. Der Nachweis liegt neben der Datei.':'Nichts übernommen. Keine neue PDF geschrieben.');
  }catch(e){console.error('Reparatur abgebrochen: '+(e.code?'Datei nicht lesbar oder Ausgabename bereits belegt.':e.message));process.exitCode=1;}
}
