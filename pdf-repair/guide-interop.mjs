#!/usr/bin/env node
import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {run as guide} from '../pdf-guide/guide.mjs';
import {runApply} from './apply.mjs';
import {runPlan} from './plan.mjs';
import {inTemp, inspect, json} from './pdf.mjs';
import {tree} from './test.mjs';

async function interop(corpus) {
  // inTemp is synchronous. Keep its temporary directory until the single async guide read finishes.
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const work=mkdtempSync(join(tmpdir(),'guide-repair-'));
  try{
    const file=join(corpus,'twins','13-003-bicycle-rail-caption-bad.pdf');
    const good=join(corpus,'twins','13-003-bicycle-rail-caption-good.pdf');
    const from=join(work,'guide');
    const report=await guide({file,out:from,provider:'none'});
    const hit=report.findings.find(f=>f.condition==='13-003');
    assert.ok(hit?.id&&hit?.place?.object&&hit?.evidence.length);
    const guideKey=readFileSync(join(from,'report.html'),'utf8').match(/data-report="([a-f0-9]{20})"/)?.[1];
    assert.ok(guideKey);
    return inTemp(work,tmp=>{
      const checked=join(tmp,'checked.json'), reportPath=join(from,'report.json');
      const check=entscheidung=>writeFileSync(checked,json({version:1,bericht:guideKey,entscheidungen:[{
        findingId:hit.id,entscheidung}]}));
      check('stimmt nicht');
      const filtered=runPlan({file,report:reportPath,checked,out:join(tmp,'filtered')});
      assert.ok(!filtered.items.some(a=>a.condition==='13-003'));
      check('stimmt');
      const dir=join(tmp,'plan'), plan=runPlan({file,report:reportPath,checked,out:dir});
      const item=plan.items.find(a=>a.condition==='13-003');
      assert.ok(item?.edit);
      const o={file,plan:join(dir,'plan.json'),decisions:join(tmp,'wahl.json'),out:join(tmp,'neu.pdf')};
      const decisions=entries=>writeFileSync(o.decisions,json({version:1,planId:plan.planId,decisions:entries}));
      decisions([]);
      assert.equal(runApply(o).created,false);assert.ok(!existsSync(o.out));
      decisions([{id:item.id,choice:'übernehmen'}]);
      assert.equal(runApply(o).changes,1);
      assert.deepEqual(tree(inspect(o.out)),tree(inspect(good)));
      return {guideProvider:'none',condition:hit.condition,rejectedFindingOmitted:true,
        guideConfirmationIsNotApproval:true,actualReportWorked:true,readingTreeMatchesTwin:true};
    });
  }finally{rmSync(work,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  if(!process.argv[2])throw Error('Bitte den Ordner mit den Prüfkorpora angeben.');
  const result=await interop(resolve(process.argv[2]));
  if(process.argv[3])writeFileSync(resolve(process.argv[3]),json(result));
  console.log(json(result));
}
