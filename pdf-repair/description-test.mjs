#!/usr/bin/env node
import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {makeBaseNotice, renderDocument} from '../pdf-tests-meaning/pdf-writer.mjs';
import {runApply} from './apply.mjs';
import {buildPlan, runPlan} from './plan.mjs';
import {inTemp, inspect, json, pageData} from './pdf.mjs';
import {tree} from './test.mjs';
import {pathToFileURL} from 'node:url';

function document(good) {
  const defs=[
    ['Hinweis','Annot','28-004',{subtype:'Text',rect:[48,580,64,596]},'Der Tresen schliesst heute um elf Uhr.'],
    ['Feld','Form','28-005',{subtype:'Widget',ft:'Tx',fieldName:'postfach',rect:[48,540,184,558]},'Nummer des Postfachs'],
    ['Sprung','Link','28-011',{subtype:'Link',targetY:732,rect:[48,490,153,507]},'Zur Übersicht am Seitenanfang']
  ];
  const b=makeBaseNotice({place:'Vorratsgarten K Kiesel',title:'Karten und Fächer',intro:['Wählen Sie ein Fach oder lesen Sie den Vermerk.']});
  b.annotations={};
  for(const [id,role,,spec,alt] of defs){
    b.nodes[id]={role,kids:['!'+id],...(good?{alt}:{})};
    b.nodes.document.kids.push(id);
    b.annotations[id]=spec;
  }
  const result=renderDocument(b);
  return {bytes:result.bytes,defs,objects:result.annotations};
}

export function descriptionTest() {
  return inTemp(null,tmp=>{
    const broken=document(false), twin=document(true);
    const file=join(tmp,'ohne.pdf'), good=join(tmp,'mit.pdf');
    writeFileSync(file,broken.bytes);writeFileSync(good,twin.bytes);
    const d=inspect(file);
    assert.deepEqual(d.c.issues,[]);
    const r={version:1,pageCount:1,findings:broken.defs.map(([id,,condition])=>({id,condition,
      page:1,place:{object:broken.objects[id].object+' 0 R'}}))};
    const data=join(tmp,'bericht.json'), dir=join(tmp,'plan');
    writeFileSync(data,json(r));
    const plan=runPlan({file,report:data,out:dir});
    assert.deepEqual(plan,buildPlan(d,r));
    assert.equal(plan.items.length,3);
    assert.ok(plan.items.every(a=>a.edit?.op==='description'&&a.box&&a.context.includes('Davor:')),JSON.stringify(plan.items));
    const decisions=join(tmp,'wahl.json'), out=join(tmp,'neu.pdf');
    const o={file,decisions,out,plan:join(dir,'plan.json')};
    const opts=plan.items.map(a=>({id:a.id,choice:'übernehmen',text:broken.defs.find(f=>f[0]===a.from[0])[4]}));
    for(const choice of [[],[{...opts[0],text:' '}]]){
      writeFileSync(decisions,json({version:1,planId:plan.planId,decisions:choice}));
      if(choice.length)assert.throws(()=>runApply(o),/gültige Eingabe/);
      else assert.equal(runApply(o).created,false);
      assert.ok(!existsSync(out));
    }
    writeFileSync(decisions,json({version:1,planId:plan.planId,decisions:opts}));
    assert.equal(runApply(o).changes,3);
    const after=inspect(out);
    assert.deepEqual(tree(after),tree(inspect(good)));
    assert.deepEqual(pageData(d),pageData(after));
    const html=readFileSync(join(dir,'plan.html'),'utf8');
    assert.equal((html.match(/class="marker"/g)??[]).length,3);
    return {repariert:3,conditions:r.findings.map(f=>f.condition),gleichWieZwilling:true,seitenobjekteUnverändert:true,
      verweigertOhneText:true,keineAusgabeOhneFreigabe:true,markierteBilder:3};
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const result=descriptionTest();
  if(process.argv[2])writeFileSync(resolve(process.argv[2]),json(result));
  console.log(json(result));
}
