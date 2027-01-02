import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readPDF} from './reader.mjs';
import {rules,targeted} from './rules.mjs';

export function check(file) {
  const d=readPDF(file), findings=[], abstained=[];
  const byCondition=new Map(rules.map(r=>[r.id,r]));
  for(const id of targeted) {
    const r=byCondition.get(id);
    const hits=r && !d.issues.length && d.tagged?r.fn(d):[];
    if(hits.length) {
      const seen=new Set();
      for(const h of hits) {
        const k=JSON.stringify(h);
        if(!seen.has(k)) { findings.push({condition:id,...h}); seen.add(k); }
      }
    } else {
      const why=d.issues.length?'Incomplete page evidence: '+d.issues.map(x=>'page '+x.page+': '+x.why).join('; '):
        !d.tagged?'No structure tree to compare against the painted page.':
        r?.need??'No reliable decision rule implemented for this condition.';
      abstained.push({condition:id,why});
    }
  }
  return {findings,abstained};
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if(process.argv.length!==3) throw Error('Usage: node check.mjs FILE.pdf');
    console.log(JSON.stringify(check(process.argv[2])));
  } catch(e) { console.error('PDF check failed: '+e.message); process.exitCode=2; }
}
