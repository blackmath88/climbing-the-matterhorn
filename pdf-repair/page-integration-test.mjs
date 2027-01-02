import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {runApply} from './apply.mjs';
import {runPlan} from './plan.mjs';
import {inTemp, inspect, json} from './pdf.mjs';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {picture} from './page-repairs.mjs';
import {proveVera} from './page-vera.mjs';

const words=e=>e.map(a=>[a.kind,a.text]).map(([a,b])=>b??a).join(' ');
export function reading(d){
  const tree=n=>[n.role,pdfString(d.c.get(n.dict['/Alt'])),pdfString(d.c.get(n.dict['/ActualText'])),
    n.ownLang,d.c.attributes(n).map(a=>Object.fromEntries(Object.entries(a).sort())),
    n.items.map(x=>x.items?tree(x):x.events?['Inhalt',x.page,words(x.events),x.actual,x.lang]:['Eintrag',x.missing??x.dict?.['/Subtype']])];
  return d.c.nodes.filter(n=>!n.parent).map(tree);
}
export function applyFindings(d,findings,decide,opts={}){
  return inTemp(null,t=>{
    const report=join(t,'bericht.json'), decisions=join(t,'entscheidungen.json'), out=join(t,'neu.pdf');
    writeFileSync(report,json({version:1,pageCount:d.c.pages.length,findings}));
    const plan=runPlan({file:d.file,report,out:t}), html=readFileSync(join(t,'plan.html'),'utf8');
    assert.doesNotMatch(html,/<input[^>]*\schecked(?:[\s=>])/);
    if(plan.items.some(a=>a.edit&&a.page))assert.match(html,/data:image\/jpeg;base64,/);
    if(plan.items.some(a=>a.edit&&a.box))assert.match(html,/class="marker"/);
    const run=ds=>{
      writeFileSync(decisions,json({version:1,planId:plan.planId,decisions:ds}));
      return runApply({file:d.file,plan:join(t,'plan.json'),decisions,out},opts);
    };
    assert.equal(run([]).created,false);
    assert.ok(!existsSync(out)&&!existsSync(out+'.nachweis.md'));
    if(opts.requireAll&&plan.items.some(x=>!x.edit))
      return {status:'verweigert',reason:[...new Set(plan.items.filter(x=>!x.edit).map(x=>x.change))].join(' ')};
    const picked=plan.items.flatMap((item,i)=>{
      if(!item.edit)return [];
      const text=decide(item,i);
      return [{id:item.id,choice:'übernehmen',...(item.ask&&typeof text==='string'?{text}:{})}];
    });
    if(!picked.length)return {status:'verweigert',reason:plan.items.map(x=>x.change).join(' ')};
    try {assert.equal(run(picked).created,true);}
    catch(e){
      assert.ok(!existsSync(out)&&!existsSync(out+'.nachweis.md'));
      return {status:'verweigert',reason:e.message};
    }
    if(opts.audit&&!plan.items.some(x=>x.pageProof||x.edit?.op.startsWith('page-')))proveVera(d.file,out);
    return {status:'geschrieben',after:inspect(out),plan};
  });
}
if(process.argv[1]&&process.argv[1].endsWith('page-integration-test.mjs')&&process.argv[2]){
  const root=resolve(process.argv[2]), rows=[];
  const key=JSON.parse(readFileSync(join(root,'twins','key.json'))).files;
  for(const [suffix,answer] of [['printed-folio','Seitenzahl'],['running-title','Seitenzahl'],['divider-ornament','Schmuck im Seitenbild']]){
    const prefix=join(root,'twins','01-001-'+suffix);
    const d=inspect(prefix+'-bad.pdf'), good=inspect(prefix+'-good.pdf');
    const ref=key.find(k=>k.file==='01-001-'+suffix+'-bad.pdf').evidence.markedContent[0].object+' 0 R';
    const node=d.c.nodes.find(x=>x.ref===ref);
    assert.ok(node);
    const r=applyFindings(d,[{id:suffix,condition:'01-001',page:node.page,place:{object:node.ref}}],()=>answer);
    if(r.after)assert.deepEqual(reading(r.after),reading(good));
    rows.push({suffix,status:r.status,reason:r.reason});
  }
  for(const suffix of ['last-admission','sharp-glass','cashless-counter']){
    const prefix=join(root,'twins','01-002-'+suffix);
    const d=inspect(prefix+'-bad.pdf'), good=inspect(prefix+'-good.pdf');
    const ev=key.find(k=>k.file==='01-002-'+suffix+'-bad.pdf').evidence.markedContent[0];
    const mark=d.c.pages[0].marks.find(m=>m.ordinal===ev.markedIndex+1&&m.stream===ev.contentObject+' 0 R') ??
      d.c.pages[0].marks.find(m=>m.ordinal===ev.markedIndex&&m.stream===ev.contentObject+' 0 R');
    const goodMark=good.c.marks.find(m=>m.node?.role==='/P'&&m.events.some(e=>
      !d.c.marks.some(x=>x.node&&x.events.some(y=>y.text===e.text))&&e.text));
    const target=d.c.marks.find(m=>m.artifact&&words(m.events)===words(goodMark.events))??mark;
    assert.ok(target.artifact);
    const prior=goodMark.node.parent.children[goodMark.node.parent.children.indexOf(goodMark.node)-1];
    const r=applyFindings(d,[{id:suffix,condition:'01-002',page:target.page,place:{object:target.object}}],item=>
      item.options.find(s=>s.includes('zwischen «'+words(prior.marks.flatMap(m=>m.events))))??item.options.at(-2));
    if(r.after)assert.deepEqual(reading(r.after),reading(good));
    rows.push({suffix,status:r.status,reason:r.reason});
  }
  const missingDir=join(root,'pdf-tests-tags');
  {
    const d=inspect(join(missingDir,'01-005-unmarked-text-fail.pdf')),
      good=inspect(join(missingDir,'01-005-unmarked-text-pass.pdf'));
    const p=d.c.pages[0], e=p.unmarked.find(e=>e.kind==='text');
    const r=applyFindings(d,[{id:'ohne-markierung',condition:'01-005',page:p.n,place:{box:picture(p,e.box)}}],
      item=>item.options.at(-1));
    if(r.after)assert.deepEqual(reading(r.after),reading(good));
    rows.push({suffix:'unmarked-text',status:r.status,reason:r.reason});
  }
  for(const [condition,suffix] of [['01-003','nested-bdc'],['01-004','direct-mcid']]){
    const prefix=join(missingDir,condition+'-'+suffix);
    const d=inspect(prefix+'-fail.pdf'),good=inspect(prefix+'-pass.pdf');
    const r=applyFindings(d,[{id:suffix,condition,page:1,place:{object:d.rawJSON.pages[0].contents[0]}}],()=>null);
    if(r.after)assert.deepEqual(reading(r.after),reading(good));
    rows.push({suffix,status:r.status,reason:r.reason});
  }
  const longDir=join(root,'pdf-tests-long');
  {
    const key=JSON.parse(readFileSync(join(longDir,'key.json')));
    const f=key.find(x=>x.documentId==='doc-07'&&x.mistakes.length), m=f.mistakes.find(x=>x.condition==='16-003');
    const d=inspect(join(longDir,f.file)),good=inspect(join(longDir,key.find(x=>x.documentId===f.documentId&&!x.mistakes.length).file));
    const r=applyFindings(d,[{id:'liste',condition:m.condition,page:m.page,place:{box:picture(d.c.pages[m.page-1],m.box)}}],()=>null);
    if(r.after){
      const local=x=>x.c.nodes.filter(n=>n.role==='/L'&&n.page===m.page).map(n=>
        n.children.map(li=>li.children.map(k=>[k.role,k.marks.map(m=>words(m.events)).join(' ')])));
      assert.deepEqual(local(r.after),local(good));
    }
    rows.push({suffix:'doc-07: Liste',status:r.status,reason:r.reason});
  }
  const meaning=join(root,'pdf-tests-meaning');
  for(const name of ['15-005-multilevel-colspan-ambiguous','15-005-rowspan-broken-header-id']){
    const key=JSON.parse(readFileSync(join(meaning,'key.json'))).files.find(x=>x.file===name+'-fail.pdf');
    const d=inspect(join(meaning,key.file)),good=inspect(join(meaning,name+'-pass.pdf'));
    const r=applyFindings(d,[{id:name,condition:'15-005',page:1,place:{object:key.where.object+' 0 R'}}],item=>
      item.options?.find(s=>s.includes('North'))??null);
    if(r.after){
      const links=d=>d.c.nodes.filter(n=>['/TH','/TD'].includes(n.role)).map(n=>{
        const attrs=d.c.attributes(n).find(a=>a['/O']==='/Table')??{};
        const ids=d.c.get(attrs['/Headers'])??[];
        const sem=ids.map(id=>d.c.nodes.find(x=>pdfString(d.c.get(x.dict['/ID']))===pdfString(d.c.get(id))));
        assert.ok(sem.every(Boolean));
        return [n.role,words(n.marks.flatMap(m=>m.events)),attrs['/Scope'],attrs['/RowSpan'],attrs['/ColSpan'],
          sem.map(h=>words(h.marks.flatMap(m=>m.events)))];
      });
      assert.deepEqual(links(r.after),links(good));
    }
    rows.push({suffix:name,status:r.status,reason:r.reason});
  }
  for(const [condition,suffix] of [['01-003','form-xobject'],['01-004','xobject-in-artifact']]){
    const key=JSON.parse(readFileSync(join(missingDir,'key.json'))).files.find(x=>x.file===condition+'-'+suffix+'-fail.pdf');
    const prefix=join(missingDir,condition+'-'+suffix);
    const d=inspect(prefix+'-fail.pdf'),good=inspect(prefix+'-pass.pdf');
    const r=applyFindings(d,[{id:suffix,condition,page:2,place:{object:key.where.object+' 0 R'}}],()=>null);
    if(r.after)assert.deepEqual(reading(r.after),reading(good));
    rows.push({suffix,status:r.status,reason:r.reason});
  }
  {
    const name='18-002-xobject-footer-no-subtype', key=JSON.parse(readFileSync(join(meaning,'key.json'))).files.find(x=>x.file===name+'-fail.pdf');
    const d=inspect(join(meaning,key.file)),good=inspect(join(meaning,name+'-pass.pdf'));
    const r=applyFindings(d,[{id:name,condition:'18-002',page:1,place:{object:key.where.object+' 0 R'}}],()=>'Fusszeile');
    if(r.after){
      assert.deepEqual(reading(r.after),reading(good));
      assert.equal(r.after.c.marks.filter(m=>m.props?.['/Subtype']==='/Footer').length,1);
    }
    rows.push({suffix:name,status:r.status,reason:r.reason});
  }
  {
    const dir=join(root,'pdf-tests-rest'), key=JSON.parse(readFileSync(join(dir,'key.json'))).files;
    for(const f of key.filter(x=>x.expected==='fail'&&x.condition==='12-001')){
      const d=inspect(join(dir,f.file)),good=inspect(join(dir,key.find(x=>x.pairId===f.pairId&&x.expected==='pass').file));
      const real=good.c.nodes.find(x=>x.dict['/ActualText']);
      const r=applyFindings(d,[{id:f.file,condition:'12-001',page:1,place:{object:f.where.object+' 0 R'}}],
        ()=>pdfString(good.c.get(real.dict['/ActualText'])));
      if(r.after)assert.deepEqual(reading(r.after),reading(good));
      rows.push({suffix:f.file,status:r.status,reason:r.reason});
    }
  }
  console.log(json(rows));
  assert.equal(rows.filter(x=>x.status==='geschrieben').length,17);
}
