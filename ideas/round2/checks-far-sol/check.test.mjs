import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {fixture} from './fixtures.mjs';
import {check} from './check.mjs';
import {split} from './split.mjs';

const cli=fileURLToPath(new URL('./check.mjs',import.meta.url));
test('one file renamed and alone, plus a clear unreadable-file failure',()=>{
  const dir=mkdtempSync(join(tmpdir(),'matterhorn-cli-'));
  try {
    const original=join(dir,'self-generated.pdf'), isolated=join(dir,'isolated');
    const originalFixture=process.env.MATTERHORN_TWINS;
    let positive;
    if(originalFixture) {
      const {files}=JSON.parse(readFileSync(join(originalFixture,'key.json'),'utf8'));
      const part=split(files);
      positive=files.find(f=>f.condition==='13-006'&&f.expected==='fail'&&part(f)==='tuning');
      assert.ok(positive);
      copyFileSync(join(originalFixture,positive.file),original);
    } else fixture(original,0);
    mkdirSync(isolated);
    const renamed=join(isolated,randomUUID()+'.pdf');
    copyFileSync(original,renamed);
    assert.deepEqual(readdirSync(isolated),[renamed.split('/').at(-1)]);
    const expected=execFileSync(process.execPath,[cli,original]);
    assert.deepEqual(execFileSync(process.execPath,[cli,renamed],{cwd:isolated}),expected);
    if(positive) assert.ok(JSON.parse(expected).findings.some(x=>x.condition==='13-006'));
    const broken=join(dir,'broken.pdf');
    writeFileSync(broken,'not a PDF');
    const result=spawnSync(process.execPath,[cli,broken],{encoding:'utf8'});
    assert.equal(result.status,2);
    assert.equal(result.stdout,'');
    assert.match(result.stderr,/PDF check failed: qpdf could not read PDF/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
test('28 independent PDFs give no alarms; 8 challenge variants included',()=>{
  const dir=mkdtempSync(join(tmpdir(),'matterhorn-controls-'));
  try {
    const generator=fileURLToPath(new URL('./fixtures.mjs',import.meta.url));
    execFileSync(process.execPath,[generator,dir]);
    execFileSync(process.execPath,[generator,dir,'--challenge']);
    const entries=readdirSync(dir).sort();
    assert.equal(entries.length,28);
    for(const f of entries) {
      const result=check(resolve(dir,f));
      assert.deepEqual(result.findings,[],f);
      assert.equal(result.abstained.length,13);
    }
  } finally {rmSync(dir,{recursive:true,force:true});}
});
