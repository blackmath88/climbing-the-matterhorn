import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { filename, fixtures } from './generate.mjs';

const cli = fileURLToPath(new URL('../check.mjs',import.meta.url));
function run(file) {
  const p = spawnSync(process.execPath,[cli,file],{encoding:'utf8'});
  assert.equal(p.status,0,p.stderr); return JSON.parse(p.stdout);
}
for (const f of fixtures) test(filename(f), () => {
  const dir = mkdtempSync(join(tmpdir(),'matterhorn-copy-'));
  try {
    const original = fileURLToPath(new URL('./pdfs/' + filename(f),import.meta.url));
    const base = run(original);
    assert.equal(base.findings.some(x=>x.condition===f[0]),f[2],JSON.stringify(base));
    assert.equal(base.abstained.some(x=>x.condition===f[0]),false,JSON.stringify(base));
    const path = join(dir,randomUUID());
    copyFileSync(original,path);
    assert.equal(readdirSync(dir).length,1);
    assert.deepEqual(run(path),base);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
