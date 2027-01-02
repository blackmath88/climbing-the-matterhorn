import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {isDeepStrictEqual as equal} from 'node:util';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {nodeText} from './finding-repairs.mjs';
import {applyFindings} from './page-integration-test.mjs';
import {picture, overlap} from './page-repairs.mjs';
import {inTemp, inspect, json} from './pdf.mjs';
import {buildPlan} from './plan.mjs';
import {runApply} from './apply.mjs';
import {nestingComparison,promotionComparison} from './grid-compare.mjs';

const ids=new Set(['01-001','18-001','18-002','01-005','01-002','01-003','01-004','16-003',
  '15-001','15-002','15-003','15-005','13-001','13-004','13-006','13-008','12-001']);
const string=(d,x)=>pdfString(d.c.get(x));
const digest=e=>JSON.stringify([e.page,e.kind,e.text??null,e.box?.map(v=>Math.round(v*100))??null]);
const provenance=(d)=>new Map(d.c.pages.flatMap(p=>p.unmarked.map(e=>[digest(e),{e,p}]))
  .concat(d.c.marks.flatMap(m=>m.events.map(e=>[digest(e),{e,p:d.c.pages[e.page-1],m,n:m.node}]))));
const exact=(d,n)=>[n.role,nodeText(n),n.marks.flatMap(m=>m.events.map(digest))];
const attrs=(d,n)=>d.c.attributes(n).map(a=>{
  const o=Object.fromEntries(Object.entries(a).sort().filter(([k])=>k!=='/BBox'));
  if(o['/Headers'])o['/Headers']=d.c.get(o['/Headers']).map(id=>{
    const h=d.c.nodes.find(x=>string(d,x.dict['/ID'])===string(d,id));
    return h?exact(d,h):['Nicht aufgelöst',string(d,id)];
  });
  return o;
}).filter(a=>a['/O']!=='/Layout'&&Object.keys(a).length>1);
function semantics(d,n){
  const actual=string(d,n.dict['/ActualText']);
  return [n.role,actual?'':string(d,n.dict['/Alt']),actual,n.ownLang,attrs(d,n)];
}
function reading(d){
  const walk=n=>{
    const children=[];
    for(const i of n.items){
      if(i.items)children.push(walk(i));
      else if(i.events){
        if(!Array.isArray(children.at(-1))||children.at(-1)[0]!=='Inhalt')children.push(['Inhalt']);
        children.at(-1).push(...i.events.map(e=>[e.page,e.kind,e.text??null,i.actual,i.lang]));
      }else children.push([i.missing??i.dict?.['/Subtype']]);
    }
    return [...semantics(d,n),children];
  };
  return d.c.nodes.filter(n=>!n.parent).map(walk);
}
const kbox=(d,p,b)=>picture(d.c.pages[p-1],b);
const targetIn=(d,p,b,region)=>!region||overlap(region,kbox(d,p,b));
const scopes={'/Row':'Zeile','/Column':'Spalte','/Both':'Zeile und Spalte'};
const cellA=(d,n)=>d.c.attributes(n).find(a=>a['/O']==='/Table')??{};
const artifactAnswer=(m,c)=>m.props?.['/Subtype']==='/Header'?'Kopfzeile':m.props?.['/Subtype']==='/Footer'?'Fusszeile':
  c==='18-002'?null:m.props?.['/Type']==='/Background'?'Schmuck im Hintergrund':
    m.props?.['/Type']==='/Pagination'?'Seitenzahl':'Schmuck im Seitenbild';
