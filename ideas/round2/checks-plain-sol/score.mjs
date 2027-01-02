import {readFileSync,readdirSync} from 'node:fs';
import {basename,join} from 'node:path';
import {check} from './check.mjs';
import {split,seed} from './split.mjs';
import {conditions} from './conditions.mjs';

const [dir,key,...args]=process.argv.slice(2);
if(!dir || !key || args.length) {
  console.error('Usage: node score.mjs DIR KEY.json'); process.exit(2);
}
const files=JSON.parse(readFileSync(key,'utf8')).files;
if(!Array.isArray(files)||files.some(f=>typeof f.file!=='string'||basename(f.file)!==f.file)||
   new Set(files.map(x=>x.file)).size!==files.length) throw Error('invalid file list in key');
const labels=split(files);
const empty=()=>Object.fromEntries(Object.keys(conditions).map(c=>[c,{
  planted:0,finds:0,misses:0,alarms:0,offTarget:0,abstentions:0,plantedAbstentions:0
}]));
const groups=Object.fromEntries(['tuning','heldOut','controls','independent'].map(g=>[g,
  {files:0,correctFiles:0,correctFilesWithAlarm:0,perCondition:empty()}]));
const failures=[], alarmDetails=[], offTargetDetails=[];
function run(file,group,f) {
  const g=groups[group], correct=f?.expected!=='fail';
  g.files++; if(correct) g.correctFiles++;
  if(!correct) g.perCondition[f.condition].planted++;
  let r;
  try {r=check(join(dir,file));}
  catch(e) {failures.push({file,group,why:e.message});if(!correct) g.perCondition[f.condition].misses++;return;}
  const hits=new Set(r.findings.map(x=>x.condition));
  const abs=new Set(r.abstained.map(x=>x.condition));
  if(correct&&hits.size) g.correctFilesWithAlarm++;
  for (const [c,row] of Object.entries(g.perCondition)) {
    if(abs.has(c)) row.abstentions++;
    if(!correct && c===f.condition) {
      if(hits.has(c)) row.finds++; else row.misses++;
      if(abs.has(c)) row.plantedAbstentions++;
    } else if(hits.has(c)) {
      const detail={file,group,condition:c,findings:r.findings.filter(x=>x.condition===c)};
      if(correct) {row.alarms++;alarmDetails.push(detail);}
      else {row.offTarget++;offTargetDetails.push(detail);}
    }
  }
}
const indexed=new Set(files.map(f=>f.file));
for(const f of files) run(f.file,labels.get(f.file),f);
for(const file of readdirSync(dir).sort())
  if(/\.pdf$/i.test(file)&&!indexed.has(file)) run(file,'independent');
console.log(JSON.stringify({seed,groups,failures,alarmDetails,offTargetDetails},null,2));
if(failures.length) process.exitCode=1;
