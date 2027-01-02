import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {veraReport} from '../pdf-guide/findings.mjs';
import {localToolEnv} from '../pdf-guide/providers.mjs';
import {fail} from './pdf.mjs';

export function auditVera(files) {
  const command=spawnSync('verapdf',['--flavour','ua1','--format','json',...files.map(x=>resolve(x))],
    {timeout:180_000,maxBuffer:160*1024*1024,encoding:'utf8',env:localToolEnv()});
  if(command.error||![0,1].includes(command.status)||!command.stdout)fail('veraPDF konnte nicht vollständig ausgeführt werden.');
  const parsed=JSON.parse(command.stdout);
  const jobs=parsed?.report?.jobs;
  if(jobs?.length!==files.length)fail('veraPDF lieferte nicht für jede Datei ein Ergebnis.');
  const map=new Map();
  for(const job of jobs){
    const name=job.itemDetails?.name;
    if(typeof name!=='string'||map.has(resolve(name)))fail('veraPDF meldet eine nicht eindeutige Datei.');
    const findings=veraReport(JSON.stringify({report:{jobs:[job]}}));
    const counts=new Map();
    for(const r of job.validationResult[0]?.details?.ruleSummaries??[]){
      if(r.ruleStatus!=='FAILED')continue;
      if(!Number.isSafeInteger(r.failedChecks)||r.failedChecks<1)fail('veraPDF meldet keine Anzahl der fehlgeschlagenen Prüfungen.');
      counts.set('veraPDF:UA1:'+r.clause+'-'+r.testNumber,r.failedChecks);
    }
    map.set(resolve(name),{findings,counts});
  }
  if(files.some(f=>!map.has(resolve(f))))fail('veraPDF meldet ein Ergebnis für eine andere Datei.');
  return map;
}
export function noVeraIncrease(before,after) {
  const extra=[];
  for(const [code,n] of after.counts)if(n>(before.counts.get(code)??0))extra.push(code+' ('+(before.counts.get(code)??0)+' → '+n+')');
  if(extra.length)fail('Neue oder zusätzliche veraPDF-Meldungen: '+extra.join(', ')+'.');
}
