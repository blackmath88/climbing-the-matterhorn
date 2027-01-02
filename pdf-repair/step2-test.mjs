#!/usr/bin/env node
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {runApply} from './apply.mjs';
import {headingLevel, nodeText, scopes} from './finding-repairs.mjs';
import {buildPlan, runPlan, withChecked} from './plan.mjs';
import {hash, inTemp, inspect, json} from './pdf.mjs';
import {tree} from './test.mjs';
import {languageMetadata, readString} from './language.mjs';

const dirs=['twins','pdf-tests-tags','pdf-tests-meaning','pdf-tests-fresh','pdf-tests-rest','pdf-tests-objects','pdf-tests-fonts'];
const headingConditions=new Set(['14-001','14-003']);
const report=(d,findings=[])=>({version:1,pageCount:d.c.pages.length,findings});
const finding=(condition,n,id)=>({id,condition,page:n.page,place:{object:n.ref},evidence:[nodeText(n)]});
const key=n=>JSON.stringify([n.page,n.marks.map(m=>[m.mcid,nodeText(n)])]);
const tableConditions=new Set(['15-001','15-002','15-003']);
const noteConditions=new Set(['13-003','19-001','19-002','19-003','19-004']);
const languages=new Set(['11-001','11-002','11-003','11-004','11-005','11-006','11-007']);
const descriptions=new Set(['13-004','28-004','28-005','28-011']);
const decorations=new Set(['18-001','01-001']);
const enabled=new Set(['09-001',...headingConditions,'16-003',...tableConditions,...noteConditions,...languages,...descriptions,...decorations]);
function findingsFor(f,d,twin){
  if(headingConditions.has(f.condition)){
    const good=new Map(twin.c.nodes.filter(n=>n.marks.length&&headingLevel(n.role)).map(n=>[key(n),n]));
    return d.c.nodes.flatMap((n,i)=>{
      const peer=good.get(key(n));
      if(!peer||peer.role===n.role||(f.condition==='14-001'?n.role!=='/P':!headingLevel(n.role)))return [];
      return [{f:finding(f.condition,n,'test-'+i),text:String(headingLevel(peer.role))}];
    });
  }
  if(f.condition==='16-003') {
    const hints=[];
    for(const n of twin.c.nodes.filter(n=>n.role==='/L')){
      const first=n.children[0];
      if(!first)continue;
      const target=d.c.nodes.find(x=>x.role==='/P'&&x.page===first.page&&nodeText(x)===nodeText(first));
      if(target)hints.push({f:finding(f.condition,target,'liste-'+hints.length)});
    }
    return hints;
  }
  if(tableConditions.has(f.condition)){
    const scope=(pdf,n)=>pdf.c.get(pdf.c.attributes(n).find(a=>pdf.c.get(a['/O'])==='/Table')?.['/Scope']);
    const good=new Map(twin.c.nodes.filter(n=>n.role==='/TH').map(n=>[key(n),n]));
    return d.c.nodes.flatMap((n,i)=>{
      if(n.role!==(f.condition==='15-003'?'/TH':'/TD'))return [];
      const peer=good.get(key(n));
      if(!peer||scope(d,n)===scope(twin,peer))return [];
      const text=f.condition==='15-003'?Object.keys(scopes).find(k=>scopes[k]===scope(twin,peer)):undefined;
      return [{f:finding(f.condition,n,'zelle-'+i),text}];
    });
  }
  if(noteConditions.has(f.condition)) {
    const wanted={'13-003':'/Caption','19-001':'/Note','19-002':'/Reference','19-003':'/Note','19-004':'/Note'}[f.condition];
    const key=n=>JSON.stringify([n.page,nodeText(n),n.parent?.role]);
    const good=new Map(twin.c.nodes.filter(n=>n.role===wanted).map(n=>[key(n),n]));
    const getId=(p,n)=>pdfString(p.c.get(n.dict['/ID']));
    const idIssue=['19-003','19-004'].includes(f.condition);
    return d.c.nodes.flatMap((n,i)=>{
      const peer=good.get(key(n));
      if(!peer||(idIssue?n.role!==wanted||getId(d,n)===getId(twin,peer):n.role===wanted))return [];
      return [{f:finding(f.condition,n,'notiz-'+i),text:idIssue?getId(twin,peer):undefined}];
    });
  }
  if(languages.has(f.condition)) {
    const language=(p,v)=>readString(p,v?.['/Lang']);
    const dl=language(twin,twin.c.catalog);
    if(dl&&dl!==language(d,d.c.catalog))return [{f:{id:'sprache-dokument',condition:f.condition,page:null,
      place:{object:d.raw.trailer.value['/Root']},evidence:['Im Zwilling hinterlegte Standardsprache.']},text:dl}];
    return d.c.nodes.flatMap((n,i)=>{
      const peer=twin.c.nodes.find(x=>x.ref===n.ref&&x.role===n.role&&x.page===n.page&&nodeText(x)===nodeText(n));
      const text=peer&&language(twin,peer.dict);
      return text&&text!==language(d,n.dict)?[{f:finding(f.condition,n,'sprache-'+i),text}]:[];
    });
  }
  if(descriptions.has(f.condition)){
    if(f.condition==='13-004')return d.c.nodes.flatMap((n,i)=>{
      if(n.role!=='/Figure'||readString(d,n.dict['/Alt']).trim())return [];
      const peer=twin.c.nodes.find(x=>x.ref===n.ref&&x.role===n.role&&x.page===n.page);
      const text=peer&&readString(twin,peer.dict['/Alt']);
      return text?[{f:finding(f.condition,n,'abbildung-'+i),text}]:[];
    });
    const subtypes={'28-004':['/Text','/Square'],'28-005':['/Widget'],'28-011':['/Link']};
    return d.c.objects.filter(o=>subtypes[f.condition].includes(o.dict['/Subtype'])).map((o,i)=>{
      const peer=twin.c.objects.find(x=>x.object===o.object&&x.page===o.page);
      const text=peer&&(readString(twin,peer.node.dict['/Alt'])||
        readString(twin,peer.dict[f.condition==='28-005'?'/TU':'/Contents']));
      return {f:{id:'objekt-'+i,condition:f.condition,page:o.page,place:{object:o.object}},text};
    });
  }
  if(decorations.has(f.condition)){
    const ref=f.evidence?.elements?.find(x=>x.node===f.decision?.node)?.object;
    if(ref){
      const target=d.c.nodes.find(x=>x.ref===ref+' 0 R');
      if(target)return [{f:finding(f.condition,target,'schmuck')}];
    }
    const mark=f.evidence?.markedContent?.[0];
    const targets=mark?d.c.marks.filter(m=>m.stream===mark.contentObject+' 0 R'&&m.ordinal===mark.markedIndex+1):
      d.c.marks.filter(m=>!m.artifact&&m.node&&twin.c.marks.some(a=>a.artifact&&a.page===m.page&&a.ordinal===m.ordinal&&
        JSON.stringify(a.events.map(e=>e.text))===JSON.stringify(m.events.map(e=>e.text))));
    return targets.map((m,i)=>({f:{id:'schmuck-'+i,condition:f.condition,page:m.page,place:{object:m.object}}}));
  }
  if(f.condition==='09-001'){
    const sig=n=>JSON.stringify([n.role,n.page,nodeText(n)]);
    const same=(ns,ms)=>ns.length===ms.length&&ns.every((s,i)=>s===ms[i]);
    return d.c.nodes.flatMap((n,i)=>{
      if(n.children.length<2)return [];
      const current=n.children.map(sig);
      if(current.length!==new Set(current).size)return [];
      const peer=twin.c.nodes.find(x=>x.role===n.role&&x.children.length===n.children.length&&
        same(x.children.map(sig).sort(),[...current].sort()));
      if(!peer)return [];
      const wanted=peer.children.map(sig);
      const first=current.findIndex((s,j)=>s!==wanted[j]);
      if(first<0)return [];
      return [{f:finding(f.condition,n.children[first],'folge-'+i),
        sequence:wanted.map(s=>n.children[current.indexOf(s)].ref)}];
    });
  }
  return [];
}

