import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync,spawnSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {generateFixtures} from './fixtures.mjs';
import {check} from './check.mjs';
import {split} from './split.mjs';
const checker=fileURLToPath(new URL('./check.mjs',import.meta.url));

test('all independent correct PDFs produce no finding',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'matterhorn-correct-'));
  try{
    for(const f of generateFixtures(tmp,32)) {
      const r=check(f);
      assert.deepEqual(r.findings,[],f+': '+JSON.stringify(r.findings));
      assert.equal(r.abstained.length,27);
    }
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
test('identical CLI output when copied alone under a random filename',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'matterhorn-name-'));
  try{
    const [file]=generateFixtures(join(tmp,'original'),1);
    const target=join(tmp,'empty');mkdirSync(target);
    const opaque=join(target,randomUUID()+'.pdf');
    const opposite=join(tmp,'original','key.json');
    writeFileSync(opposite,'this nearby file must never be opened');
    copyFileSync(file,opaque);
    assert.deepEqual(readdirSync(target),[opaque.split('/').at(-1)]);
    const run=f=>execFileSync(process.execPath,[checker,f],{cwd:target});
    assert.deepEqual(run(file),run(opaque));
    const known=process.env.MATTERHORN_POSITIVE_PDF;
    if(known){
      assert.ok(JSON.parse(run(known)).findings.length>0);
      copyFileSync(known,opaque);
      assert.deepEqual(run(known),run(opaque));
    }
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
test('unreadable inputs emit JSON abstentions, stderr and nonzero status',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'matterhorn-unreadable-'));
  try{
    const f=join(tmp,'broken.pdf');writeFileSync(f,'%PDF-1.7\nthis is not a PDF');
    const r=spawnSync(process.execPath,[checker,f],{encoding:'utf8'});
    assert.equal(r.status,1);
    assert.match(r.stderr,/Unreadable PDF/);
    const j=JSON.parse(r.stdout);
    assert.deepEqual(j.findings,[]);
    assert.equal(j.abstained.length,27);
    assert.ok(j.abstained.every(x=>x.why.includes('Unreadable PDF')));
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
test('fixed split is input-order independent and keeps pairs together',()=>{
  const f=Array.from({length:65},(_,i)=>['pass','fail'].map(expected=>({
    file:i+expected+'.pdf',pairId:String(i),condition:String(i%27),expected
  }))).flat();
  const a=split(f), b=split(f.toReversed());
  assert.deepEqual(a,b);
  assert.equal([...a.values()].filter(x=>x==='tuning').length,66);
  for(let i=0;i<65;i++)assert.equal(a.get(i+'pass.pdf'),a.get(i+'fail.pdf'));
});
