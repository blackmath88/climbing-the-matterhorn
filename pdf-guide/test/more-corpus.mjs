import {execFileSync} from 'node:child_process';
import {cpSync,mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {readPDF} from '../upstream/reader.mjs';
import {checkMore,moreRules} from '../more-rules.mjs';

export const sets=['twins','pdf-tests-fonts','pdf-tests-fresh','pdf-tests-meaning','pdf-tests-objects','pdf-tests-rest','pdf-tests-tags'];
export const withCorpus=fn=>{
  // Auf macOS ist der Temp-Ordner ein Verweis. Ohne echten Pfad erkennen die Generatoren nicht, dass sie direkt laufen.
  const tmp=realpathSync(mkdtempSync(join(tmpdir(),'guide-more-')));
  const root=process.env.GUIDE_CORPUS??tmp;
  try {
    if(root===tmp) {
      // Some upstream generators also write next to their source. Run only on disposable copies.
      for(const set of sets) cpSync(new URL('../../'+set+'/',import.meta.url).pathname,join(tmp,'source',set),
        {recursive:true,dereference:true});
      for(const set of sets) execFileSync(process.execPath,[join(tmp,'source',set,'generate.mjs'),join(tmp,set)]);
    }
    return fn(sets.map(set=>{
      const dir=resolve(root,set);
      const key=JSON.parse(readFileSync(join(dir,'key.json'),'utf8'));
      return {set,dir,files:Array.isArray(key)?key:key.files};
    }));
  } finally {rmSync(tmp,{recursive:true,force:true});}
};

export function auditRules(corpora) {
  const totals=Object.fromEntries([...Object.keys(moreRules),'14-005','28-013'].map(c=>[c,{found:0,broken:0}]));
  const coverage=[], alarms=[], unreadable=[];
  for(const {set,dir,files} of corpora) {
    const row={set,files:files.length,correct:0,checked:0,alarms:0};
    for(const f of files) {
      const correct=f.expected==='pass'||f.expected==='inapplicable';
      if(correct) row.correct++;
      const total=totals[f.condition];
      if(f.expected==='fail'&&total) total.broken++;
      let findings;
      try {findings=checkMore(readPDF(join(dir,f.file))).findings;}
      catch(e) {unreadable.push({set,file:f.file,correct,error:e.message});continue;}
      row.checked++;
      if(correct&&findings.length) {row.alarms++;alarms.push({set,file:f.file,findings});}
      if(f.expected==='fail'&&total&&findings.some(x=>x.condition===f.condition)) total.found++;
    }
    coverage.push(row);
  }
  return {coverage,totals,alarms,unreadable};
}

if(import.meta.main) {
  const result=withCorpus(auditRules);
  console.log(JSON.stringify(result,null,2));
  assert.deepEqual(result.alarms,[]);
  for(const c of Object.keys(moreRules)) assert.equal(result.totals[c].found,result.totals[c].broken,c);
}