function position(d,good,n,item){
  const valid=(item.edit.slots??[]).filter(s=>!s.role||s.role===n.rawRole);
  const siblings=n.parent?.children;
  const pos=siblings?.indexOf(n);
  if(pos===undefined||pos<0)return null;
  const left=siblings[pos-1],right=siblings[pos+1];
  const matches=(a,b)=>Boolean(a&&b&&equal(exact(d,a),exact(good,b)));
  const scored=valid.map(v=>{
    const parent=d.c.nodes.find(q=>q.ref===v.parent), peers=parent.children;
    return [v.label,Number(left?matches(peers[v.index-1],left):v.index===0)+
      Number(right?matches(peers[v.index],right):v.index===peers.length)];
  }).sort((a,b)=>b[1]-a[1]);
  return scored[0]?.[1]>0&&scored[0][1]!==scored[1]?.[1]?scored[0][0]:null;
}
export function evidence(d,good,f){
  const condition=f.condition, bp=provenance(d), gp=provenance(good), findings=[], answers=[];
  const p=f.page??(typeof f.where==='object'&&Number(f.where.path?.match(/Page\[(\d+)\]/)?.[1]))??null;
  const repeated=condition==='18-001'&&/^running-(headers|footers)-tagged/.test(f.mechanism??'');
  const page=!repeated&&Number.isSafeInteger(p)&&p>0?p:null, region=page&&Array.isArray(f.box)?kbox(d,page,f.box):null;
  const accept=(p,b)=>(!page||page===p)&&targetIn(d,p,b,region);
  const hit=(p,object,box,answer)=>{
    if(!p||findings.some(x=>x.page===p&&x.place.object===object&&object))return;
    findings.push({id:'fund-'+findings.length,condition,page:p,place:{object,box}});
    answers.push(answer);
  };
  const byBad=n=>n.marks.flatMap(m=>m.events).map(e=>gp.get(digest(e))?.n).filter(Boolean);
  const byGood=n=>n.marks.flatMap(m=>m.events).map(e=>bp.get(digest(e))).filter(Boolean);
  const byGoodTree=n=>[...byGood(n),...n.children.flatMap(byGoodTree)];
  const affected=e=>accept(e.page,e.box);
  const badRef=f.where?.object?f.where.object+' 0 R':null;
  if(['01-001','18-001','18-002'].includes(condition)){
    for(const m of good.c.marks.filter(m=>m.artifact&&m.events.length&&accept(m.page,m.box))){
      const peers=[...new Set(m.events.map(e=>bp.get(digest(e))?.m).filter(Boolean))];
      if(!peers.length)continue;
      const answer=artifactAnswer(m,condition);
      if(!answer)continue;
      for(const b of peers){
        if(condition==='18-002'? !b.artifact||b.props?.['/Subtype']===m.props?.['/Subtype']:
          !(b.node&&!b.artifact)&&!(condition==='18-001'&&b.artifact&&!b.node&&b.props?.['/Type']!=='/Pagination'))continue;
        if(condition==='18-001'&&!['Kopfzeile','Fusszeile','Seitenzahl'].includes(answer))continue;
        hit(b.page,b.node?.ref??b.object,kbox(d,b.page,b.box),()=>answer);
      }
    }
  }else if(['01-002','01-005'].includes(condition)){
    if(condition==='01-002')for(const b of d.c.marks.filter(m=>m.artifact&&!m.node&&accept(m.page,m.box))){
      const peers=[...new Set(b.events.map(e=>gp.get(digest(e))?.n).filter(Boolean))];
      if(peers.length===1)hit(b.page,b.object,kbox(d,b.page,b.box),item=>position(d,good,peers[0],item));
    }
    else for(const q of d.c.pages)for(const e of q.unmarked.filter(affected)){
      const peer=gp.get(digest(e));
      if(!peer?.m)continue;
      const formRef=badRef&&d.c.get(badRef)?.['/Subtype']==='/Form'?badRef:null;
      hit(q.n,formRef??'',region??kbox(d,q.n,e.box),item=>peer.m.artifact?'Nur Schmuck im Seitenbild':position(d,good,peer.n,item));
      if(region)break;
    }
  }else if(['01-003','01-004'].includes(condition)){
    const q=page??(badRef?d.rawJSON.pages.findIndex(p=>p.contents.includes(badRef))+1:0);
    if(q)hit(q,badRef??'',region,()=>null);
  }else if(condition==='16-003'){
    const seen=new Set();
    for(const n of good.c.nodes.filter(n=>n.role==='/L'&&n.children.length&&accept(n.page,n.box))){
      const b=n.children[0].children.flatMap(byGood).map(o=>o.n).find(x=>x?.role==='/P');
      if(!b||seen.has(b.ref))continue;
      seen.add(b.ref);hit(b.page,b.ref,kbox(d,b.page,b.box),()=>null);
    }
  }else if(condition.startsWith('15-')){
    for(const b of d.c.nodes.filter(n=>['/TH','/TD'].includes(n.role)&&accept(n.page,n.box)&&(!badRef||n.ref===badRef||!['15-003','15-005'].includes(condition)))){
      const g=[...new Set(byBad(b))];
      if(g.length!==1||!['/TH','/TD'].includes(g[0].role))continue;
      const n=g[0], a=cellA(d,b), z=cellA(good,n);
      if(condition==='15-005'){
        if(equal(attrs(d,b),attrs(good,n)))continue;
        hit(b.page,b.ref,kbox(d,b.page,b.box),item=>{
          const names=(good.c.get(z['/Headers'])??[]).map(id=>
            nodeText(good.c.nodes.find(h=>string(good,h.dict['/ID'])===string(good,id))));
          return item.options?.find(s=>names.some(n=>s.includes('«'+n+'»')))??null;
        });
        break;
      }
      if(n.role!=='/TH'||condition==='15-003'&&(b.role!=='/TH'||a['/Scope']!==undefined)||
         condition!=='15-003'&&(b.role!=='/TD'||z['/Scope']!==(condition==='15-001'?'/Row':'/Column')))continue;
      hit(b.page,b.ref,kbox(d,b.page,b.box),()=>scopes[z['/Scope']]);
    }
  }else if(condition==='13-006'){
    for(const n of good.c.nodes.filter(n=>n.role==='/Figure'&&accept(n.page,n.box))){
      const peers=[...new Set(byGoodTree(n).map(o=>o.n).filter(x=>x?.role==='/Figure'))];
      if(peers.length<2)continue;
      const boxes=peers.map(q=>kbox(d,q.page,q.box));
      if(boxes.some(x=>!x))continue;
      const box=[Math.min(...boxes.map(x=>x[0])),Math.min(...boxes.map(x=>x[1])),
        Math.max(...boxes.map(x=>x[2])),Math.max(...boxes.map(x=>x[3]))];
      hit(n.page,peers[0].ref,box,()=>string(good,n.dict['/Alt']));
    }
  }else{
    const field=['13-008','12-001'].includes(condition)?'/ActualText':'/Alt';
    for(const n of good.c.nodes.filter(n=>string(good,n.dict[field])&&accept(n.page,n.box))){
      const peers=[...new Set(byGood(n).map(o=>o.n).filter(Boolean))];
      if(peers.length!==1)continue;
      const b=peers[0];
      if(condition==='13-001'?(n.role!=='/Figure'||!['/P','/Span','/Div'].includes(b.role)):
         condition==='13-004'?(b.role!=='/Figure'||string(d,b.dict[field])):string(d,b.dict[field]))continue;
      hit(n.page,b.ref,kbox(d,n.page,n.box),()=>string(good,n.dict[field]));
    }
  }
  return {findings,answers,region,page};
}
// Lange Dokumente enthalten weitere, noch offene Fehler, zum Beispiel unlesbare Zeichen. Der Text bleibt
// durch den Seitennachweis gleich, deshalb zählt hier nur der Ort.
const place=e=>JSON.stringify([e.page,e.kind,e.box?.map(v=>Math.round(v*100))??null]);
function local(d,page,region){
  return [...provenance(d).values()].filter(o=>(!page||o.e.page===page)&&targetIn(d,o.e.page,o.e.box,region))
    .map(o=>[place(o.e),o.n?semantics(d,o.n):o.m?.artifact?['Schmuck',o.m.props?.['/Type'],o.m.props?.['/Subtype']]:['Ohne Lesekennzeichnung'],
      o.n?[o.n.parent?.role,o.n.parent?.parent?.role].map(x=>x??null):null])
    .sort(([x],[y])=>x<y?-1:x>y?1:0);
}
export function checkIssue(d,g,condition,ev,after,long){
  if(condition==='01-003'&&ev.findings.every(f=>f.place.box)&&d.c.marks.filter(m=>m.artifact)
    .some(m=>m.events.some(e=>ev.findings.some(f=>e.page===f.page&&targetIn(d,e.page,e.box,f.place.box))))){
    const promoted=promotionComparison(d,g,after,ev);
    if(promoted!==undefined)return promoted;
    const strict=nestingComparison(d,g,after,ev);
    // Some specimens intentionally promote wrongly marked substantive text, not decoration.
    if(!strict||long)return strict;
  }
  if(['13-001','13-006'].includes(condition)){
    const boxes=after.c.nodes.filter(n=>n.role==='/Figure'&&ev.findings.some(f=>f.page===n.page&&
      overlap(f.place.box,kbox(after,n.page,n.box))));
    if(!boxes.length||boxes.some(n=>{
      const b=after.c.get(after.c.attributes(n).find(a=>a['/O']==='/Layout')?.['/BBox']);
      return !Array.isArray(b)||b.length!==4||!n.box||n.box.some((x,i)=>i<2?x<b[i]-1:x>b[i]+1);
    }))return 'Der Abbildungsbereich deckt den gemessenen Inhalt nicht ab.';
  }
  if(!long){
    if(!equal(reading(after),reading(g)))return 'Lesebaum weicht vom korrekten Zwilling ab.';
    if(!['01-001','18-001','18-002','01-005'].includes(condition))return null;
    const arts=x=>[...provenance(x).values()].filter(o=>o.m?.artifact).map(o=>
      [digest(o.e),o.m.props?.['/Type']??null,o.m.props?.['/Subtype']??null]).sort();
    if(!equal(arts(after),arts(g)))return 'Schmucktyp oder Untertyp weicht vom korrekten Zwilling ab.';
    return null;
  }
  const a=local(after,ev.page,ev.region),b=local(g,ev.page,ev.region);
  // An untyped Artifact in the witness proves exclusion from reading, not a
  // specific subtype. An explicit type on the approved repair refines it.
  if(['01-001','18-001','18-002','01-005'].includes(condition)){
    const generic=new Set(b.filter(([,x])=>x[0]==='Schmuck'&&x[1]===undefined&&x[2]===undefined).map(([k])=>k));
    for(const rows of [a,b])for(const x of rows)if(generic.has(x[0])&&x[1][0]==='Schmuck')x[1]=['Schmuck'];
  }
  return equal(a,b)?null:'Lesestruktur im Prüfbereich weicht vom korrekten Zwilling ab.';
}
export function corpus(root,{only,skipControls=false,onRow,suites}={}){
  const rows=[], controls={tested:0,refused:0,wrong:0};
  for(const name of readdirSync(root).sort()){
    if(suites&&!suites.has(name))continue;
    const dir=join(root,name);
    const data=JSON.parse(readFileSync(join(dir,'key.json'))), index=data.files??data;
    const long=name==='pdf-tests-long';
    for(const f of index){
      if(!f.file)continue;
      if(!skipControls&&(long?!f.mistakes.length:['pass','inapplicable'].includes(f.expected)||f.control===true)){
        try {
          const d=inspect(join(dir,f.file));
          const plan=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings:[]});
          const created=inTemp(null,t=>{
            const p=join(t,'plan.json'), v=join(t,'entscheidungen.json');
            writeFileSync(p,json(plan));writeFileSync(v,json({version:1,planId:plan.planId,decisions:[]}));
            return runApply({file:d.file,plan:p,decisions:v,out:join(t,'neu.pdf')}).created;
          });
          if(created||plan.items.length)controls.wrong++;
          controls.tested++;
        }catch(e){if(/qpdf|verschlüsselt|Signatur|PDF/i.test(e.message))controls.refused++;else throw e;}
      }
      const problems=(long?f.mistakes:f.expected==='fail'?[f]:[]).filter(f=>ids.has(f.condition)&&(!only||only.has(f.condition)));
      if(!problems.length)continue;
      const peer=index.find(x=>long?x.documentId===f.documentId&&!x.mistakes.length:x.pairId&&x.pairId===f.pairId&&x.expected==='pass');
      for(const finding of problems){
        const row={condition:finding.condition,corpus:name,file:f.file,page:finding.page??null};
        const emit=(status,reason)=>{const line={...row,status,reason};rows.push(line);onRow?.(line);};
        if(!peer){emit('verweigert','Kein korrekter Zwilling im Schlüssel.');continue;}
        let d,g,ev;
        try{d=inspect(join(dir,f.file));g=inspect(join(dir,peer.file));ev=evidence(d,g,finding);}
        catch(e){emit('verweigert','Prüfbeleg nicht eindeutig: '+e.message);continue;}
        if(!ev.findings.length){emit('verweigert','Kein eindeutiger, zum Hinweis passender Prüfbeleg im Zwilling.');continue;}
        let result;
        try{result=applyFindings(d,ev.findings,(a,i)=>ev.answers[i]?.(a),{requireAll:true,audit:true});}
        catch(e){emit('falsch','Prüflauf fehlgeschlagen: '+e.message);continue;}
        if(!result.after){emit('verweigert',result.reason);continue;}
        const why=checkIssue(d,g,finding.condition,ev,result.after,long);
        emit(why?'falsch':'repariert',why??'Lesestruktur entspricht dem Zwilling im geprüften Umfang.');
      }
    }
  }
  return {controls,rows};
}
if(process.argv[1]?.endsWith('page-corpus.mjs')&&process.argv[2]){
  const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',');
  const suites=process.argv.find(a=>a.startsWith('--suites='))?.slice(9).split(',');
  const result=corpus(resolve(process.argv[2]),{only:only&&new Set(only),skipControls:process.argv.includes('--no-controls'),
    ...(suites?{suites:new Set(suites)}:{}),
    ...(process.argv.includes('--progress')?{onRow:r=>console.error(JSON.stringify(r))}:{})});
  const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
  if(out)writeFileSync(resolve(out),json(result));
  console.log(json(result));
  if(result.rows.some(r=>r.status==='falsch')||result.controls.wrong)process.exitCode=1;
}
