#!/usr/bin/env node
import assert from 'node:assert/strict';
import {existsSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeBaseNotice, renderDocument} from '../pdf-tests-meaning/pdf-writer.mjs';
import {runApply} from './apply.mjs';
import {buildPlan} from './plan.mjs';
import {inTemp, inspect, json, pageData, writeCandidate} from './pdf.mjs';
import {tree} from './test.mjs';

function document(good) {
  const b=makeBaseNotice({place:'Vorratsgarten K Kiesel',title:'Karten und Fächer',
    intro:['Nur trockene Karten einlegen.'],
    extraBlocks:[{id:'laufzeile',lines:['Karten und Faecher | Blatt 1'],x:48,y:42,size:9,font:'R',
      ...(good?{artifact:'Pagination'}:{})}],
    extraNodes:good?{}:{fuss:{role:'P',kids:['@laufzeile']}},
    extraDocKids:good?[]:['fuss']});
  return renderDocument(b);
}

export function decorationTest() {
  return inTemp(null,tmp=>{
    const u=document(false), ordinary=join(tmp,'normal.pdf'), twin=join(tmp,'korrekt.pdf');
    writeFileSync(ordinary,u.bytes);writeFileSync(twin,document(true).bytes);
    const d=inspect(ordinary), node=d.c.nodes.find(n=>n.ref===u.containers.fuss.object+' 0 R');
    const f={id:'fuss',condition:'18-001',page:1,place:{object:node.ref}};
    const report={version:1,pageCount:1,findings:[f]};
    const forbid=buildPlan(d,report).items[0];
    assert.equal(forbid.edit,null);
    assert.match(forbid.change,/weder vorgelesen noch als Schmuck markiert/);

    // Invent the special input: an artifact identified in the content but still in the structure tree.
    // Only the fixture writer touches a content stream, not the repair.
    const raw=structuredClone(d.raw);
    const s=raw['obj:'+d.rawJSON.pages[0].contents[0]].stream;
    assert.equal(s.dict['/Filter'],undefined);
    const bytes=Buffer.from(s.data,'base64').toString('latin1');
    const old='/Span << /MCID '+node.marks[0].mcid+' >> BDC';
    const replacement=old.replace('/Span','/Artifact').replace(' >>',' /Type /Pagination >>');
    assert.equal(bytes.split(old).length,2);
    s.data=Buffer.from(bytes.replace(old,replacement),'latin1').toString('base64');
    const file=writeCandidate(d,raw,tmp), decorated=inspect(file);
    const aim=decorated.c.nodes.find(n=>n.marks.some(m=>m.artifact));
    assert.ok(aim);
    const plan=buildPlan(decorated,{...report,findings:[{...f,place:{object:aim.ref}}]});
    const action=plan.items[0];
    assert.ok(action.edit?.op==='decor',JSON.stringify(action));
    const o={file,plan:join(tmp,'plan.json'),decisions:join(tmp,'wahl.json'),out:join(tmp,'neu.pdf')};
    writeFileSync(o.plan,json(plan));
    const choices=decisions=>writeFileSync(o.decisions,json({version:1,planId:plan.planId,decisions}));
    choices([]);
    assert.equal(runApply(o).created,false);
    assert.ok(!existsSync(o.out));
    choices([{id:action.id,choice:'übernehmen'}]);
    assert.equal(runApply(o).changes,1);
    const result=inspect(o.out);
    assert.deepEqual(tree(result),tree(inspect(twin)));
    assert.deepEqual(pageData(result),pageData(decorated));
    assert.ok(result.c.marks.some(m=>m.artifact&&m.mcid===node.marks[0].mcid&&!m.node));
    return {repariert:1,verweigert:1,gleichWieZwilling:true,seitenobjekteUnverändert:true,keineAusgabeOhneFreigabe:true};
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const result=decorationTest();
  if(process.argv[2])writeFileSync(resolve(process.argv[2]),json(result));
  console.log(json(result));
}
