import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fixture} from './fixtures.mjs';
import {readPDF} from './reader.mjs';
import {tokens} from './syntax.mjs';

test('literal strings, nested delimiters, odd hex and signed TJ adjustments',()=>{
  const [a,op]=[...tokens(Buffer.from(String.raw`[(a(b)c\050\051\\) -270 <414>] TJ`))];
  assert.equal(a[0].toString(),'a(b)c()\\'); assert.equal(a[1],-270);
  assert.equal(a[2].toString(),'A@'); assert.equal(op.word,'TJ');
});
test('nested Forms, inherited resources, scope isolation and number tree across 20 files',()=>{
  const dir=mkdtempSync(join(tmpdir(),'matterhorn-reader-'));
  try {
    for(let i=0;i<20;i++) {
      const file=join(dir,i+'.pdf'); fixture(file,i);
      execFileSync('qpdf',['--check',file]);
      assert.match(execFileSync('qpdf',['--show-xref',file],{encoding:'utf8'}),/compressed; stream =/);
      const d=readPDF(file);
      assert.deepEqual(d.issues,[]);
      assert.equal(d.pages.length,2+i%4);
      const used=new Set();
      for(const p of d.pages) {
        const [left,right]=p.events.filter(e=>e.group?.id===0);
        assert.ok(left&&right);
        assert.equal(left.text,'Column (left) record '+p.number+' in folio '+i);
        assert.equal(right.text,'Column right record '+p.number+' in folio '+i);
        assert.ok(left.node && right.node && left.node!==right.node);
        assert.equal(left.node.events.length,1);
        assert.equal(right.node.events.length,2);
        assert.equal(left.node.pg,p.ref);
        assert.equal(right.node.pg,p.ref);
        assert.equal(left.x,45); assert.equal(left.y,627);
        assert.equal(right.x,320);
        assert.ok(!used.has(left.node.object) && !used.has(right.node.object));
        used.add(left.node.object); used.add(right.node.object);
        assert.ok(d.objrs.some(o=>o.page===p.number && o.subtype==='Link' && o.backlinkMatches));
      }
    }
    const garbage=join(dir,'garbage.pdf'); writeFileSync(garbage,'not a PDF');
    assert.throws(()=>readPDF(garbage),/qpdf could not read PDF/);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
