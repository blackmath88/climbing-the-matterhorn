// Recomputes the first-try result of a secret exam from the stored answers.
// node exam/score.mjs long5
import {readFileSync} from 'node:fs';
const name=process.argv[2]??'long5';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const key=read(`../pdf-tests-${name}/key.json`), run=read(`./results/${name}.json`);
// Mistakes of the whole document count on every page.
const whole=new Set(['06-004','02-001','02-002','02-003','02-004','11-001','18-001','18-002']);
const said=new Map();
for(const a of run.readers){
  const file=run.folders[`reader${a.reader}/${a.doc}`].split('/').at(-1);
  for(const f of a.findings)said.set(file,[...(said.get(file)??[]),{...f,page:a.page}]);
}
const id=e=>e.file.split('/').at(-1).replace(/\.pdf$/,'');
const rule=new Map(Object.entries(run.rules).map(([k,v])=>[k.split('/').at(-1),v]));
let all=0,rules=0,looking=0,together=0,correct=0;const alarms=[],missed=[];
for(const e of key){
  const mine=said.get(id(e))??[];
  if(!e.mistakes.length){correct++;if(mine.length)alarms.push(e.file);continue;}
  for(const m of e.mistakes){
    const ok=new Set([m.condition,...(m.acceptAlso??[])]);
    const seen=mine.some(f=>ok.has(f.condition)&&(f.page===m.page||whole.has(m.condition)));
    const r=rule.get(`${id(e)}.pdf|${m.condition}`), auto=r.veraPDF||r.ownRules;
    all++;rules+=auto;looking+=seen;together+=auto||seen;
    if(!auto&&!seen)missed.push(`${e.documentId} ${m.condition} page ${m.page}`);
  }
}
const repair={};for(const r of run.repairs)repair[r.result]=(repair[r.result]??0)+1;
console.log(JSON.stringify({exam:run.exam,codeFrozenAt:run.codeFrozenAt,mistakes:all,rules,looking,together,correctDocuments:correct,withReaderAlarm:alarms.length,missed,repair},null,2));
