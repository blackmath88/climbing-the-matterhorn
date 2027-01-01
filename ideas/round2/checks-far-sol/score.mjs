import {readFileSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {check} from './check.mjs';
import {split,seed} from './split.mjs';
import {targeted} from './rules.mjs';

export function score(dir,key,{parts=['tuning','holdout','controls'],extra=[]}={}) {
  if(!Array.isArray(key.files)) throw Error('key must contain files[]');
  const part=split(key.files), rows={}, findingLog=[], errors=[];
  const conditions=[...new Set([...targeted,...key.files.map(f=>f.condition)])].sort();
  for(const name of [...parts,...(extra.length?['independent']:[])]) rows[name]=Object.fromEntries(conditions.map(c=>[c,
    {bad:0,correctFiles:0,finds:0,misses:0,alarms:0,offTarget:0,badAbstentions:0,correctAbstentions:0,unsupportedBad:0,unsupportedCorrect:0}]));
  const evaluate=(f,bucket,file)=>{
    const row=rows[bucket];
    if(!row) return;
    const bad=f.expected==='fail', condition=f.condition;
    if(bad) row[condition].bad++;
    for(const c of conditions) if(!bad) row[c].correctFiles++;
    let result;
    try { result=check(file); } catch(e) {errors.push({file:f.file,bucket,why:e.message});return;}
    const hits=new Set(result.findings.map(x=>x.condition)), abs=new Set(result.abstained.map(x=>x.condition));
    if(bad) {
      if(hits.has(condition)) row[condition].finds++;
      else {
        row[condition].misses++;
        if(abs.has(condition)) row[condition].badAbstentions++;
        else row[condition].unsupportedBad++;
      }
    } else for(const c of conditions) {
      if(abs.has(c)) row[c].correctAbstentions++;
      else if(!hits.has(c)) row[c].unsupportedCorrect++;
    }
    for(const c of hits) {
      if(!bad) row[c].alarms++;
      else if(c!==condition) row[c].offTarget++;
    }
    if(hits.size) findingLog.push({file:f.file,bucket,expected:f.expected,keyCondition:condition??null,findings:result.findings});
  };
  for(const f of key.files) {
    if(typeof f.file!=='string' || /[/\\]/.test(f.file) || !f.file.endsWith('.pdf')) throw Error('invalid PDF basename in key');
    evaluate(f,part(f),join(dir,f.file));
  }
  for(const file of extra) evaluate({file,expected:'pass'},'independent',file);
  const totals=Object.fromEntries(Object.entries(rows).map(([name,row])=>[name,
    Object.fromEntries(['bad','finds','misses','alarms','offTarget','badAbstentions','unsupportedBad'].map(k=>[k,
      Object.values(row).reduce((s,c)=>s+c[k],0)]))]));
  return {seed,totals,conditions:rows,errors,findingLog};
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [dir,key,...args]=process.argv.slice(2);
    if(!dir||!key||args.length>2||args[0]&&!['--tuning-only','--correct-dir'].includes(args[0])||
      args[0]==='--correct-dir'&&!args[1]||args[0]==='--tuning-only'&&args.length!==1)
      throw Error('Usage: node score.mjs DIR KEY.json [--tuning-only | --correct-dir DIR]');
    const options=args[0]==='--tuning-only'?{parts:['tuning']}:
      args[0]==='--correct-dir'?{extra:readdirSync(args[1]).filter(x=>x.endsWith('.pdf')).sort().map(x=>join(args[1],x))}:{};
    const result=score(dir,JSON.parse(readFileSync(key,'utf8')),options);
    console.log(JSON.stringify(result,null,2));
    if(result.errors.length) process.exitCode=2;
  } catch(e) { console.error('Score failed: '+e.message); process.exitCode=2; }
}
