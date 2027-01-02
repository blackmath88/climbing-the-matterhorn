import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {runVera} from '../pdf-guide/findings.mjs';
import {runApply} from './apply.mjs';
import {runPlan} from './plan.mjs';
import {tagCandidates} from './easy-tags.mjs';
import {readString} from './language.mjs';
import {inTemp,inspect,json,writeCandidate} from './pdf.mjs';

const corpus=resolve(process.argv[2]??''), long=resolve(process.argv[3]??'');
const only=new Set(process.argv.slice(4));
const key=JSON.parse(readFileSync(join(long,'key.json')));
const doc=id=>join(long,key.find(x=>x.documentId===id&&x.mistakes.length).file);
const tags=id=>join(corpus,'pdf-tests-tags',id+'-fail.pdf');
const meaning=id=>join(corpus,'pdf-tests-meaning',id+'-fail.pdf');
const fixtures=[
  [doc('doc-12'),'01-007'],[doc('doc-09'),'02-001','Überschrift 2'],
  [doc('doc-11'),'02-002','Überschrift 2','SectionHeadingBad'],
  [doc('doc-14'),'09-002'],[doc('doc-09'),'09-004'],
  [tags('09-004-rolemapped-tr-outside-table'),'09-004'],
  [tags('09-005-p-direct-in-l'),'09-005'],[tags('09-005-rolemapped-li-outside-l'),'09-005'],
  [doc('doc-13'),'09-006'],[tags('09-006-toci-outside-toc'),'09-006'],
  [meaning('14-002-starts-with-h2'),'14-002','1'],
  [meaning('14-006-two-h-in-sect'),'14-006'],[meaning('14-007-direct-mix'),'14-007','2'],
  [join(corpus,'twins','15-004-single-column-prose-bad.pdf'),'15-004'],
  [join(corpus,'twins','17-001-watering-formula-bad.pdf'),'17-001','Ein verständlicher Formeltext.'],
  [doc('doc-04'),'19-001','notiz-1'],[doc('doc-10'),'28-002']
];
let failures=0;
const run=(file,condition,answer,rawRole)=>{
  const d=inspect(file);
  const candidates=tagCandidates(d,condition).filter(a=>!rawRole||d.c.get(a.object)?.['/S']==='/'+rawRole);
  const before=runVera(file);
  const supplied=candidates.map((a,i)=>({condition,id:'sicht-'+i,page:a.page,place:{object:a.object,box:a.box}}));
  inTemp(null,tmp=>{
    const report=join(tmp,'report.json'), choices=join(tmp,'wahl.json');
    writeFileSync(report,json({version:1,pageCount:d.c.pages.length,findings:[
      ...before.map((f,i)=>({...f,id:'vera-'+i})),...supplied]}));
    const plan=runPlan({file,report,out:tmp});
    const actions=plan.items.filter(a=>a.condition===condition&&a.edit&&(!rawRole||a.from.some(x=>x.startsWith('sicht-'))));
    assert.equal(actions.length,1,JSON.stringify(plan.items.map(a=>[a.condition,a.edit?.mode,a.change])));
    const item=actions[0], out=join(tmp,'ausgabe.pdf');
    assert.ok(item.page&&item.before&&item.after);
    writeFileSync(choices,json({version:1,planId:plan.planId,decisions:[{id:item.id,choice:'übernehmen',...(item.ask?{text:answer}:{})}]}));
    assert.ok(runApply({file,plan:join(tmp,'plan.json'),decisions:choices,out}).created);
    const rules=runVera(out).map(f=>f.condition);
    assert.ok(rules.every(c=>before.some(f=>f.condition===c)),'Neue veraPDF-Meldung: '+rules.filter(c=>!before.some(f=>f.condition===c)));
    const result=inspect(out);
    if(condition==='19-001')assert.ok(result.c.nodes.some(n=>n.role==='/Note'&&/^notiz-\d+$/.test(readString(result,n.dict['/ID']))));
    else if(condition==='02-002')assert.ok(!result.c.nodes.some(n=>n.rawRole==='/'+rawRole));
    else if(condition!=='14-002')assert.equal(tagCandidates(result,condition).length,0);
  });
};
for(const args of fixtures.filter(x=>!only.size||only.has(x[1]))){
  try {run(...args);console.log(args[1]+' '+args[0].split('/').at(-1)+' OK');}
  catch(e){failures++;console.error(args[1]+' '+args[0].split('/').at(-1)+' '+e.message);}
}

// Make a separate sample with its property list stored as a named resource.
// The repair must change that dictionary, not the stream used to make it.
if(!only.size||only.has('18-002'))inTemp(null,tmp=>{
  const file=meaning('18-002-pagination-no-subtype'), d=inspect(file), p=d.c.pages[0];
  const mark=p.marks.find(m=>m.artifact&&m.props?.['/Type']==='/Pagination'&&!m.props['/Subtype']);
  if(!mark){console.error('18-002 Testmarkierung fehlt.');failures++;return;}
  const raw=structuredClone(d.raw), r=(d.rawJSON.qpdf[0].maxobjectid+1)+' 0 R', v=raw['obj:'+p.ref].value;
  const stream=raw['obj:'+mark.stream].stream;
  const operators=Buffer.from(stream.data,'base64').toString('latin1');
  const pattern=/\/Artifact\s*<<\s*\/Type\s*\/Pagination\s*>>\s*BDC/u;
  if(!pattern.test(operators)){console.error('18-002 Testmarkierung hat ein anderes Format.');failures++;return;}
  stream.data=Buffer.from(operators.replace(pattern,'/Artifact /EasyHeader BDC'),'latin1').toString('base64');
  raw['obj:'+r]={value:{'/Type':'/Pagination'}};
  v['/Resources']={...d.c.get(v['/Resources']),'/Properties':{'/EasyHeader':r}};
  try {
    run(writeCandidate(d,raw,tmp),'18-002');
    console.log('18-002 Eigenschaftsliste OK');
  }catch(e){failures++;console.error('18-002 '+e.message);}
});
assert.equal(failures,0);
