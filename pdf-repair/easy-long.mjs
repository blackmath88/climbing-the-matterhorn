import {execFileSync,spawn} from 'node:child_process';
import {cpSync,existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {run as guide} from '../pdf-guide/guide.mjs';
import {merge,rules as guideRules} from '../pdf-guide/findings.mjs';
import {runFileRules} from '../pdf-guide/filerules.mjs';
import {runApply} from './apply.mjs';
import {auditVera,noVeraIncrease} from './easy-audit.mjs';
import {annotationConditions,appliesTo,documentConditions,hintLocations,oracle} from './easy-oracle.mjs';
import {hash,inspect,json,samePixels} from './pdf.mjs';
import {buildPlan} from './plan.mjs';
import {runSteps} from './steps.mjs';
import {tree} from './test.mjs';
import {checkIssue,evidence} from './page-corpus.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const corpusDirs=['twins','pdf-tests-tags','pdf-tests-meaning','pdf-tests-fresh','pdf-tests-rest','pdf-tests-objects','pdf-tests-fonts','pdf-tests-fresh2'];
const considered=new Set(['01-001','01-006','01-007','02-001','02-002','02-003','02-004','06-001','06-002','06-003','06-004',
  '07-001','07-002','09-001','09-002','09-004','09-005','09-006','11-001','11-002','11-003','11-004','11-005','11-006','11-007',
  '13-001','13-003','13-004','13-005','14-001','14-002','14-003','14-006','14-007','15-001','15-002','15-003','15-004',
  '16-001','16-002','16-003','17-001','17-002','17-003','18-001','18-002','19-001','19-002','19-003','19-004','20-001','20-002',
  '20-003','21-001','25-001','26-002','28-002','28-004','28-005','28-008','28-009','28-010','28-011','28-012','31-027','31-028','31-029']);
const human=new Set(['01-001','01-002','01-006','02-002','04-001','06-004','09-001','09-002','11-007','13-001','13-003','13-005',
  '14-001','14-003','15-001','15-002','15-004','16-001','16-002','16-003','17-001','18-001','18-002','19-001','19-002',
  '09-004','13-008','15-005','19-004','24-001','28-001']);
const independent={
  '01-002':'Die Stelle ist im Seitenstrom als Schmuck abgelegt. Ohne Seitenänderung kann sie nicht als Lesetext aufgenommen werden.',
  '01-003':'Schmuck steckt innerhalb einer Seitenmarkierung. Die nötige Trennung würde den Seitenstrom ändern.',
  '01-005':'Für den sichtbaren Inhalt fehlt eine eigene Seitenmarkierung. Diese müsste im Seitenstrom ergänzt werden.',
  '04-001':'Welche Information die Farbe vermittelt, ist ohne inhaltliche Entscheidung nicht sicher. Die Stelle bleibt unverändert.',
  '06-002':'Die PDF/UA-Erklärung bleibt der herausgebenden Stelle vorbehalten.',
  '18-002':'Die Kopf- oder Fusszeile hat keine getrennte Eigenschaftsliste. Ihr Seitenstrom bleibt unverändert.',
  '09-005':'Das Listenzeichen steht zusammen mit dem Text in einem markierten Stück. Die Trennung würde die Seite ändern.'
};
const urgency=c=>[
  ['02-004','02-003'],['11-001','11-003','11-006'],['31-028','31-029','31-027'],['28-008','28-009'],
  ['28-010','28-002','28-011','02-001'],['09-004','09-005','09-006'],['14-002','14-003','14-007']
].findIndex(x=>x.includes(c))+1||10;
const load=(dir,f='key.json')=>JSON.parse(readFileSync(join(dir,f),'utf8'));
const keyed=(d,audit)=>({version:1,pageCount:d.c.pages.length,findings:merge([
  ...guideRules(d.c),...runFileRules(d.file,undefined,d.c).findings,...audit.findings])});
const err=e=>String(e?.message??e).slice(0,600);
const digest=file=>hash(readFileSync(file));

function execute(d,plan,item,expected,working,i) {
  const planPath=join(working,'plan-'+i+'.json'), decisions=join(working,'choice-'+i+'.json'), out=join(working,'repaired-'+i+'.pdf');
  const wish={id:item.id,choice:'übernehmen'};
  if(item.order)wish.order=expected.order;
  if(item.ask)wish.text=expected.text;
  writeFileSync(planPath,json(plan));writeFileSync(decisions,json({version:1,planId:plan.planId,decisions:[wish]}));
  const original=digest(d.file);
  try{
    const r=runApply({file:d.file,plan:planPath,decisions,out});
    if(!r.created||!existsSync(out))throw Error('Keine Ausgabe nach der Freigabe.');
    if(original!==digest(d.file))throw Error('Die Eingabedatei wurde verändert.');
    return {out};
  }catch(e){return {error:err(e),wrong:existsSync(out)||original!==digest(d.file)};}
}
function noApproval(d,plan,dir) {
  const p=join(dir,'no-approval-plan.json'), v=join(dir,'no-approval-choice.json'), out=join(dir,'no-approval.pdf');
  writeFileSync(p,json(plan));writeFileSync(v,json({version:1,planId:plan.planId,decisions:[]}));
  const digestBefore=digest(d.file);
  const r=runApply({file:d.file,plan:p,decisions:v,out});
  if(r.created||existsSync(out)||digest(d.file)!==digestBefore)throw Error('Ausgabe oder Eingabeveränderung ohne Freigabe.');
}
function hintFindings(d,good,m) {
  return hintLocations(d,good,m).map((f,i)=>({...f,id:'zwilling-'+m.condition+'-'+i,
    label:'Stelle durch Vergleich mit dem Zwilling',evidence:['Im Vergleich mit dem korrekten Zwilling bestätigt.']}));
}
function planFor(d,good,r,m,allow,seed=[]) {
  const current=buildPlan(d,r), keys=new Set(r.findings.map(f=>f.id));
  const matches=(a,h)=>appliesTo(a,d,m,h);
  const candidates=current.items.filter(a=>matches(a,seed));
  if(candidates.length===1)return {plan:current,item:candidates[0],hints:[],source:candidates[0].from.filter(id=>keys.has(id)).map(id=>r.findings.find(f=>f.id===id)?.condition)};
  const hints=allow?(seed.length?seed:hintFindings(d,good,m)):[];
  const plan=hints.length?buildPlan(d,{...r,findings:[...r.findings,...hints]}):current;
  const exact=plan.items.filter(a=>matches(a,hints)&&(!hints.length||a.from.some(id=>hints.some(h=>h.id===id))));
  if(exact.length===1)return {plan,item:exact[0],hints,source:[]};
  const blocked=plan.items.find(a=>!a.edit&&a.condition===m.condition&&(!a.page||a.page===m.page));
  return {plan,hints,source:[],reason:blocked?.change??independent[m.condition]??(exact.length>1||candidates.length>1?
    'Mehrere mögliche Vorschläge; keine eindeutige Reparatur ausgewählt.':hints.length?
      'Die gemeldete Stelle hat keine Änderungsmöglichkeit ohne Eingriff in den Seiteninhalt.':'Der Prüfbericht lieferte keine eindeutig reparierbare Stelle.')};
}
// Zweiter Weg für Seitenmarkierungen: Stelle, Antwort und Kontrolle kommen aus dem Seitenvergleich mit dem Zwilling.
const pageChoices=(plan,findings)=>plan.items.filter(a=>a.from.some(id=>findings.some(f=>f.id===id)));
function pageRepair(d,twin,m,working,i,untouched=d) {
  const original=digest(d.file);
  let why='Kein eindeutiger Beleg im Zwilling.';
  for(const condition of [m.condition,...(m.acceptAlso??[])]){
    const ev=evidence(d,twin,{...m,condition});
    if(!ev.findings.length)continue;
    const plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:ev.findings}), items=pageChoices(plan,ev.findings);
    if(!items.length||items.some(a=>!a.edit)){why=items.find(a=>!a.edit)?.change??why;continue;}
    const decisions=plan.items.map((a,j)=>{
      const text=ev.answers[j]?.(a);
      return {id:a.id,choice:'übernehmen',...(a.ask&&typeof text==='string'?{text}:{})};
    });
    const p=join(working,'seite-plan-'+i+'.json'), v=join(working,'seite-wahl-'+i+'.json'), out=join(working,'seite-'+i+'.pdf');
    writeFileSync(p,json(plan));writeFileSync(v,json({version:1,planId:plan.planId,decisions}));
    try{if(!runApply({file:d.file,plan:p,decisions:v,out}).created)continue;}
    catch(e){if(existsSync(out)||digest(d.file)!==original)return {wrong:err(e)};why=err(e);continue;}
    const after=inspect(out), issue=checkIssue(d,twin,condition,{...ev,untouched},after,true);
    return issue?{wrong:issue}:{after,out};
  }
  return {why};
}
// Alles auf einmal ankreuzen, wie in der Werkstatt. Jeder Fehler wird auf dem Original gesucht, dann laufen alle Freigaben zusammen.
function allAtOnce(d,twin,report,mistakes,working) {
  const findings=[], wishes=[];
  const keep=(plan,item,wish,i)=>{
    const own=plan.report.findings.filter(f=>item.from.includes(f.id)).map((f,j)=>({...f,id:'alle-'+i+'-'+j}));
    findings.push(...own);wishes.push({ids:own.map(f=>f.id),condition:item.condition,anchor:item.anchor,wish});
  };
  for(const [i,m] of mistakes.entries()){
    try{
      const f=planFor(d,twin,report,m,human.has(m.condition));
      if(f.item){
        const expected=oracle(d,twin,f.item,m);
        if(!f.item.ask||typeof expected.text==='string'){
          keep(f.plan,f.item,{...(f.item.order?{order:expected.order}:{}),...(f.item.ask?{text:expected.text}:{})},i);continue;
        }
      }
    }catch{/* zweiter Weg */}
    for(const condition of [m.condition,...(m.acceptAlso??[])]){
      const ev=evidence(d,twin,{...m,condition}), plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:ev.findings});
      const items=pageChoices(plan,ev.findings);
      if(!items.length||items.some(a=>!a.edit))continue;
      items.forEach((a,j)=>{const t=ev.answers[j]?.(a);keep(plan,a,a.ask&&typeof t==='string'?{text:t}:{},i+'-'+j);});
      break;
    }
  }
  const plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings}), decisions=[];
  for(const a of plan.items.filter(a=>a.edit)){
    const w=wishes.find(w=>w.condition===a.condition&&w.anchor===a.anchor&&w.ids.some(id=>a.from.includes(id)));
    if(w)decisions.push({id:a.id,choice:'übernehmen',...w.wish});
  }
  const p=join(working,'alle-plan.json'), v=join(working,'alle-wahl.json'), out=join(working,'alle.pdf');
  writeFileSync(p,json(plan));writeFileSync(v,json({version:1,planId:plan.planId,decisions}));
  try{
    const r=runSteps({file:d.file,plan:p,decisions:v,out,verapdf:true});
    return {Freigaben:decisions.length,Schritte:r.steps??1,Ergebnis:tree(inspect(out))};
  }catch(e){return {Freigaben:decisions.length,Fehler:err(e),falsch:existsSync(out)};}
}
const shown=hints=>hints.map(h=>({Bedingung:h.condition,Seite:h.page,Objekt:h.place.object}));
async function longDoc(dir,id) {
  const rows=load(dir).filter(r=>r.documentId===id);
  const bad=rows.find(r=>r.mistakes.length), good=rows.find(r=>!r.mistakes.length);
  const tmp=mkdtempSync(join(tmpdir(),'easy-lang-'));
  try{
    const source=join(dir,bad.file), target=join(dir,good.file), d0=inspect(source), twin=inspect(target);
    const initialHash=digest(source), twinHash=digest(target);
    const [r,clean]=await Promise.all([
      guide({file:source,out:join(tmp,'checker'),provider:'none',verapdf:true}),
      guide({file:target,out:join(tmp,'checker-good'),provider:'none',verapdf:true})
    ]);
    if([...r.issues,...clean.issues].some(s=>s.startsWith('veraPDF')))throw Error('veraPDF im PDF-Guide-Bericht nicht ausgeführt.');
    samePixels(source,target,tmp,d0.c.pages.length);
    const originalPlan=buildPlan(twin,{version:1,pageCount:twin.c.pages.length,findings:[]});
    if(originalPlan.items.length)throw Error('Vorschlag für leeren Bericht.');
    const cleanPlan=buildPlan(twin,load(join(tmp,'checker-good'),'report.json'));
    noApproval(twin,cleanPlan,tmp);
    let d=d0, verified=auditVera([source,target]), audit=verified.get(source), report=load(join(tmp,'checker'),'report.json');
    let i=0;
    const results=[];
    for(const m of [...bad.mistakes].sort((a,b)=>urgency(a.condition)-urgency(b.condition))){
      const base={Dokument:id,Datei:bad.file,Bedingung:m.condition,Seite:m.page,Stelle:m.where};
      const f=planFor(d,twin,report,m,human.has(m.condition));
      const row={...base,Prüfbericht:f.source,Hinweise:shown(f.hints)};
      const second=reason=>{
        const r=pageRepair(d,twin,m,tmp,i++,d0);
        if(r.wrong)results.push({...row,Status:'falsch',Grund:r.wrong});
        else if(!r.after)results.push({...row,Status:'verweigert',Grund:reason+' Seite: '+r.why});
        else{
          const next=auditVera([r.out]).get(r.out);
          try{noVeraIncrease(audit,next);}catch(e){results.push({...row,Status:'falsch',Grund:err(e)});return;}
          d=r.after;audit=next;report=keyed(d,audit);
          results.push({...row,Status:'repariert',Grund:'Seitenmarkierung geändert. Zwillingsvergleich im Prüfbereich und veraPDF bestanden.'});
        }
      };
      if(!f.item){second(f.reason);continue;}
      let expected;
      try {expected=oracle(d,twin,f.item,m);}catch(e){
        second('Vergleich mit Zwilling nicht eindeutig: '+err(e));continue;
      }
      if(f.item.ask&&typeof expected.text!=='string'){second('Der erste Vergleich liefert keine Eingabe.');continue;}
      const output=execute(d,f.plan,f.item,expected,tmp,i++);
      if(output.error){results.push({...row,Status:output.wrong?'falsch':'verweigert',Grund:output.error});continue;}
      try{
        const next=auditVera([output.out]).get(output.out);
        noVeraIncrease(audit,next);
        const after=inspect(output.out);
        expected.check(after);
        d=after;audit=next;report=keyed(d,audit);
        results.push({...row,Status:'repariert',Grund:'Zwillingsvergleich der betroffenen Stelle und veraPDF bestanden.'});
      }catch(e){results.push({...row,Status:'falsch',Grund:err(e)});}
    }
    const zusammen=allAtOnce(d0,twin,load(join(tmp,'checker'),'report.json'),bad.mistakes,tmp);
    if(zusammen.Ergebnis)zusammen.GleichWieEinzeln=JSON.stringify(zusammen.Ergebnis)===JSON.stringify(tree(d));
    delete zusammen.Ergebnis;
    zusammen.Repariert=results.filter(r=>r.Status==='repariert').length;
    if(initialHash!==digest(source)||twinHash!==digest(target))throw Error('Korpusdatei verändert.');
    return {rows:results,controls:[{Datei:good.file,Dokument:id,Status:'unverändert',Zusammen:zusammen,Meldungen:cleanPlan.items.length,
      Vorschläge:cleanPlan.items.filter(x=>x.edit).length,PaarBildpunkteGleich:true}]};
  }finally{rmSync(tmp,{force:true,recursive:true});}
}
function caseObject(d,row) {
  const elements=row.evidence?.elements??[];
  const n=row.where?.object??elements.find(x=>x.node===row.decision?.node)?.object??
    (row.decision?.kind==='flatten-list'?elements.find(x=>x.role==='P'&&x.node?.startsWith('item-'))?.object:null);
  if(!(Number.isInteger(n)||typeof n==='string'))return null;
  if(typeof n==='string'&&d.raw['obj:'+n])return n;
  return Object.keys(d.raw).find(k=>k.startsWith('obj:'+n+' '))?.slice(4)??null;
}
function shortMistake(d,row) {
  const condition=row.condition, object=caseObject(d,row), node=d.c.nodes.find(x=>x.ref===object);
  const path=typeof row.where==='string'?row.where:row.where?.path;
  const page=row.page??node?.page??d.c.pages.find(p=>p.ref===object||p.annotations.includes(object))?.n??
    Number(path?.match(/\bpage\s*\[?(\d+)/iu)?.[1]??1);
  return {condition,page,box:null,object};
}
function casesAt(dir){
  const key=load(dir);return (key.files??key).map(row=>({...row,expected:row.expected??(row.expectedFail===true?'fail':'pass')}));
}
function shortFolder(root,folder,selectedCases=[]) {
  const dir=join(root,folder), all=casesAt(dir), tmp=mkdtempSync(join(tmpdir(),'easy-kurz-'));
  const results=[], controls=[], postProof=[];
  try {
    const relevant=all.filter(r=>(r.expected!=='fail'||considered.has(r.condition))&&
      (!selectedCases.length||selectedCases.includes(r.file)));
    const safe=[];
    for(const row of relevant){
      const file=join(dir,row.file);
      try {inspect(file);safe.push(row);}
      catch(e){
        if(row.expected==='fail')results.push({Datei:folder+'/'+row.file,Bedingung:row.condition,Status:'verweigert',Hinweise:[],Grund:err(e)});
        else controls.push({Datei:folder+'/'+row.file,Status:'unverändert',Grund:err(e)});
      }
    }
    const audits=new Map();
    for(let i=0;i<safe.length;i+=28)for(const [f,v] of auditVera(safe.slice(i,i+28).map(row=>join(dir,row.file))))audits.set(f,v);
    let serial=0;
    for(const row of safe){
      const file=join(dir,row.file), d=inspect(file), audit=audits.get(file), report=keyed(d,audit);
      const base={Datei:folder+'/'+row.file,Bedingung:row.condition};
      if(row.expected!=='fail'){
        try {
          if(buildPlan(d,{...report,findings:[]}).items.length)throw Error('Vorschlag ohne Befund.');
          const real=buildPlan(d,report);
          noApproval(d,real,tmp);
          controls.push({...base,Status:'unverändert',Meldungen:real.items.length,Vorschläge:real.items.filter(a=>a.edit).length});
        }catch(e){controls.push({...base,Status:'falsch',Grund:err(e)});}
        continue;
      }
      const twins=all.filter(g=>g.pairId&&g.pairId===row.pairId&&g.expected!=='fail');
      const peer=twins.find(g=>g.expected==='pass'&&!g.control)??(twins.length===1?twins[0]:null);
      if(!peer){results.push({...base,Status:'verweigert',Hinweise:[],Grund:'Kein eindeutig gepaarter korrekter Zwilling.'});continue;}
      let twin;
      try{twin=inspect(join(dir,peer.file));}catch(e){results.push({...base,Status:'verweigert',Hinweise:[],Grund:'Zwilling: '+err(e)});continue;}
      const m=shortMistake(d,row);
      const seeds=m.object?[{condition:m.condition,page:m.page,place:{object:m.object},id:'zwilling-0'}]:hintFindings(d,twin,m);
      const f=planFor(d,twin,report,m,human.has(m.condition),seeds);
      const entry={...base,Seite:m.page,Prüfbericht:f.source,Hinweise:shown(f.hints)};
      if(!f.item){results.push({...entry,Status:'verweigert',Grund:f.reason});continue;}
      let expected;
      try {expected=oracle(d,twin,f.item,m);}catch(e){
        results.push({...entry,Status:'verweigert',Grund:'Vergleich mit Zwilling nicht eindeutig: '+err(e)});continue;
      }
      const output=execute(d,f.plan,f.item,expected,tmp,serial++);
      if(output.error){results.push({...entry,Status:output.wrong?'falsch':'verweigert',Grund:output.error});continue;}
      try{
        expected.check(inspect(output.out));
        postProof.push({entry,audit,out:output.out});
      }catch(e){results.push({...entry,Status:'falsch',Grund:err(e)});}
    }
    // Each small pair has one independent output. Batch the separate Vera
    // validations to avoid launching one JVM per result.
    for(let i=0;i<postProof.length;i+=28){
      const batch=postProof.slice(i,i+28), checked=auditVera(batch.map(p=>p.out));
      for(const {entry,audit,out} of batch){
        try{
          noVeraIncrease(audit,checked.get(out));
          results.push({...entry,Status:'repariert',Grund:'Zwillingsvergleich der betroffenen Stelle und veraPDF bestanden.'});
        }catch(e){results.push({...entry,Status:'falsch',Grund:err(e)});}
      }
    }
    return {rows:results,controls};
  }finally{rmSync(tmp,{force:true,recursive:true});}
}
function parse(args) {
  const fields={};
  for(let i=0;i<args.length;i+=2){
    const k=args[i];
    if(!['--long','--corpus','--out','--only','--cases','--jobs','--worker','--set'].includes(k)||!args[i+1]||fields[k])
      throw Error('Aufruf: node pdf-repair/long-test.mjs --long LANG --corpus KORPUS --out AUSGABE [--jobs 3] [--set long|short|all]');
    fields[k]=args[i+1];
  }
  for(const k of ['--long','--corpus','--out'])if(fields[k])fields[k]=resolve(fields[k]);
  return fields;
}
const count=(rows,controls)=>({
  repariert:rows.filter(r=>r.Status==='repariert').length,
  verweigert:rows.filter(r=>r.Status==='verweigert').length,
  falsch:[...rows,...controls].filter(r=>r.Status==='falsch').length,
  unveränderteKontrollen:controls.filter(r=>r.Status==='unverändert').length,
  Kontrollvorschläge:controls.reduce((acc,r)=>acc+(r.Vorschläge??0),0)
});
const sanitize=s=>String(s??'').replace(/[|\r\n]/gu,' ').slice(0,700);
function table(rows) {
  return ['| Datei | Bedingung | Seite | Grundlage | Ergebnis | Begründung |','|---|---|---:|---|---|---|',
    ...rows.map(r=>'| '+[r.Dokument?r.Dokument+' / '+r.Datei:r.Datei,r.Bedingung,r.Seite,
      r.Hinweise?.length?r.Hinweise.map(h=>h.Bedingung+', S. '+h.Seite+', '+(h.Objekt??'ohne Objekt')).join('; '):
        r.Prüfbericht?.length?r.Prüfbericht.join(', '):'kein sicherer Befund',r.Status,r.Grund].map(sanitize).join(' | ')+' |')].join('\n');
}
export function writeResults(out,results) {
  mkdirSync(out,{recursive:true});
  const groups=[];
  for(const [key,value] of Object.entries(results)){
    const summary=count(value.rows,value.controls);
    writeFileSync(join(out,'easy-'+key+'-results.json'),json({...value,summary}));
    groups.push('## '+(key==='long'?'Lange Dokumente':'Weitere Testpaare')+'\n\n'+
      'Repariert: '+summary.repariert+' von '+value.rows.length+'. Verweigert: '+summary.verweigert+
      '. Falsch: '+summary.falsch+'. Unveränderte Kontrollen: '+summary.unveränderteKontrollen+
      '. Vorschläge in Kontrollberichten mit Befunden: '+summary.Kontrollvorschläge+'.\n\n'+table(value.rows));
  }
  writeFileSync(join(out,'easy-prüfergebnisse.md'),[
    '# PDF-Reparatur: Ergebnisse der Zwillingsprüfung','',
    'Die Dateien sind bekannte Testpaare. Für Sichtbefunde stammen die gezeigten Orte und die simulierten Eingaben vom korrekten Zwilling. Die Spalte Grundlage trennt diese Hinweise von Befunden aus dem Prüfbericht. Ein repariertes Ergebnis besteht die lokale Prüfung sowie den Vergleich der betroffenen Stelle. Eine Ablehnung ändert keine Datei.','',
    ...groups.flatMap(g=>[g,''])
  ].join('\n'));
}
function worker(mode,id,opts) {
  return new Promise((ok,fail)=>{
    const args=[join(here,'long-test.mjs'),'--worker',mode+':'+id];
    if(opts['--corpus'])args.push('--corpus',opts['--corpus']);
    if(opts['--long'])args.push('--long',opts['--long']);
    if(opts['--cases'])args.push('--cases',opts['--cases']);
    const proc=spawn(process.execPath,args,{stdio:['ignore','pipe','inherit']});
    let output='';
    proc.stdout.setEncoding('utf8');proc.stdout.on('data',s=>output+=s);
    proc.on('error',fail);proc.on('close',code=>{
      if(code!==0){fail(Error(id+' ist fehlgeschlagen.'));return;}
      try{ok(JSON.parse(output));}catch(e){fail(e);}
    });
  });
}
export async function main(args) {
  const opts=parse(args), job=opts['--worker'];
  if(job){
    const [mode,id]=job.split(':');
    console.log(JSON.stringify(mode==='long'?await longDoc(opts['--long'],id):shortFolder(opts['--corpus'],id,(opts['--cases']??'').split(',').filter(Boolean))));
    return;
  }
  const set=opts['--set']??(opts['--corpus']?'all':'long'), out=opts['--out'];
  if(!out||!['all','long','short'].includes(set))throw Error('Bitte --out und einen bekannten Prüfumfang angeben.');
  const generated=mkdtempSync(join(tmpdir(),'easy-korpora-'));
  try{
    const make=folder=>{
      const source=join(generated,'source',folder), target=join(generated,'pdf',folder);
      mkdirSync(dirname(source),{recursive:true});
      cpSync(join(here,'..',folder),source,{recursive:true});
      execFileSync(process.execPath,[join(source,'generate.mjs'),target],{cwd:source,stdio:['ignore','ignore','inherit'],timeout:180_000});
      return target;
    };
    if(set!=='short'&&!opts['--long'])opts['--long']=make('pdf-tests-long');
    if(set!=='long'&&!opts['--corpus']){
      for(const folder of corpusDirs)make(folder);
      opts['--corpus']=join(generated,'pdf');
    }
    return await runSet(opts,set,out);
  }finally{rmSync(generated,{force:true,recursive:true});}
}
async function runSet(opts,set,out) {
  const only=new Set((opts['--only']??'').split(',').filter(Boolean));
  const jobs=[
    ...(set==='short'?[]:[...new Set(load(opts['--long']).map(r=>r.documentId))].filter(id=>!only.size||only.has(id)).sort().map(id=>['long',id])),
    ...(set==='long'?[]:corpusDirs.filter(id=>!only.size||only.has(id)).map(id=>['short',id]))
  ];
  const summaries=Object.fromEntries([...new Set(jobs.map(([kind])=>kind))].map(k=>[k,{rows:[],controls:[]}]));
  const workers=Math.floor(Number(opts['--jobs']??3));
  if(!(workers>=1&&workers<=6)||!jobs.length)throw Error('Keine gültige Auswahl für den Prüflauf.');
  await Promise.all(Array.from({length:workers},async()=>{
    while(jobs.length){
      const [mode,id]=jobs.shift(), result=await worker(mode,id,opts);
      summaries[mode].rows.push(...result.rows);summaries[mode].controls.push(...result.controls);
      console.error(id+' '+JSON.stringify(count(result.rows,result.controls)));
    }
  }));
  for(const value of Object.values(summaries)){
    value.rows.sort((a,b)=>(a.Dokument??a.Datei).localeCompare(b.Dokument??b.Datei)||a.Bedingung.localeCompare(b.Bedingung));
    value.controls.sort((a,b)=>a.Datei.localeCompare(b.Datei));
  }
  writeResults(out,summaries);
  console.log(json(Object.fromEntries(Object.entries(summaries).map(([k,v])=>[k,count(v.rows,v.controls)]))));
  if(Object.values(summaries).some(v=>count(v.rows,v.controls).falsch))process.exitCode=1;
}
