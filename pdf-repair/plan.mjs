#!/usr/bin/env node
import {linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {detect} from './rules.mjs';
import {fail, hash, inspect, inTemp, json, snapshot, tool} from './pdf.mjs';
import {planHTML} from './screen.mjs';
import {proposeFinding} from './finding-repairs.mjs';
import {proposePage} from './page-repairs.mjs';
const reviewPageProof=new Set(['01-001','18-001','16-003','15-001','15-002','15-003','13-004']);
import {localizeVera} from './easy-vera.mjs';
import {proposeEntry} from './easy-entries.mjs';
import {proposeTag} from './easy-tags.mjs';
import {fontPicture, proposeFont} from './easy-font.mjs';
import {localAfter,localBefore} from './easy-refusals.mjs';
import {referenceAction} from './note-references.mjs';
import {fieldAction,linkAction} from './note-links.mjs';
import {positionAction} from './note-form-position.mjs';
import {nestingAction} from './note-nesting.mjs';
import {extendedEntryAction,mapFindings} from './note-entries.mjs';
import {proposeGridTable} from './grid-table.mjs';
import {proposeGridOrder} from './grid-order.mjs';
import {proposeGridLayout} from './grid-layout.mjs';
import {proposeGridForm} from './grid-form.mjs';
import {proposeGridActual} from './grid-actual.mjs';
import {proposeWidePlacement} from './wide-placements.mjs';
import {proposeWideHeaders} from './wide-headers.mjs';
import {proposeWideAnnotation} from './wide-annotations.mjs';
import {proposeWideOrder} from './wide-order.mjs';
import {proposeWideRoles} from './wide-roles.mjs';
import {proposeWideNesting,wideListFindings} from './wide-nesting.mjs';
import {proposeWidePage} from './wide-pages.mjs';
import {proposeWideEntry} from './wide-entries.mjs';

const text = (value,max) => typeof value==='string'?value.slice(0,max).replace(/[\p{Cc}\p{Cf}]/gu,' '):'';
const conditionOK=s=>typeof s==='string' && /^(?:\d{2}-\d{3}|veraPDF:UA1:\d+(?:\.\d+)*-\d+)$/.test(s);
const boxOK=b=>Array.isArray(b)&&b.length===4&&b.every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&b[2]>b[0]&&b[3]>b[1];
export function reportData(report, pages) {
  if(report?.version!==1||report.pageCount!==pages||!Array.isArray(report.findings)||report.findings.length>10000)
    fail('Kein passender Bericht von PDF Guide (Version 1 und Seitenzahl prüfen).');
  return report.findings.map(f=>{
    if(!conditionOK(f?.condition)||f.page!=null&&(!Number.isInteger(f.page)||f.page<1||f.page>pages))
      fail('Der Bericht enthält einen ungültigen Hinweis.');
    return {id:text(f.id,80),condition:f.condition,page:f.page??null,
      place:{object:text(f.place?.object,80),anchor:text(f.place?.anchor,80),
        box:boxOK(f.place?.box)?f.place.box:null},label:text(f.label,240),
      meaning:text(f.meaning,400),evidence:(Array.isArray(f.evidence)?f.evidence:[]).slice(0,3).map(s=>text(s,280))};
  });
}
function outside(f, index, reason) {
  const c=f.condition, family=c.slice(0,2);
  let action='Prüfen Sie die Stelle im Ausgangsprogramm und exportieren Sie danach eine neue PDF mit Lesestruktur.';
  if(family==='06'&&c==='06-002')
    action='Nur die herausgebende Stelle darf nach eigener Prüfung die PDF/UA-Angabe setzen. Geben Sie die Erklärung im Ausgangsprogramm ausdrücklich frei. Dieses Werkzeug trägt sie nicht ein.';
  if(c==='veraPDF:UA1:7.9-2')
    action='Prüfen Sie bei den einzeln markierten Anmerkungen, welche die bisherige Kennung behalten muss. Diese Sammelmeldung allein nennt keine eindeutige Stelle.';
  if(c==='28-011')action='Kennzeichnen Sie den Linktext im Ausgangsprogramm getrennt vom umgebenden Text und exportieren Sie neu.';
  if(c==='28-010')action='Ordnen Sie das Formularfeld im Ausgangsprogramm seiner sichtbaren Beschriftung zu und exportieren Sie neu.';
  if(['19-001','19-002','19-003'].includes(c))action='Prüfen Sie im Ausgangsprogramm die Zuordnung zwischen Verweis und Anmerkung und exportieren Sie neu.';
  if(family==='31'||family==='10') action='Prüfen Sie Schrift und Zeichen im Ausgangsprogramm und betten Sie die richtige Schrift beim Export ein.';
  if(family==='03'||family==='05'||['28-014','28-015'].includes(c)) action='Prüfen oder entfernen Sie Blitzlicht, Ton oder Film im Ausgangsprogramm und exportieren Sie neu.';
  if(c==='07-001'||c==='07-002') action='Prüfen Sie die eingebauten Befehle im Ausgangsprogramm und exportieren Sie möglichst ohne Skripte.';
  if(['01-001','18-001','18-002','28-018'].includes(c)) action='Entscheiden Sie im Ausgangsprogramm selbst, ob der Inhalt weggelassen werden darf. Hier wird nichts als Dekoration markiert.';
  return {condition:c,object:f.place.object||null,anchor:'report:'+index,page:f.page,
    title:f.label||'Hinweis aus dem Bericht',before:f.evidence[0]||f.meaning||'Die Lesestelle lässt sich nicht sicher bestimmen.',
    after:'Hier wird nichts geändert.',change:reason&&['28-010','28-011','19-001','19-002','19-003'].includes(c)?reason+' '+action:reason??action,
    edit:null,ask:null,kind:'outside',certainty:'Aus diesem Hinweis nicht sicher reparierbar'};
}
export function withChecked(report, checked) {
  const identity=hash(JSON.stringify(report)).slice(0,20);
  if(checked?.version!==1||checked.bericht!==identity||!Array.isArray(checked.entscheidungen)||!Array.isArray(report?.findings))
    fail('Die Entscheidungen von PDF Guide gehören nicht zu diesem Bericht.');
  const ids=new Map(report.findings.map((f,i)=>[f.id??'hinweis-'+(i+1),i]));
  if(ids.size!==report.findings.length)fail('Der Bericht enthält doppelte Hinweisnummern.');
  const seen=new Set(), excluded=new Set();
  for(const a of checked.entscheidungen){
    if(!ids.has(a?.findingId)||seen.has(a.findingId)||!['stimmt','stimmt nicht','unklar'].includes(a.entscheidung))
      fail('Eine Entscheidung von PDF Guide ist unbekannt, ungültig oder doppelt.');
    seen.add(a.findingId);
    if(a.entscheidung==='stimmt nicht')excluded.add(ids.get(a.findingId));
  }
  return {...report,findings:report.findings.filter((_,i)=>!excluded.has(i))};
}
export function buildPlan(d, report) {
  const pages=d.c.pages.length;
  const findings=reportData(report,pages);
  for(const f of [...mapFindings(d),...wideListFindings(d)])if(findings.length<10000&&!findings.some(a=>a.id===f.id))findings.push(f);
  const legacy=detect(d,findings);
  const actions=[];
  function add(a,f) {
    const same=actions.find(x=>x.anchor===a.anchor&&(x.condition===a.condition||
      a.anchor==='document-language'&&json(x.edit)===json(a.edit)));
    if(same){if(!same.from.includes(f.id))same.from.push(f.id);}
    else actions.push({...a,...(a.edit&&!a.page?{page:1}:{}),from:[f.id]});
  }
  for(const [i,f] of findings.flatMap(f=>localizeVera(d,f,legacy)).entries()){
    const placement=proposeWidePlacement(d,f)??proposeWideHeaders(d,f)??proposeWideAnnotation(d,f)??proposeWideOrder(d,f)??proposeWideRoles(d,f)??proposeWideNesting(d,f)??proposeWidePage(d,f)??proposeWideEntry(d,f);
    if(placement){add(placement.edit?placement:outside(f,i,placement.reason),f);continue;}
    // Fehlen Zuordnungen in der ganzen Tabelle, hilft die Reparatur der ganzen Tabelle mehr als eine einzelne Zelle.
    const whole=f.condition==='15-005'?proposePage(d,f):null;
    const grid=(whole?.edit?whole:null)??proposeGridTable(d,f)??proposeGridOrder(d,f)??proposeGridLayout(d,f)??proposeGridForm(d,f)??proposeGridActual(d,f);
    const note=referenceAction(d,f)??linkAction(d,f)??fieldAction(d,f)??positionAction(d,f)??nestingAction(d,f);
    const own=(grid?.edit?grid:note?.edit?note:grid??note)??localBefore(d,f)??extendedEntryAction(d,f)??proposeEntry(d,f)??proposeFont(d,f)??proposeTag(d,f);
    const prior=own?.edit||own?.blocked||own===grid&&grid?own:proposeFinding(d,f.condition==='14-002'?{...f,condition:'14-003'}:f)??own;
    const early=prior?.edit&&prior!==own&&f.place.box&&reviewPageProof.has(f.condition)?{...prior,pageProof:true}:prior;
    // Eine neue Abbildung braucht ihren Bildbereich. Den setzt nur die Reparatur auf der Seite.
    const figure=!early?.edit&&f.condition==='13-001'?proposePage(d,f):null;
    const last=early?.edit?early:figure?.edit?figure:localAfter(d,f)??early;
    // Seitenmarkierungen ändert das Werkzeug sonst nur, wenn es ohne diesen Eingriff nicht geht.
    const page=grid||last?.edit?null:proposePage(d,f);
    const proposed=page?.edit?page:last??page;
    if(proposed?.edit)proposed.condition=f.condition;
    if(proposed) {add(proposed.edit?proposed:outside(f,i,proposed.reason),f);continue;}
    const hits=legacy.filter(a=>(a.condition===f.condition||a.aliases?.includes(f.condition)) &&
      (!f.place.object||a.object===f.place.object) &&
      (!f.page||a.page===f.page||a.anchor==='title'||a.anchor.startsWith('cycle:')));
    if(hits.length===1)add(hits[0],f);
    else add(outside(f,i,hits.length?'Mehrere mögliche Stellen. Keine wird ohne eindeutigen Hinweis geändert.':null),f);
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
export function args(argv, required, switches=[], optional=[]) {
  const [file,...rest]=argv;
  if(!file||file.startsWith('--'))fail('Bitte zuerst die PDF-Datei angeben.');
  const o={file:resolve(file)};
  for(let i=0;i<rest.length;i++){
    const key=rest[i];
    if(!key.startsWith('--')||Object.hasOwn(o,key.slice(2)))fail('Ungültige oder doppelte Option.');
    if(switches.includes(key))o[key.slice(2)]=true;
    else if((required.includes(key)||optional.includes(key))&&rest[i+1]&&!rest[i+1].startsWith('--'))o[key.slice(2)]=resolve(rest[++i]);
    else fail('Ungültige Option oder fehlender Dateiname.');
  }
  if(!required.every(k=>o[k.slice(2)]))fail('Erforderliche Optionen: '+required.join(', ')+'.');
  return o;
}
export function runPlan({file,report,out,checked}) {
  return inTemp(null,tmp=>{
    const d=inspect(snapshot(file,tmp)), data=readJSONFile(report);
    const plan=buildPlan(d,checked?withChecked(data,readJSONFile(checked)):data);
    const images=new Map();
    let remaining=24*1024*1024;
    for(const page of new Set(plan.items.map(a=>a.page).filter(Boolean))) {
      const jpg=tool('pdftoppm',['-cropbox','-singlefile','-scale-to','950','-jpeg','-f',String(page),'-l',String(page),d.file],
        'Das Seitenbild konnte nicht erstellt werden.');
      remaining-=Math.ceil(jpg.length/3)*4*plan.items.filter(a=>a.page===page).length;
      if(remaining<0)fail('Zu viele Seitenbilder für einen lokalen Plan. Teilen Sie den Bericht auf.');
      images.set(page,jpg.toString('base64'));
    }
    const pictures=plan.items.filter(a=>a.edit?.op==='easy-font');
    if(pictures.length>64)fail('Zu viele Zeichenbilder für einen lokalen Plan. Teilen Sie den Bericht auf.');
    const glyphs=new Map(pictures.map(a=>[a.id,fontPicture(d,a.edit)]));
    if([...glyphs.values()].reduce((s,v)=>s+v.length,0)>remaining)fail('Zu viele Zeichenbilder für einen lokalen Plan.');
    mkdirSync(out,{recursive:true,mode:0o700});
    return inTemp(out,staging=>{
      const p=join(staging,'plan.json'), h=join(staging,'plan.html');
      writeFileSync(p,json(plan),{mode:0o600});
      writeFileSync(h,planHTML(plan,basename(file),images,glyphs),{mode:0o600});
      const final=join(out,'plan.json');
      linkSync(p,final);
      try { linkSync(h,join(out,'plan.html')); } catch(e) { unlinkSync(final); throw e; }
      return plan;
    });
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try{
    const p=runPlan(args(process.argv.slice(2),['--report','--out'],[],['--checked']));
    console.log(p.items.length+' Hinweise im Plan. Es wurde noch keine PDF geändert.');
  }catch(e){console.error('Plan abgebrochen: '+(e.code?'Datei nicht lesbar oder Ausgabe bereits vorhanden.':e.message));process.exitCode=1;}
}
