import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateFixtures} from './fixtures.mjs';
import {readPDF} from './reader.mjs';
import {tokenize,cmap} from './syntax.mjs';

test('literal strings, nested syntax, comments, hex padding and binary CMap ranges',()=>{
  assert.equal([...tokenize(String.raw`% ignored
[(a\(b\)\040\101) <6f6> -190] TJ`)][0][0].toString(),'a(b) A');
  assert.equal([...tokenize('<6f6>')][0].toString('hex'),'6f60');
  const decode=cmap('2 begincodespacerange <00> <7f> <8100> <81ff> endcodespacerange '+
    '1 beginbfchar <01> <00e9> endbfchar 2 beginbfrange <8100> <8101> <00ff> <02> <03> [<0058> <00660069>] endbfrange');
  assert.equal(decode(Buffer.from('01810081010203','hex')).map(x=>x.text).join(''),'éÿĀXfi');
  assert.equal(decode(Buffer.from('81','hex')),null);
});

test('32 compressed, nested-form, multi-column PDFs preserve scoped ownership',()=>{
  const t=mkdtempSync(join(tmpdir(),'matterhorn-test-'));
  try {
    const files=generateFixtures(join(t,'pdf'),32);
    for (const [i,file] of files.entries()) {
      execFileSync('qpdf',['--check',file]);
      const d=readPDF(file);
      assert.equal(d.pages.length,2+i%4);
      assert.deepEqual(d.issues,[]);
      assert.equal(d.objects.length,d.pages.length);
      for (const p of d.pages) {
        const zero=p.marks.filter(m=>m.mcid===0);
        assert.equal(zero.length,2);
        const [left,right]=zero;
        assert.equal(left.scope,p.ref);
        assert.notEqual(right.scope,p.ref);
        assert.equal(left.events[0].text,`Left (p${p.n})`);
        assert.equal(left.events[1].text,'Mind the step.');
        assert.equal(right.events[0].text,`Right (p${p.n}) ab`);
        assert.equal(right.events[0].x,320);
        assert.ok(left.events.every(e=>e.x===46));
        assert.ok(zero.every(m=>m.node?.page===p.n));
        assert.ok(d.objects.some(a=>a.page===p.n && a.node.role==='/Link'));
      }
    }
    const corrupt=join(t,'corrupt.pdf');writeFileSync(corrupt,'not a PDF');
    assert.throws(()=>readPDF(corrupt),/qpdf could not safely read the PDF/);
    const raster=join(t,'raster');mkdirSync(raster);
    for(const [i,file] of files.entries()) execFileSync('pdftoppm',['-r','36','-png',file,join(raster,String(i))]);
  }finally{rmSync(t,{recursive:true,force:true});}
});
