import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {runVera} from '../pdf-guide/findings.mjs';
import {runApply} from './apply.mjs';
import {fontCandidates,readEasyMap} from './easy-font.mjs';
import {inTemp,inspect,json} from './pdf.mjs';
import {runPlan} from './plan.mjs';

const root=resolve(process.argv[2]??''), folder=join(root,'pdf-tests-fonts'), long=resolve(process.argv[3]??'');
const key=JSON.parse(readFileSync(join(folder,'key.json')));
const cases=key.files??key, lt=JSON.parse(readFileSync(join(long,'key.json')));
const fixtures=[...cases.filter(f=>f.expected==='fail'&&/^(?:17-003|31-02[789])$/u.test(f.condition)).map(f=>
  [join(folder,f.file),join(folder,cases.find(g=>g.pairId===f.pairId&&g.expected==='pass').file),f.condition]),
  ...lt.flatMap(row=>row.mistakes.filter(m=>m.condition==='31-028'||m.condition==='31-029').map(m=>
    [join(long,row.file),join(long,lt.find(g=>g.documentId===row.documentId&&!g.mistakes.length).file),m.condition]))];

export function twinTranslation(d,twin,item) {
  const {edit:e}=item, base=d.c.get(e.object)['/BaseFont'];
  const find=x=>{
    const matches=Object.values(x.raw).filter(o=>o.value?.['/BaseFont']===base&&o.value['/ToUnicode']!==undefined);
    assert.equal(matches.length,1,base);
    return readEasyMap(x.c.stream(matches[0].value['/ToUnicode']),e.width);
  };
  const good=find(twin);
  assert.ok(good);
  const answer=e.glyphs.filter(g=>g.text===null).map(g=>{
    const hex=good.map.get(g.code);
    assert.ok(hex,base+' '+g.code);
    const text=Buffer.from(hex,'hex').swap16().toString('utf16le');
    assert.equal([...text].length,1);
    return 'U+'+text.codePointAt(0).toString(16).padStart(4,'0');
  }).join(' ');
  return {answer,check(after) {
    const got=find(after);
    assert.deepEqual(got.spaces,good.spaces);
    assert.deepEqual(got.map,good.map);
  }};
}
if(process.argv[1]?.endsWith('/easy-font-test.mjs')||process.argv[1]==='easy-font-test.mjs') {
  let failures=0;
  for(const [file,good,condition] of fixtures){
    try {
      inTemp(null,tmp=>{
        const d=inspect(file), target=inspect(good), before=runVera(file);
        const original=fontCandidates(d,condition);
        assert.equal(original.length,1);
        const report=join(tmp,'report.json'), choices=join(tmp,'wahl.json');
        const findings=before.map((f,i)=>({...f,id:'vera-'+i}));
        writeFileSync(report,json({version:1,pageCount:d.c.pages.length,findings}));
        const plan=runPlan({file,report,out:tmp});
        const item=plan.items.find(a=>a.condition===condition&&a.edit);
        assert.ok(item&&item.from.some(f=>f.startsWith('vera-')),'Kein Vorschlag aus dem echten Prüfbericht.');
        assert.match(readFileSync(join(tmp,'plan.html'),'utf8'),/data:image\/png;base64,/u);
        const twin=twinTranslation(d,target,item);
        const out=join(tmp,'ausgabe.pdf'), apply=()=>runApply({file,plan:join(tmp,'plan.json'),decisions:choices,out});
        if(item.ask){
          writeFileSync(choices,json({version:1,planId:plan.planId,decisions:[{id:item.id,choice:'übernehmen',text:'U+0000'}]}));
          assert.throws(apply,/fehlenden, sichtbaren Zeichen/);
        }
        writeFileSync(choices,json({version:1,planId:plan.planId,decisions:[{id:item.id,choice:'übernehmen',...(item.ask?{text:twin.answer}:{})}]}));
        assert.ok(apply().created);
        twin.check(inspect(out));
        const after=runVera(out).map(f=>f.condition);
        assert.ok(after.every(c=>before.some(f=>f.condition===c)),after.join(', '));
      });
      console.log(condition+' '+file.split('/').at(-1)+' OK');
    }catch(e){failures++;console.error(condition+' '+file.split('/').at(-1)+' '+e.message);}
  }
  assert.equal(failures,0);
}
