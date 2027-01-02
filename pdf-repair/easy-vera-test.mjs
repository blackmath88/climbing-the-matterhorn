import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {run as guide} from '../pdf-guide/guide.mjs';
import {runVera} from '../pdf-guide/findings.mjs';
import {runPlan} from './plan.mjs';
import {runApply} from './apply.mjs';
import {hash, inTemp, json} from './pdf.mjs';

const corpus=resolve(process.argv[2]??'');
const long=resolve(process.argv[3]??'');
const fixtures=[
  [join(corpus,'pdf-tests-meaning','13-004-figure-no-alt-fail.pdf'),'7.3-1','13-004','Beschreibung der Abbildung'],
  [join(corpus,'pdf-tests-meaning','11-003-outlines-no-catalog-lang-fail.pdf'),'7.2-2','11-003','de-CH'],
  [join(corpus,'pdf-tests-rest','19-003-direct-note-id-bad.pdf'),'7.9-1','19-003','note-1'],
  [join(long,'5824d3ee3875.pdf'),'7.4.2-1','14-003','2'],
  [join(long,'e260be355ca5.pdf'),'7.18.1-3','28-005','Name'],
];
for(const [file,rule,condition,answer] of fixtures) {
  const r=await (async()=>{
    const report=await guide({file,out:join(long,'.easy-vera-'+condition),provider:'none',verapdf:true});
    return report;
  })();
  inTemp(null,tmp=>{
    const veraBefore=r.findings.filter(f=>f.condition.startsWith('veraPDF:UA1:'));
    const original=veraBefore.find(f=>f.condition==='veraPDF:UA1:'+rule);
    assert.ok(original, rule);
    assert.equal(original.page,null);
    assert.ok(!original.place.object);
    const report=join(tmp,'report.json');
    writeFileSync(report,json({...r,findings:veraBefore}));
    const plan=runPlan({file,report,out:tmp});
    const actions=plan.items.filter(a=>a.condition===condition&&a.edit&&a.from.includes(original.id));
    assert.equal(actions.length,1,condition);
    const [item]=actions;
    assert.ok(item.page&&item.object&&item.before&&item.after);
    assert.match(readFileSync(join(tmp,'plan.html'),'utf8'),/data:image\/jpeg;base64,/);
    const decisions=join(tmp,'entscheidungen.json'), out=join(tmp,'ausgabe.pdf');
    const digest=hash(readFileSync(file));
    const approve=list=>writeFileSync(decisions,json({version:1,planId:plan.planId,decisions:list}));
    const options={file,plan:join(tmp,'plan.json'),decisions,out};
    approve([]);
    assert.deepEqual(runApply(options),{created:false});
    assert.ok(!existsSync(out));
    approve([{id:item.id,choice:'übernehmen',text:answer}]);
    assert.ok(runApply(options).created);
    assert.equal(hash(readFileSync(file)),digest);
    const after=runVera(out).map(f=>f.condition);
    assert.ok(!after.includes(original.condition),condition+' blieb bestehen');
    assert.ok(after.every(c=>veraBefore.some(f=>f.condition===c)),condition+' erzeugte einen neuen Hinweis');
    console.log(condition+' '+rule+' OK');
  });
}
