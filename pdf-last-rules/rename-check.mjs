import { mkdtempSync,readFileSync,copyFileSync,readdirSync,rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const [corpus,source,results]=process.argv.slice(2);
if(!results)throw Error('Usage: node rename-check.mjs GENERATED-CORPUS PINNED-REPOSITORY corpus-results.json');
const a=JSON.parse(readFileSync(results,'utf8'));
const cli=fileURLToPath(new URL('./check.mjs',import.meta.url));
let count=0;
for(const f of a.files){
  if(f.key&&!a.conditions.includes(f.key.condition)&&!f.key.also.some(k=>a.conditions.includes(k)))continue;
  const dir=mkdtempSync(join(tmpdir(),'matterhorn-renamed-'));
  try{
    const dst=join(dir,randomUUID());
    copyFileSync(join(f.key?corpus:source,f.corpus,f.file),dst);
    assert.equal(readdirSync(dir).length,1);
    const r=spawnSync(process.execPath,[cli,dst],{encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    assert.deepEqual(JSON.parse(r.stdout),{findings:f.findings,abstained:f.abstained},f.corpus+'/'+f.file);
    count++;
  }finally{rmSync(dir,{recursive:true,force:true});}
}
console.log(count+' keyed target/secondary cases and checked-in PDFs retained identical JSON after renaming.');
