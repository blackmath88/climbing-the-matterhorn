// Separate harness: the checker never imports this file or opens any corpus key.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join,resolve,dirname,basename,relative } from 'node:path';
import { createHash } from 'node:crypto';
import { check, conditions } from './check.mjs';
const [corpus, source, output, veraRun] = process.argv.slice(2);
if (!output) throw Error('Usage: node audit.mjs GENERATED-CORPUS PINNED-REPOSITORY OUTPUT.json [VERAPDF-JSON]');
const parse = f=>JSON.parse(readFileSync(f,'utf8'));
const list = obj=>Array.isArray(obj)?obj:obj.files;
const out={conditions,files:[]};
const live = new Map(veraRun?parse(veraRun).report.jobs.map(j=>{
  const c=j.validationResult?.[0], k=j.itemDetails.name;
  const value=c?{status:c.compliant?'pass':'fail',
    rules:c.details.ruleSummaries.map(r=>r.clause+'-'+r.testNumber),
    cidSystemInfo:c.details.ruleSummaries.filter(r=>r.clause==='7.21.3.1'&&r.testNumber===1)
      .flatMap(r=>r.checks.map(x=>x.errorArguments))}:
    {status:'error',rules:[],why:j.taskException?.exceptionMessage??'No validation result'};
  return [resolve(k),value];
}):[]);
if(veraRun)out.veraVersion=parse(veraRun).report.buildInformation?.releaseDetails?.find(r=>r.id==='apps')?.version ?? null;
for (const dir of readdirSync(corpus).sort()) {
  const generated = join(corpus,dir), pinned = join(source,dir);
  if (!existsSync(join(pinned,'key.json'))) continue;
  const results = [];
  for (const file of readdirSync(generated).filter(s=>s.endsWith('.pdf')).sort()) {
    const bytes=readFileSync(join(generated,file));
    results.push({file, sha256:createHash('sha256').update(bytes).digest('hex'), ...check(bytes)});
  }
  const key = new Map(list(parse(join(pinned,'key.json'))).map(k=>[k.file,k]));
  const reportPath=join(pinned,'verapdf-report.json');
  const vera = new Map((existsSync(reportPath)?list(parse(reportPath)):[]).map(r=>[r.file ?? r.id+'.pdf',r]));
  for (const r of results) {
    const k=key.get(r.file), v=vera.get(r.file);
    if (!k) throw Error('Regenerated filename absent from pinned key: '+dir+'/'+r.file);
    const raw = v?.verapdfCompliant ?? v?.verapdf;
    const status = raw === true || raw === 'true' || raw === 'PASS' ? 'pass' :
      raw === false || raw === 'false' || raw === 'FAIL' ? 'fail' : raw ?? null;
    out.files.push({...r, corpus:dir, key:{condition:k.condition,expected:k.expected,
      sameBytes:k.sha256 == null ? null : k.sha256===r.sha256,
      also:(k.alsoTriggers??[]).map(x=>typeof x==='string'?x:x.condition)},
    vera:v?{status,rules:v.rules??v.failedRules??v.verapdfFailedRules??[]}:null,
    veraLive:live.get(resolve(generated,r.file))??null});
  }
}
function checkedIn(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const full=join(dir,entry.name);
    if(entry.isDirectory()&&entry.name!=='.git')checkedIn(full);
    else if(entry.isFile()&&entry.name.toLowerCase().endsWith('.pdf')){
      const bytes=readFileSync(full);
      out.files.push({file:basename(full),sha256:createHash('sha256').update(bytes).digest('hex'),
        ...check(bytes),corpus:relative(source,dirname(full)),key:null,vera:null,
        veraLive:live.get(resolve(full))??null});
    }
  }
}
checkedIn(source);
writeFileSync(output,JSON.stringify(out,null,2)+'\n');
