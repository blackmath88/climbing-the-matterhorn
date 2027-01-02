import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {praxisFixture} from './praxis-fixtures.mjs';

const root=process.env.PRAXIS_CODE?pathToFileURL(resolve(process.env.PRAXIS_CODE)+'/'):new URL('../../',import.meta.url);
const {qjson,readPDF}=await import(new URL('pdf-guide/upstream/reader.mjs',root));
const {PDF}=await import(new URL('pdf-last-rules/lib/pdf.mjs',root));
function fixture(t,split) {
  const dir=mkdtempSync(join(tmpdir(),'praxis-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const data=praxisFixture(split), file=join(dir,'erfunden.pdf');
  writeFileSync(file,data.bytes);
  return {...data,file};
}

test('Geteilte Inhaltsströme: Wörter, Namen und Markierung bleiben erhalten',t=>{
  const {file}=fixture(t,true);
  const doc=readPDF(file);
  assert.equal(doc.nodes[0].marks[0].events[0].text,'Lesbarer Hinweis');
  assert.deepEqual(doc.issues,[]);
});

test('Rasterdaten bleiben bei beiden Prüfwegen draussen; Bild und Text bleiben erfasst',t=>{
  const {file,bytes,image}=fixture(t,false);
  const graph=qjson(file), entry=graph.qpdf[1]['obj:'+image].stream;
  assert.equal(entry.dict['/Subtype'],'/Image');
  assert.equal(entry.dict['/Width'],2);
  assert.equal(entry.data,undefined);
  assert.equal(new PDF(bytes).obj(image).stream.data,undefined);
  const doc=readPDF(file);
  assert.equal(doc.pages[0].unmarked[0].kind,'image');
  assert.equal(doc.nodes[0].marks[0].events[0].text,'Lesbarer Hinweis');
});
