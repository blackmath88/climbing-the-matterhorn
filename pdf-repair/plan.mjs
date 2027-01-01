#!/usr/bin/env node
import {linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {basename} from 'node:path';
import {detect} from './rules.mjs';
import {fail, hash, inspect, inTemp, json, snapshot} from './pdf.mjs';
import {planHTML} from './screen.mjs';

const text = (value,max) => typeof value==='string'?value.slice(0,max).replace(/[\p{Cc}\p{Cf}]/gu,' '):'';
const conditionOK=s=>typeof s==='string' && /^(?:\d{2}-\d{3}|veraPDF:UA1:\d+(?:\.\d+)*-\d+)$/.test(s);
export function reportData(report, pages) {
  if(report?.version!==1||report.pageCount!==pages||!Array.isArray(report.findings)||report.findings.length>10000)
    fail('Kein passender Bericht von PDF Guide (Version 1 und Seitenzahl prüfen).');
  return report.findings.map(f=>{
    if(!conditionOK(f?.condition)||f.page!=null&&(!Number.isInteger(f.page)||f.page<1||f.page>pages))
      fail('Der Bericht enthält einen ungültigen Hinweis.');
    return {id:text(f.id,80),condition:f.condition,page:f.page??null,
      place:{object:text(f.place?.object,80)},label:text(f.label,240),
      meaning:text(f.meaning,400),evidence:(Array.isArray(f.evidence)?f.evidence:[]).slice(0,3).map(s=>text(s,280))};
  });
}
function outside(f, index) {
  const c=f.condition, family=c.slice(0,2);
  let action='Prüfen Sie die Stelle im Ausgangsprogramm und exportieren Sie danach eine neue PDF mit Lesestruktur.';
  if(family==='06'&&c==='06-002')
    action='Nur die herausgebende Stelle darf nach eigener Prüfung die PDF/UA-Angabe setzen. Geben Sie die Erklärung im Ausgangsprogramm ausdrücklich frei. Dieses Werkzeug trägt sie nicht ein.';
  if(family==='31'||family==='10') action='Prüfen Sie Schrift und Zeichen im Ausgangsprogramm und betten Sie die richtige Schrift beim Export ein.';
  if(family==='03'||family==='05'||['28-014','28-015'].includes(c)) action='Prüfen oder entfernen Sie Blitzlicht, Ton oder Film im Ausgangsprogramm und exportieren Sie neu.';
  if(c==='07-001'||c==='07-002') action='Prüfen Sie die eingebauten Befehle im Ausgangsprogramm und exportieren Sie möglichst ohne Skripte.';
  if(['01-001','18-001','18-002','28-018'].includes(c)) action='Entscheiden Sie im Ausgangsprogramm selbst, ob der Inhalt weggelassen werden darf. Hier wird nichts als Dekoration markiert.';
  return {condition:c,object:f.place.object||null,anchor:'report:'+index,page:f.page,
    title:f.label||'Hinweis aus dem Bericht',before:f.evidence[0]||f.meaning||'Die Lesestelle lässt sich nicht sicher bestimmen.',
    after:'Hier wird nichts geändert.',change:action,edit:null,ask:null,kind:'outside',certainty:'Aus diesem Hinweis nicht sicher reparierbar'};
}
export function buildPlan(d, report) {
  const pages=d.c.pages.length;
  const findings=reportData(report,pages);
  const actions=detect(d,findings).map(a=>({...a,from:[]}));
  for(const [i,f] of findings.entries()){
    const hits=actions.filter(a=>(a.condition===f.condition||a.aliases?.includes(f.condition)) &&
      (!f.place.object||a.object===f.place.object) &&
      (!f.page||a.page===f.page||a.anchor==='title'||a.anchor.startsWith('cycle:')));
    if(hits.length)for(const a of hits)a.from.push(f.id);
    else actions.push({...outside(f,i),from:[f.id]});
  }
  const items=actions.map(a=>({...a,id:hash(json([a.condition,a.anchor])).slice(0,24)}));
  const payload={version:1,pdfHash:d.pdfHash,pageCount:pages,report:{version:1,pageCount:pages,findings},items};
  return {...payload,planId:hash(json(payload))};
}
export function readJSONFile(file) {
  const buffer=readFileSync(file);
  if(buffer.length>16*1024*1024)fail('Die JSON-Datei ist zu gross.');
  try {return JSON.parse(buffer);} catch {fail('Eine JSON-Datei ist ungültig.');}
}
export function args(argv, required, switches=[]) {
  const [file,...rest]=argv;
  if(!file||file.startsWith('--'))fail('Bitte zuerst die PDF-Datei angeben.');
  const o={file:resolve(file)};
  for(let i=0;i<rest.length;i++){
    const key=rest[i];
    if(!key.startsWith('--')||Object.hasOwn(o,key.slice(2)))fail('Ungültige oder doppelte Option.');
    if(switches.includes(key))o[key.slice(2)]=true;
    else if(required.includes(key)&&rest[i+1]&&!rest[i+1].startsWith('--'))o[key.slice(2)]=resolve(rest[++i]);
    else fail('Ungültige Option oder fehlender Dateiname.');
  }
  if(!required.every(k=>o[k.slice(2)]))fail('Erforderliche Optionen: '+required.join(', ')+'.');
  return o;
}
export function runPlan({file,report,out}) {
  return inTemp(null,tmp=>{
    const plan=buildPlan(inspect(snapshot(file,tmp)),readJSONFile(report));
    mkdirSync(out,{recursive:true,mode:0o700});
    return inTemp(out,staging=>{
      const p=join(staging,'plan.json'), h=join(staging,'plan.html');
      writeFileSync(p,json(plan),{mode:0o600});
      writeFileSync(h,planHTML(plan,basename(file)),{mode:0o600});
      const final=join(out,'plan.json');
      linkSync(p,final);
      try { linkSync(h,join(out,'plan.html')); } catch(e) { unlinkSync(final); throw e; }
      return plan;
    });
  });
}
if(import.meta.main) {
  try{
    const p=runPlan(args(process.argv.slice(2),['--report','--out']));
    console.log(p.items.length+' Hinweise im Plan. Es wurde noch keine PDF geändert.');
  }catch(e){console.error('Plan abgebrochen: '+(e.code?'Datei nicht lesbar oder Ausgabe bereits vorhanden.':e.message));process.exitCode=1;}
}
