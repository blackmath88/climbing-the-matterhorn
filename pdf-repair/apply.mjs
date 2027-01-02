#!/usr/bin/env node
import {linkSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as equal} from 'node:util';
import {rules as guideRules} from '../pdf-guide/findings.mjs';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {args, buildPlan, readJSONFile} from './plan.mjs';
import {detect, patch} from './rules.mjs';
import {dict, documentData, extracted, fail, inspect, inTemp, pageData, ref, samePixels, snapshot, writeCandidate} from './pdf.mjs';
import {titleSlot} from './title.mjs';
import {hasPageEdit, stagePageRepairs} from './page-repairs.mjs';
import {provePages, proveTree, usedParentKeys} from './page-proof.mjs';
import {proveVera} from './page-vera.mjs';
import {figureWriteData} from './page-figure.mjs';
import {entryPagePreflight} from './easy-entries.mjs';
import {tagPagePreflight} from './easy-tags.mjs';
import {expectedReadout, fontPagePreflight} from './easy-font.mjs';
import {localPagePreflight} from './easy-refusals.mjs';
import {auditVera,noVeraIncrease} from './easy-audit.mjs';
import {gridFormPreflight} from './grid-form.mjs';
import {widePagePreflight} from './wide-annotations.mjs';

export function choose(plan, decisions) {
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
export function prove(before, candidate, expected, selected, tmp, pageEdits=null, base=expected) {
  const after=inspect(candidate);
  if(selected.some(([a])=>a.edit.op==='grid-form'&&a.edit.copy))proveTree(after);
  if(!pageEdits?.length&&(!equal(pageData(before,expected),pageData(after))||!equal(expectedReadout(before,expected,selected),extracted(after))))
    fail('Nachweis fehlgeschlagen: Seiteninhalt oder gelesener Seitentext hat sich geändert.');
  if(!equal(documentData(expected),documentData(after.raw)))
    fail('Nachweis fehlgeschlagen: Die neue Datei enthält nicht genau die genehmigten Änderungen.');
  if(pageEdits)provePages(before,after,pageEdits,tmp,base,orphanAllowance(before,after,expected));
  else samePixels(before.file,candidate,tmp,before.c.pages.length);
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
  if(pageEdits)proveVera(before.file,candidate);
  return after;
}
// Die neue Datei enthält genau die geplanten Objekte, aber mit neuen Nummern. Beide Graphen werden gemeinsam durchlaufen.
function objectMap(from, to) {
  const map=new Map(), queue=['/Root','/Info'].map(k=>[from.trailer.value[k],to.trailer.value[k]]);
  const isRef=x=>typeof x==='string'&&/^\d+ \d+ R$/.test(x);
  while(queue.length){
    const [a,b]=queue.pop();
    if(isRef(a)&&isRef(b)){
      if(map.has(a))continue;
      map.set(a,b);
      const x=from['obj:'+a], y=to['obj:'+b];
      queue.push([x?.value??x?.stream?.dict,y?.value??y?.stream?.dict]);
    }else if(a&&b&&typeof a==='object'&&typeof b==='object')for(const k of Object.keys(a))queue.push([a[k],b[k]]);
  }
  return map;
}
// Die gespeicherte Zuordnung war schon ohne lebenden Gegenverweis. Sie darf nur
// unverändert bleiben: gleicher Schlüssel, gleicher Wert und gleiche Besitzer.
export function orphanAllowance(before,after,expected) {
  const live=usedParentKeys(before), mapped=objectMap(expected,after.raw);
  const inverse=new Map([...mapped].map(([a,b])=>[b,a]));
  const rebase=x=>ref(x)?inverse.get(x):Array.isArray(x)?x.map(rebase):dict(x)?
    Object.fromEntries(Object.entries(x).map(([k,v])=>[k,rebase(v)])):x;
  const claims=raw=>{
    const found=new Map();
    for(const [name,obj] of Object.entries(raw))for(const field of ['/StructParent','/StructParents']){
      const key=(obj.value??obj.stream?.dict)?.[field];
      if(!Number.isSafeInteger(key))continue;
      if(!found.has(key))found.set(key,[]);
      found.get(key).push([name,obj]);
    }
    return found;
  };
  const prior=claims(before.raw), staged=claims(expected);
  const untouched=(x,seen=new Set())=>{
    if(ref(x)){
      if(seen.has(x))return false;
      seen.add(x);
      const a=before.raw['obj:'+x];
      return !!a&&equal(a,expected['obj:'+x])&&(!Array.isArray(a.value)||untouched(a.value,seen));
    }
    return !Array.isArray(x)||x.every(v=>untouched(v,new Set(seen)));
  };
  return (key,value)=>{
    const old=before.c.parentTree.get(key);
    return before.c.parentTree.has(key)&&!live.has(key)&&equal(old,rebase(value))&&
      untouched(old)&&equal(prior.get(key),staged.get(key));
  };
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
    const newPath=hasPageEdit(selected), onPage=([a])=>a.edit.op.startsWith('page-');
    // Änderungen ohne Eingriff in die Seite zuerst, Seitenmarkierungen darüber. Kein Objekt darf von beiden geändert werden.
    const first=selected.filter(x=>!onPage(x)||x[0].edit.op==='page-wide-link'), expected=patch(d,first);
    const immutable=localPagePreflight(d,fontPagePreflight(d,tagPagePreflight(d,entryPagePreflight(d,expected,first),first),first),first);
    if(!equal(pageData(d),pageData(d,widePagePreflight(d,gridFormPreflight(d,immutable,first),first))))fail('Mindestens eine Änderung würde gemeinsam genutzte Seitendaten berühren.');
    const base=newPath?structuredClone(expected):expected;
    const pageEdits=newPath?stagePageRepairs(d,expected,selected.filter(onPage)):selected.some(([a])=>a.pageProof)?[]:null;
    if(newPath&&Object.keys(expected).some(k=>!equal(d.raw[k],base[k])&&!equal(base[k],expected[k])))
      fail('Zwei ausgewählte Änderungen betreffen dieselbe Stelle. Bitte übernehmen Sie eine davon und laden Sie danach die neue PDF.');
    const candidate=writeCandidate(d,newPath?figureWriteData(expected,selected):expected,tmp);
    if(testMutate)testMutate(candidate,d,tmp);
    const after=prove(d,candidate,expected,selected,tmp,pageEdits,base);
    const extraVera=selected.some(([a])=>a.orderFirst||a.edit.wideRoles||a.edit.op.startsWith('grid-')||a.edit.op.startsWith('note-')&&a.edit.op!=='note-id'||a.condition==='19-002');
    if(o.verapdf||extraVera){const vera=auditVera([d.file,candidate]);noVeraIncrease(vera.get(d.file),vera.get(candidate));}
    const receipt=join(tmp,'nachweis.md');
    const safe=v=>v.replace(/[<>\x60*_]/g,' ');
    const lines=selected.map(([a,v])=>'- '+a.condition+(a.page?' (Seite '+a.page+')':'')+': '+
      (a.order?'Neue Folge (Nummern aus der vorherigen Liste): '+v.map(i=>i+1).join(', ')+'.':
        a.change+(v?' Eingabe: '+safe(v):'')));
    writeFileSync(receipt,[
      '# Nachweis zur PDF-Reparatur','',...lines,'',
      'qpdf hat die neue Datei ohne Warnung gelesen. Alle '+d.c.pages.length+' Seiten haben bei 144 dpi exakt dieselben Bildpunkte.',
      (pageEdits?.length?'Die genehmigten unsichtbaren Seitenmarkierungen sind geändert. Die Zeichen, Abstände und übrigen Seitenbefehle sind geprüft. Die Lesestruktur und die Elterntabelle stimmen überein. ':
        (selected.some(([a])=>a.edit.op==='grid-form')?'Nur die freigegebenen Zeichnungsaufrufe und Markierungen sind geändert. ':'Die Seitenströme sind unverändert. ')+(selected.some(([a])=>a.edit.op==='easy-font')?'Nur die freigegebene Zeichenzuordnung ändert den ausgelesenen Text. ':'Der ausgelesene Seitentext ist unverändert. '))+
        'Genau die genehmigten Änderungen sind gespeichert. Die wiederholten lokalen Regeln melden keine neuen Hinweise.',
      ...(pageEdits||o.verapdf||extraVera?['veraPDF meldet keine zusätzliche Regelverletzung.']:[]),
      'Dies bestätigt keine Barrierefreiheit und keine Übereinstimmung mit PDF/UA. Die Originaldatei wurde nicht geändert.','',
      'Original (SHA-256): '+d.pdfHash,'Neue Datei (SHA-256): '+after.pdfHash,''
    ].join('\n'),{mode:0o600});
    // Both names are exclusive. On any failure, only our own newly linked file is removed.
    linkSync(candidate,o.out);
    try {linkSync(receipt,o.out+'.nachweis.md');} catch(e) {unlinkSync(o.out);throw e;}
    return {created:true,changes:selected.length,pages:d.c.pages.length,...(o.trace?{objects:objectMap(expected,after.raw)}:{})};
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const {runSteps}=await import('./steps.mjs');
  try{
    const r=runSteps(args(process.argv.slice(2),['--plan','--decisions','--out'],['--verapdf']));
    console.log(r.created?'Neue PDF geprüft. Der Nachweis liegt neben der Datei.':'Nichts übernommen. Keine neue PDF geschrieben.');
  }catch(e){console.error('Reparatur abgebrochen: '+(e.code?'Datei nicht lesbar oder Ausgabename bereits belegt.':e.message));process.exitCode=1;}
}
