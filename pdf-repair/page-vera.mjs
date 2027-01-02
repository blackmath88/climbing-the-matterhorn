import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {localToolEnv} from '../pdf-guide/providers.mjs';
import {fail} from './pdf.mjs';

const stripObjects=s=>String(s??'').replace(/\b\d+ \d+ obj\b/g,'Objekt');
// Nach einer Reparatur verschieben sich Positionen wie K[3] oder operators[69] für alle folgenden Stellen.
// Verglichen wird deshalb die Art der Stelle ohne Nummern, zusammen mit Regel, Anzahl und Meldung.
// Ob jede Stelle am richtigen Ort im Lesebaum sitzt, beweist provePages getrennt davon.
const placeKind=s=>stripObjects(s).replace(/\d+/g,'#');
function reports(files){
  const paths=files.map(f=>resolve(f));
  const p=spawnSync('verapdf',['--flavour','ua1','--format','json','--maxfailuresdisplayed','100000',...paths],{
    timeout:120000,maxBuffer:40*1024*1024,encoding:'utf8',env:localToolEnv(),stdio:['ignore','pipe','pipe']
  });
  if(p.error?.code==='ENOENT')fail('veraPDF fehlt. Ohne Gegenprüfung wird keine PDF geschrieben.');
  let report;
  try {report=JSON.parse(p.stdout).report;} catch {fail('veraPDF lieferte keinen lesbaren Bericht.');}
  if(p.error||p.signal||![0,1].includes(p.status)||report?.jobs?.length!==paths.length||
     report.batchSummary?.validationSummary?.failedJobCount!==0)
    fail('veraPDF konnte die Dateien nicht vollständig prüfen.');
  return paths.map(path=>{
    const jobs=report.jobs.filter(j=>j.itemDetails?.name===path);
    if(jobs.length!==1||jobs[0].validationResult?.length!==1)fail('Der veraPDF-Bericht gehört nicht eindeutig zu den Dateien.');
    return jobs[0].validationResult[0];
  });
}
function resultOf(job,{detailChecks=false}={}){
  const detail=job?.details;
  if(job?.jobEndStatus!=='normal'||job.profileName!=='PDF/UA-1 validation profile'||
     !Number.isSafeInteger(detail?.failedRules)||!Number.isSafeInteger(detail?.failedChecks))
    fail('veraPDF konnte die Datei nicht vollständig mit dem vorgesehenen Profil prüfen.');
  const result=new Map(), locations=new Map();
  for(const r of detail.ruleSummaries??[]){
    const k=JSON.stringify([r.specification,r.clause,r.testNumber,r.object,r.test]);
    if(result.has(k)||!Number.isSafeInteger(r.failedChecks)||r.failedChecks<1)
      fail('veraPDF lieferte keine eindeutige Anzahl fehlgeschlagener Prüfungen.');
    result.set(k,r.failedChecks);
    if(detailChecks){
      if(!Array.isArray(r.checks)||r.checks.length!==r.failedChecks||
         r.checks.some(c=>c.status!=='failed'||typeof c.context!=='string'))
        fail('veraPDF hat nicht alle Fehlerstellen ausgegeben.');
      for(const check of r.checks){
        const key=JSON.stringify([k,placeKind(check.context),stripObjects(check.errorMessage)]);
        locations.set(key,(locations.get(key)??0)+1);
      }
    }
  }
  if(result.size!==detail.failedRules||[...result.values()].reduce((a,b)=>a+b,0)!==detail.failedChecks)
    fail('Der veraPDF-Bericht ist unvollständig.');
  return detailChecks?{result,locations}:result;
}
export function veraCounts(file,options){return resultOf(reports([file])[0],options);}
export function proveVera(before,after){
  const [aReport,bReport]=reports([before,after]);
  const {result:base,locations:a}=resultOf(aReport,{detailChecks:true});
  const {result:next,locations:b}=resultOf(bReport,{detailChecks:true});
  for(const [k,v] of next)if(v>(base.get(k)??0)){
    const [,clause,test]=JSON.parse(k);
    fail('veraPDF meldet mehr Verstösse gegen '+clause+'-'+test+'. Keine PDF geschrieben.');
  }
  for(const [k,v] of b)if(v>(a.get(k)??0))fail('veraPDF meldet eine neue oder nicht eindeutig gleiche Fehlerstelle. Keine PDF geschrieben.');
}
