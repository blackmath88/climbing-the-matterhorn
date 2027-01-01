#!/usr/bin/env node
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {merge, rules as guideRules} from '../pdf-guide/findings.mjs';
import {runFileRules} from '../pdf-guide/filerules.mjs';
import {buildPlan} from './plan.mjs';
import {runApply} from './apply.mjs';
import {inspect, inTemp, json} from './pdf.mjs';
import {titleSlot} from './title.mjs';

const here=dirname(fileURLToPath(import.meta.url)), repo=dirname(here);
const cores=['twins','pdf-tests-tags','pdf-tests-meaning','pdf-tests-fresh','pdf-tests-rest','pdf-tests-objects','pdf-tests-fonts'];
export const reportFor=d=>({version:1,pageCount:d.c.pages.length,
  findings:merge([...guideRules(d.c),...runFileRules(d.file).findings])});
export function tree(d) {
  const c=d.c;
  const val=(v,depth=0)=>{
    assert.ok(depth<20,'attribute depth');
    const r=c.get(v);
    if(Array.isArray(r))return r.map(x=>val(x,depth+1));
    if(r&&typeof r==='object')return Object.fromEntries(Object.keys(r).sort().map(k=>[k,val(r[k],depth+1)]));
    if(typeof r==='string'&&/^[ub]:/.test(r))return pdfString(r);
    return r;
  };
  const visit=n=>n.items?{
    tag:n.role,ownLanguage:n.ownLang||null,
    fields:Object.fromEntries(['/Alt','/ActualText','/E','/T','/ID'].filter(k=>Object.hasOwn(n.dict,k)).map(k=>[k,val(n.dict[k])])),
    attributes:c.attributes(n).map(a=>val(a)),items:n.items.map(visit)
  }:n.events?{page:n.page,mcid:n.mcid,text:n.events.filter(e=>e.kind==='text').map(e=>e.text)}:
    n.missing?{missing:n.missing,page:n.page,mcid:n.mcid}:{page:n.page,annot:val(n.dict?.['/Subtype']),label:val(n.dict?.['/Contents'])};
  return c.nodes.filter(n=>!n.parent).map(visit);
}
const prepare=(tmp,serial,d,plan,choices)=>{
  const p=join(tmp,serial+'-plan.json'), v=join(tmp,serial+'-wahl.json'), out=join(tmp,serial+'-neu.pdf');
  writeFileSync(p,json(plan),{mode:0o600});
  writeFileSync(v,json({version:1,planId:plan.planId,decisions:choices}),{mode:0o600});
  return {file:d.file,plan:p,decisions:v,out};
};
const fixtureRows=(dir,name)=>{
  const key=JSON.parse(readFileSync(join(dir,'key.json')));
  return (key.files??key).map(f=>({...f,file:join(dir,f.file),source:name}));
};
const isApproved=(pair,a)=>a.edit&&(a.condition===pair.condition||a.aliases?.includes(pair.condition));
function choiceFor(a,twin) {
  const choice={id:a.id,choice:'übernehmen'};
  if(!a.ask)return choice;
  assert.ok(twin,'Für menschliche Eingabe fehlt die geprüfte Vergleichsdatei.');
  if(a.condition==='02-003')choice.text='Absatz';
  else if(a.condition==='06-004')choice.text=titleSlot(twin)?.title;
  else if(a.condition==='17-002') {
    const n=twin.c.nodes[Number(a.anchor.split(':')[1])];
    choice.text=pdfString(twin.c.get(n.dict['/Alt']));
  }
  assert.ok(choice.text,'Keine menschliche Eingabe für den Vergleich hinterlegt.');
  return choice;
}
export function suite({corpus,stage='1',forceCorrect=false}={}) {
  return inTemp(here,tmp=>{
    const generated=corpus??tmp;
    const conditions=new Set(['02-003','02-004','16-001','16-002']);
    if(stage!=='1')for(const c of ['06-004','17-002'])conditions.add(c);
    if(['3','final'].includes(stage))conditions.add('01-006');
    const report={version:1,stage,results:[],summary:{repaired:0,refused:0,wrong:0,unchanged:0,forcedIdentical:0}};
    const result=(status,record)=>{report.summary[status]++;report.results.push({status,...record});};
    for (const dir of cores) {
      if(!corpus)execFileSync(process.execPath,[join(repo,dir,'generate.mjs'),join(generated,dir)],{stdio:'ignore'});
      const entries=fixtureRows(join(generated,dir),dir);
      for (const [i,f] of entries.entries()) {
        const k=dir+'-'+i, record={file:dir+'/'+f.id,condition:f.condition};
        const isBroken=f.expected==='fail', correct=f.expected==='pass'||f.expected==='inapplicable';
        if(stage!=='final'&&(!conditions.has(f.condition)||!isBroken))continue;
        if(!isBroken&&!correct)continue;
        if(isBroken&&!conditions.has(f.condition)) {result('refused',{...record,reason:'Bedingung nicht umgesetzt.'});continue;}
        try {
          let d;
          try{d=inspect(f.file);}catch(e){
            // Correct for its one fixture condition does not mean eligible for edits.
            if(correct){result('refused',{...record,reason:e.message});continue;}throw e;
          }
          const plan=buildPlan(d,reportFor(d));
          const twin=entries.find(x=>x.pairId&&x.pairId===f.pairId&&x.expected==='pass'&&!x.control);
          const good=twin&&isBroken?inspect(twin.file):null;
          const choices=correct?[]:plan.items.filter(a=>isApproved(f,a)&&(stage!=='1'||!a.ask)).map(a=>choiceFor(a,good));
          const o=prepare(tmp,k,d,plan,choices), r=runApply(o);
          if(correct) {
            assert.equal(r.created,false);
            assert.equal(existsSync(o.out),false);
            if(forceCorrect){
              assert.equal(runApply({...o,'force-empty':true}).created,true);
              assert.ok(readFileSync(f.file).equals(readFileSync(o.out)),'Die leere Änderung ist keine bytegleiche Kopie.');
              report.summary.forcedIdentical++;
            }
            result('unchanged',{...record,forcedIdentical:forceCorrect});continue;
          }
          if(!r.created){
            assert.equal(existsSync(o.out),false);
            result('refused',{...record,reason:'Keine eindeutige Stelle für diese Reparatur.'});continue;
          }
          assert.ok(twin,'Passender korrekter Zwilling fehlt.');
          const repaired=inspect(o.out);
          assert.deepEqual(tree(repaired),tree(good));
          if(f.condition==='06-004') {
            assert.equal(titleSlot(repaired)?.title,titleSlot(good)?.title);
            const infoTitle=d=>pdfString(d.c.get(d.c.get(d.raw.trailer.value['/Info'])?.['/Title']));
            assert.equal(infoTitle(repaired),infoTitle(good));
          }
          result('repaired',record);
        } catch(e) {result('wrong',{...record,reason:e.message.slice(0,3200)});}
      }
    }
    return report;
  });
}
if(import.meta.main) {
  const flags=Object.fromEntries(process.argv.slice(2).map(s=>s.split('=',2)));
  const result=suite({corpus:flags['--corpus']&&resolve(flags['--corpus']),stage:flags['--stage']??'final',
    forceCorrect:Object.hasOwn(flags,'--force-correct')});
  if(flags['--out'])writeFileSync(resolve(flags['--out']),json(result),{mode:0o600});
  console.log(json(result.summary));
  if(result.summary.wrong)process.exitCode=1;
}
