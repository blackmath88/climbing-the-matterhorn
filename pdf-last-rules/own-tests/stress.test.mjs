import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,writeFileSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { check,conditions } from '../check.mjs';
import { PDF } from '../lib/pdf.mjs';
import { stress } from './stress-fixtures.mjs';
test('one distinct stress check per condition',()=>assert.deepEqual(stress.map(a=>a[0]).sort(),conditions));
for(const [condition,id,,bytes] of stress)test(condition+' '+id,()=>{
  const dir=mkdtempSync(join(tmpdir(),'matterhorn-legal-'));
  try{
    const original=join(dir,randomUUID()),compressed=join(dir,randomUUID());
    writeFileSync(original,bytes);
    const raw=check(bytes);
    assert.deepEqual(raw.findings.filter(f=>f.condition===condition),[],JSON.stringify(raw));
    assert.deepEqual(raw.abstained.filter(f=>f.condition===condition),[],JSON.stringify(raw));
    const p=spawnSync('qpdf',['--object-streams=generate','--compress-streams=y',original,compressed],{encoding:'utf8'});
    assert.equal(p.status,0,p.stderr);
    const rewritten=readFileSync(compressed);
    assert.match(rewritten.toString('latin1'),/\/ObjStm/);
    const result=check(rewritten);
    assert.deepEqual(result.findings.filter(f=>f.condition===condition),[],JSON.stringify(result));
    assert.deepEqual(result.abstained.filter(f=>f.condition===condition),[],JSON.stringify(result));
    if(condition==='28-002'){
      const doc=new PDF(rewritten);
      assert.equal(doc.tree(doc.root['/ParentTree'],'Nums')[0][0],24);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
