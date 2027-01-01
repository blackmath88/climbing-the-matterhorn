import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const [twins,fresh]=process.argv.slice(2);
if(!twins||!fresh) throw Error('Aufruf: node pdf-guide/test/corpus.mjs TWINS-ORDNER FRESH-ORDNER');
const output=mkdtempSync(join(tmpdir(),'pdf-guide-corpus-'));
const cli=fileURLToPath(new URL('../guide.mjs',import.meta.url));
const trap=fileURLToPath(new URL('deny-network.mjs',import.meta.url));
try {
  for(const [dir,count] of [[twins,141],[fresh,135]]) {
    const key=JSON.parse(readFileSync(join(dir,'key.json'),'utf8'));
    const rows=Array.isArray(key)?key:key.files;
    assert.equal(rows.length,count);
    let clean=0, alarms=0, matched=0, wrong=0, total=0;
    for(const f of rows) {
      try {
        const out=join(output,'report');
        const check=spawnSync(process.execPath,['--import',trap,cli,join(dir,f.file),'--out',out],{encoding:'utf8'});
        assert.equal(check.status,0,check.stderr);
        assert.doesNotMatch(check.stderr,/NETWORK_CALL_ATTEMPT/);
        const r=JSON.parse(readFileSync(join(out,'report.json'),'utf8'));
        assert.ok(r.pageCount>0);
        assert.match(readFileSync(join(out,'report.html'),'utf8'),/PDF prüfen/);
        total++;
        if(f.expected==='pass') {clean++;if(r.findings.length) alarms++;}
        else if(r.findings.some(h=>h.condition===f.condition)) matched++;
        if(f.expected==='fail'&&r.findings.some(h=>h.condition!==f.condition)) wrong++;
      } catch(e) {throw Error(f.file+': '+e.message);}
    }
    console.log(JSON.stringify({corpus:dir,total,clean,alarms,matched,wrong}));
    if(count===135) {assert.equal(clean,81);assert.equal(alarms,0);}
  }
} finally {rmSync(output,{recursive:true,force:true});}
