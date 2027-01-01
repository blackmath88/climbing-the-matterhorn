import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {conditions} from '../../pdf-last-rules/check.mjs';
import {fileRules,runFileRules} from '../filerules.mjs';
import {merge} from '../findings.mjs';
import {run} from '../guide.mjs';

const own=new URL('../../pdf-last-rules/own-tests/pdfs/',import.meta.url).pathname;
const key=JSON.parse(readFileSync(join(own,'key.json'),'utf8'));
const entries=Array.isArray(key)?key:Object.values(key).find(Array.isArray);
const bad=entries.find(e=>e.condition==='17-002'&&e.expected==='fail');

test('Jede Dateiregel hat einen deutschen Text',()=>assert.deepEqual(Object.keys(fileRules).sort(),[...conditions].sort()));
test('Gleiche Stelle ergibt einen Hinweis, Unentschiedenes bleibt sichtbar',()=>{
  const r=runFileRules(new URL(import.meta.url).pathname,()=>({findings:[
    {condition:'19-004',object:'4 0 R',page:null,why:'a'},{condition:'19-004',object:'4 0 R',page:null,why:'b'},{condition:'19-004',object:'5 0 R',page:null,why:'c'}],
    abstained:[{condition:'31-016',why:'x'}]}));
  const merged=merge(r.findings);
  assert.equal(merged.length,2);
  assert.equal(new Set(merged.map(x=>x.id)).size,2);
  assert.deepEqual(r.open,[{condition:'31-016',why:'x'}]);
});
test('Der Bericht zeigt einen Fund der Dateiregeln auf Deutsch',async()=>{
  const out=mkdtempSync(join(tmpdir(),'pdf-guide-test-'));
  try {
    const report=await run({file:join(own,bad.file.split('/').at(-1)),out,provider:'none'});
    assert.ok(report.findings.some(f=>f.condition==='17-002'&&f.source==='filerule'));
    assert.match(readFileSync(join(out,'report.html'),'utf8'),/Fehlt der Formel eine Beschreibung\?/);
  } finally {rmSync(out,{recursive:true,force:true});}
});
