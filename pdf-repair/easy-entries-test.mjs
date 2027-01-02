import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {runVera} from '../pdf-guide/findings.mjs';
import {run as guide} from '../pdf-guide/guide.mjs';
import {runPlan} from './plan.mjs';
import {runApply} from './apply.mjs';
import {entryCandidates} from './easy-entries.mjs';
import {hash, inTemp, inspect, json} from './pdf.mjs';

const corpus=resolve(process.argv[2]??'');
const fixtures=[
  ['meaning','06-001-no-metadata-fail.pdf','06-001','7.1-8',null,true],
  ['meaning','06-003-info-only-title-fail.pdf','06-003','7.1-9'],
  ['meaning','07-001-vp-without-key-fail.pdf','07-001','7.1-10'],
  ['meaning','07-002-indirect-false-fail.pdf','07-002','7.1-10'],
  ['rest','20-001-configs-indirect-empty-utf16-bad.pdf','20-001','7.10-1','Vue simplifiée'],
  ['rest','20-002-default-missing-name-bad.pdf','20-002','7.10-1','Standardansicht'],
  ['rest','20-003-configs-indirect-as-bad.pdf','20-003','7.10-2'],
  ['rest','21-001-kids-tree-missing-f-bad.pdf','21-001','7.11-1'],
  ['rest','25-001-xfa-single-stream-bad.pdf','25-001','7.15-1',null,true],
  ['rest','28-008-link-missing-tabs-bad.pdf','28-008','7.18.3-1'],
  ['rest','28-009-page2-indirect-tabs-column-bad.pdf','28-009','7.18.3-1'],
  ['objects','28-010-a.pdf','28-010','7.18.4-1'],
  ['objects','28-012-a.pdf','28-012','7.18.5-2','Lien vers le suivi en ligne des demandes (portail citoyen de la commune)'],
];
let failures=0;
for(const [folder,pdf,condition,rule,answer,refused] of fixtures) {
  const file=join(corpus,'pdf-tests-'+folder,pdf);
  const reportDir=join(corpus,'.easy-test-'+condition);
  try {
    const r=await guide({file,out:reportDir,provider:'none',verapdf:true});
    inTemp(null,tmp=>{
      const source=r.findings.find(f=>f.condition==='veraPDF:UA1:'+rule);
      assert.ok(source,'veraPDF meldet die erwartete Regel nicht.');
      const plan=runPlan({file,report:join(reportDir,'report.json'),out:tmp});
      const actions=plan.items.filter(a=>a.condition===condition&&a.from.includes(source.id));
      assert.equal(actions.length,1,JSON.stringify(plan.items.map(a=>[a.condition,a.change])));
      const item=actions[0];
      if(refused){assert.ok(!item.edit&&item.change);return;}
      assert.ok(item.edit&&item.page&&item.before&&item.after,item.change);
      const decisions=join(tmp,'wahl.json'), out=join(tmp,'ausgabe.pdf'), digest=hash(readFileSync(file));
      const apply=list=>{
        writeFileSync(decisions,json({version:1,planId:plan.planId,decisions:list}));
        return runApply({file,plan:join(tmp,'plan.json'),decisions,out});
      };
      assert.ok(!apply([]).created&&!existsSync(out));
      const choice={id:item.id,choice:'übernehmen'};
      if(item.ask)choice.text=answer;
      assert.ok(apply([choice]).created);
      assert.equal(hash(readFileSync(file)),digest);
      const after=runVera(out).map(f=>f.condition);
      assert.ok(!after.includes(source.condition),condition+' blieb bestehen');
      assert.ok(after.every(c=>r.findings.some(f=>f.condition===c)),condition+' erzeugte einen neuen Hinweis: '+after);
      assert.equal(entryCandidates(inspect(out),condition).length,0);
    });
    console.log(condition+' '+rule+' '+(refused?'begründet abgelehnt':'OK'));
  } catch(e) {failures++;console.error(condition+' '+e.message);}
}
assert.equal(failures,0);