export function step2({corpus,repo,example,orderExample,correct=true}){
  return inTemp(null,tmp=>{
    const rows=[], checks=[];
    let serial=0;
    const fixture=(d,r)=>{
      const stub=String(++serial), file=d.file;
      const plan=buildPlan(d,r);
      const o={file,plan:join(tmp,stub+'-plan.json'),decisions:join(tmp,stub+'-wahl.json'),out:join(tmp,stub+'-neu.pdf')};
      writeFileSync(o.plan,json(plan));
      const choose=decisions=>{writeFileSync(o.decisions,json({version:1,planId:plan.planId,decisions}));return runApply(o);};
      return {plan,o,choose};
    };
    let headingDoc, tableDoc, artifactsDoc, orderDoc;
    for(const dir of dirs){
      const base=join(corpus,dir), k=JSON.parse(readFileSync(join(base,'key.json'))), entries=k.files??k;
      for(const f of entries){
        const key={file:dir+'/'+f.file,condition:f.condition};
        const broken=f.expected==='fail', wanted=enabled.has(f.condition);
        if(broken&&!wanted){rows.push({...key,status:'nicht im Prüfumfang'});continue;}
        if(!broken&&!correct)continue;
        const source=join(base,f.file);
        try {
          let d;
          try{d=inspect(source);}catch(e){
            if(!broken){
              const out=join(tmp,'abgelehnt-'+(++serial));
              const r=join(tmp,'leer.json');
              writeFileSync(r,json({version:1,pageCount:1,findings:[]}));
              assert.throws(()=>runPlan({file:source,report:r,out}),error=>error.message===e.message);
              assert.equal(existsSync(out),false);
            }
            rows.push({...key,status:broken?'verweigert':'Eingabe abgelehnt',reason:e.message});continue;
          }
          if(!broken){
            if(!tableDoc&&d.c.nodes.some(n=>n.role==='/TD'&&n.page))tableDoc=d;
            if(!artifactsDoc&&d.c.pages.some(p=>p.marks.some(m=>m.artifact)))artifactsDoc=d;
            const x=fixture(d,report(d));
            assert.deepEqual(x.plan.items,[]);
            assert.equal(x.choose([]).created,false);
            assert.ok(!existsSync(x.o.out)&&!existsSync(x.o.out+'.nachweis.md'));
            rows.push({...key,status:'unverändert'});continue;
          }
          const entry=entries.find(x=>x.pairId&&x.pairId===f.pairId&&x.expected==='pass'&&!x.control);
          if(!entry){rows.push({...key,status:'verweigert',reason:'Kein eindeutiger korrekter Zwilling.'});continue;}
          const twin=inspect(join(base,entry.file));
          const hints=findingsFor(f,d,twin);
          if(!hints.length){rows.push({...key,status:'verweigert',reason:'Keine eindeutige Stelle im Vergleich erkannt.'});continue;}
          const r=report(d,hints.map(h=>h.f)), x=fixture(d,r);
          if(!headingDoc&&headingConditions.has(f.condition))headingDoc={d,r,plan:x.plan};
          if(x.plan.items.some(a=>!a.edit)){
            rows.push({...key,status:'verweigert',reason:[...new Set(x.plan.items.filter(a=>!a.edit).map(a=>a.change))].join(' ')});continue;
          }
          const choices=x.plan.items.map(a=>{
            const hint=hints.find(h=>a.from.includes(h.f.id));
            const choice={id:a.id,choice:'übernehmen'};
            if(a.order)choice.order=hint.sequence.filter(ref=>a.edit.refs.includes(ref)).map(ref=>a.edit.refs.indexOf(ref));
            else if(hint.text!==undefined)choice.text=hint.text;
            return choice;
          });
          if(f.id==='09-001-table-caption-bad')orderDoc={d,r,plan:x.plan};
          let output;
          try{output=x.choose(choices);}catch(e){
            assert.ok(!existsSync(x.o.out)&&!existsSync(x.o.out+'.nachweis.md'));
            if(e instanceof TypeError||e instanceof ReferenceError||e instanceof SyntaxError||e.code)throw e;
            rows.push({...key,status:'verweigert',reason:e.message});continue;
          }
          assert.equal(output.created,true);
          const fixed=inspect(x.o.out);
          assert.deepEqual(tree(fixed),tree(twin));
          if(languages.has(f.condition)){
            assert.equal(readString(fixed,fixed.c.catalog['/Lang']),readString(twin,twin.c.catalog['/Lang']));
            assert.equal(languageMetadata(fixed)?.value,languageMetadata(twin)?.value);
            assert.deepEqual(fixed.c.nodes.map(n=>readString(fixed,n.dict['/Lang'])),
              twin.c.nodes.map(n=>readString(twin,n.dict['/Lang'])));
          }
          if(['19-003','19-004'].includes(f.condition)) {
            const ids=p=>{
              const names=p.c.get(p.c.get(p.c.root['/IDTree'])?.['/Names']);
              return names?.flatMap((v,i)=>i%2===0?[[pdfString(p.c.get(v)),nodeText(p.c.nodes.find(n=>n.ref===names[i+1]))]]:[]);
            };
            assert.deepEqual(ids(fixed),ids(twin));
            const rawNotes=p=>p.c.nodes.filter(n=>n.role==='/Note').map(n=>n.rawRole);
            assert.deepEqual(rawNotes(fixed),rawNotes(twin));
          }
          rows.push({...key,status:'repariert',changes:output.changes});
        }catch(e){rows.push({...key,status:'falsch',reason:e.message.slice(0,2000)});}
      }
    }

    function check(name,run){try{run();checks.push({name,status:'bestanden'});}
      catch(e){checks.push({name,status:'fehlgeschlagen',reason:e.message});}}
    if(headingDoc){
      const {d,r,plan}=headingDoc;
      const h=r.findings[0], object=h.place.object, place=h.place;
      const outside=(source,hint)=>{
        const x=fixture(source,report(source,[hint]));
        assert.equal(x.plan.items.length,1);
        assert.equal(x.plan.items[0].edit,null);
        assert.throws(()=>x.choose([{id:x.plan.items[0].id,choice:'übernehmen',text:'2'}]),/nicht möglich/);
        assert.ok(!existsSync(x.o.out));
      };
      check('Falscher Hinweis: fehlendes Objekt',()=>outside(d,{...h,place:{}}));
      check('Falscher Hinweis: unbekanntes Objekt',()=>outside(d,{...h,place:{object:'987654 0 R'}}));
      check('Falscher Hinweis: falscher Rahmen',()=>outside(d,{...h,place:{...place,box:[0,0,.001,.001]}}));
      check('Falscher Hinweis: keine Seitennummer',()=>outside(d,{...h,page:null}));
      check('Falscher Hinweis: 14-003 auf Absatz',()=>outside(d,{...h,condition:'14-003'}));
      const existing=d.c.nodes.find(n=>headingLevel(n.role)&&n.page);
      check('Falscher Hinweis: 14-001 auf vorhandener Überschrift',()=>outside(d,finding('14-001',existing,'falsch')));
      check('Falscher Hinweis: 14-003 ohne Ebenensprung',()=>outside(d,finding('14-003',existing,'falsch')));
      check('Falscher Hinweis: 14-001 auf Dokumentcontainer',()=>outside(d,{...h,place:{object:d.c.nodes.find(n=>!n.parent).ref}}));
      if(correct){
        check('Falscher Hinweis: 14-001 auf Tabellenzelle',()=>outside(tableDoc,finding('14-001',tableDoc.c.nodes.find(n=>n.role==='/TD'&&n.page),'falsch')));
        check('Falscher Hinweis: 14-001 auf Dekoration',()=>{
          const m=artifactsDoc.c.pages.flatMap(p=>p.marks).find(m=>m.artifact);
          outside(artifactsDoc,{...h,page:m.page,place:{object:m.object}});
        });
      }
      check('PDF-Guide-Entscheid «stimmt nicht» blendet aus; «stimmt» erteilt keine Freigabe',()=>{
        const checked=entscheidung=>({version:1,bericht:hash(JSON.stringify(r)).slice(0,20),
          entscheidungen:[{findingId:h.id,entscheidung}]});
        assert.equal(buildPlan(d,withChecked(r,checked('stimmt nicht'))).items.length,plan.items.length-1);
        const x=fixture(d,withChecked(r,checked('stimmt')));
        assert.equal(x.choose([]).created,false);
        assert.throws(()=>withChecked({...r,extra:true},checked('stimmt nicht')),/gehören nicht/);
      });
      check('Falsche Ebeneneingabe wird verweigert',()=>{
        const x=fixture(d,r), a=x.plan.items.find(a=>a.object===object);
        assert.throws(()=>x.choose([{id:a.id,choice:'übernehmen',text:'7'}]),/nicht vorgesehen/);
        assert.throws(()=>x.choose([{id:a.id,choice:'übernehmen',text:'6'}]),/Ebenensprung/);
      });
      if(example)check('Plan aus PDF gerendert, Auswahl leer',()=>{
        const p=join(tmp,'beispiel.json');writeFileSync(p,json(r));
        runPlan({file:d.file,report:p,out:example});
        const html=readFileSync(join(example,'plan.html'),'utf8');
        assert.match(html,/data:image\/jpeg;base64,\/9j\//);
        assert.match(html,/class="marker"/);
        assert.doesNotMatch(html,/<input[^>]*\schecked(?:[\s=>])/);
      });
    }
    if(orderDoc){
      check('Lesereihenfolge: unveränderte, doppelte und fremde Nummern werden verweigert',()=>{
        const x=fixture(orderDoc.d,orderDoc.r), a=x.plan.items[0];
        for(const order of [[0,1],[0,0],[0,2],[0],['1','0']]){
          assert.throws(()=>x.choose([{id:a.id,choice:'übernehmen',order}]),/neue Reihenfolge/);
          assert.ok(!existsSync(x.o.out));
        }
        assert.equal(x.choose([]).created,false);
      });
      if(orderExample)check('Plan für die Tastaturprobe der Lesereihenfolge',()=>{
        const p=join(tmp,'reihenfolge.json');writeFileSync(p,json(orderDoc.r));
        runPlan({file:orderDoc.d.file,report:p,out:orderExample});
        const html=readFileSync(join(orderExample,'plan.html'),'utf8');
        assert.match(html,/data-dir="-1"/);assert.match(html,/data-dir="1"/);
      });
    }
    const additional=[];
    if(repo&&correct){
      const tracked=execFileSync('git',['-C',repo,'ls-files','-z','--','*.pdf'],{encoding:'utf8'}).split('\0').filter(Boolean);
      for(const path of tracked){
        const file=join(repo,path);
        let d;
        try{d=inspect(file);}catch(e){additional.push({file:path,status:'Eingabe abgelehnt',reason:e.message});continue;}
        try{
          const x=fixture(d,report(d));
          assert.deepEqual(x.plan.items,[]);
          assert.equal(x.choose([]).created,false);
          assert.ok(!existsSync(x.o.out)&&!existsSync(x.o.out+'.nachweis.md'));
          const real=d.fileChecks.findings.filter(a=>enabled.has(a.condition)).map((a,i)=>({
            id:'zusatz-'+i,condition:a.condition,page:a.page,place:{object:a.object}}));
          const noted=fixture(d,report(d,real));
          if(real.length)assert.equal(noted.choose([]).created,false);
          additional.push({file:path,status:'unverändert',supportedFindings:real.map(f=>f.condition),
            ...(real.length?{reason:'Keine Freigabe und kein korrekter Zwilling für diese Einzeldatei.'}:{})});
        }catch(e){additional.push({file:path,status:'falsch',reason:e.message});}
      }
      check('Zusätzliche eingecheckte PDFs: keine Ausgabe ohne Freigabe',()=>{
        assert.ok(additional.length>0&&additional.every(f=>f.status!=='falsch'));
      });
    }
    return {version:1,correctCorpus:correct,summary:Object.fromEntries([...new Set(['repariert','verweigert','falsch',...rows.map(r=>r.status)])].map(s=>[s,rows.filter(r=>r.status===s).length])),
      ...(repo&&correct?{additionalTrackedFiles:additional}:{}),
      checks,files:rows};
  });
}
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.split('=',2)));
if(args['--corpus']){
  const result=step2({corpus:resolve(args['--corpus']),repo:args['--repo']&&resolve(args['--repo']),example:args['--example']&&resolve(args['--example']),
    orderExample:args['--order-example']&&resolve(args['--order-example']),correct:!Object.hasOwn(args,'--broken-only')});
  if(args['--out'])writeFileSync(resolve(args['--out']),json(result));
  console.log(json({summary:result.summary,checks:result.checks,details:result.files.filter(f=>['repariert','verweigert','falsch'].includes(f.status))}));
  if(result.summary.falsch||result.checks.some(c=>c.status!=='bestanden'))process.exitCode=1;
}
