// Übernimmt beliebig viele Änderungen auf einmal. Was sich nicht gemeinsam beweisen lässt, läuft nacheinander.
// Jeder Schritt durchläuft alle Nachweise von apply.mjs. Scheitert einer, entsteht keine neue PDF.
import {copyFileSync, linkSync, readFileSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {isDeepStrictEqual as equal} from 'node:util';
import {choose, runApply} from './apply.mjs';
import {auditVera, noVeraIncrease} from './easy-audit.mjs';
import {buildPlan, readJSONFile} from './plan.mjs';
import {fail, inTemp, inspect, json, samePixels, snapshot} from './pdf.mjs';

const onPage=a=>a.edit.op.startsWith('page-');
const alone=a=>['easy-tag','easy-font','easy-local','grid-table','grid-placement','grid-layout','grid-form','grid-wide-link','grid-note-id'].includes(a.edit.op)||a.edit.mode==='widget-add'||a.edit.wideRoles;
const named=a=>a.condition+(a.page?' auf Seite '+a.page:'');
const position=f=>Number(f.place.object?.split('#')[1]??-1);

export function runSteps(o) {
  const supplied=readJSONFile(o.plan), decisions=readJSONFile(o.decisions);
  const start=choose(supplied,decisions);
  if(start.length<2)return runApply(o);
  let together;
  try {return runApply(o);} catch(e) {together=e;}
  return inTemp(dirname(o.out),tmp=>{
    const d=inspect(snapshot(o.file,tmp));
    // Ein fremder oder veränderter Plan bleibt ein Fehler, auch hier.
    if(d.pdfHash!==supplied.pdfHash||!equal(buildPlan(d,supplied.report),supplied))throw together;
    const entries=start.map(([item])=>({item,target:item.object,
      decision:decisions.decisions.find(x=>x.id===item.id),
      findings:supplied.report.findings.filter(f=>item.from.includes(f.id))}));
    const plain=entries.filter(({item})=>!onPage(item)&&!alone(item));
    const single=entries.filter(({item})=>!onPage(item)&&alone(item));
    const marks=entries.filter(({item})=>onPage(item));
    let file=d.file, count=0;
    const lines=[];
    const run=group=>{
      const now=inspect(file);
      const findings=[...new Map(group.flatMap(e=>e.findings).map(f=>[f.id,f])).values()];
      const plan=buildPlan(now,{version:1,pageCount:now.c.pages.length,findings});
      const chosen=group.map(e=>{
        const hits=plan.items.filter(a=>a.edit&&a.condition===e.item.condition&&a.page===e.item.page&&
          (!e.target||a.object===e.target)&&a.from.some(id=>e.item.from.includes(id)));
        if(hits.length!==1)fail('Die Stelle ist nach den vorherigen Änderungen nicht mehr eindeutig.');
        if(hits[0].order&&!equal(hits[0].order,e.item.order))fail('Die Reihenfolge wurde durch eine vorherige Änderung verschoben.');
        return {...e.decision,id:hits[0].id};
      });
      const base=join(tmp,'schritt-'+(++count)), step={file,plan:base+'-plan.json',decisions:base+'-wahl.json',out:base+'.pdf',trace:true};
      writeFileSync(step.plan,json(plan),{mode:0o600});
      writeFileSync(step.decisions,json({version:1,planId:plan.planId,decisions:chosen}),{mode:0o600});
      const r=runApply(step);
      lines.push(...readFileSync(step.out+'.nachweis.md','utf8').split('\n').filter(s=>s.startsWith('- ')));
      file=step.out;
      for(const e of entries){
        const [ref,mark]=e.target?.split('#')??[], next=r.objects.get(ref);
        if(next)e.target=next+(mark===undefined?'':'#'+mark);
      }
      for(const f of entries.flatMap(e=>e.findings)){
        const [ref,mark]=f.place.object?.split('#')??[];
        const next=r.objects.get(ref);
        if(next)f.place.object=next+(mark===undefined?'':'#'+mark);
      }
    };
    const attempt=group=>{
      if(!group.length)return;
      if(group.length>1)try {run(group);return;} catch {/* einzeln weiter */}
      // Auf einer Seite von hinten nach vorn, damit die Zählung der Markierungen davor gültig bleibt.
      for(const e of [...group].sort((a,b)=>position(b.findings[0])-position(a.findings[0]))){
        try {run([e]);}
        catch(x) {fail('Die Änderung '+named(e.item)+' liess sich nicht zusammen mit den anderen übernehmen: '+x.message+' Es wurde keine neue PDF geschrieben.');}
      }
    };
    attempt(plain);for(const e of single)attempt([e]);attempt(marks);
    samePixels(d.file,file,tmp,d.c.pages.length);
    if(o.verapdf||marks.length){const v=auditVera([d.file,file]);noVeraIncrease(v.get(resolve(d.file)),v.get(resolve(file)));}
    const after=inspect(file), candidate=join(tmp,'ergebnis.pdf'), receipt=join(tmp,'ergebnis.md');
    copyFileSync(file,candidate);
    writeFileSync(receipt,['# Nachweis zur PDF-Reparatur','',...lines,'',
      'Die Änderungen wurden in '+count+' Schritten übernommen. Jeder Schritt wurde einzeln geprüft.',
      'Alle '+d.c.pages.length+' Seiten des Ergebnisses haben bei 144 dpi exakt dieselben Bildpunkte wie das Original.',
      ...(o.verapdf||marks.length?['veraPDF meldet gegenüber dem Original keine zusätzliche Regelverletzung.']:[]),
      'Dies bestätigt keine Barrierefreiheit und keine Übereinstimmung mit PDF/UA. Die Originaldatei wurde nicht geändert.','',
      'Original (SHA-256): '+d.pdfHash,'Neue Datei (SHA-256): '+after.pdfHash,''].join('\n'),{mode:0o600});
    linkSync(candidate,o.out);
    try {linkSync(receipt,o.out+'.nachweis.md');} catch(e) {unlinkSync(o.out);throw e;}
    return {created:true,changes:start.length,pages:d.c.pages.length,steps:count};
  });
}
