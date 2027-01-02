#!/usr/bin/env node
import {execFileSync, spawn} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {basename, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual as equal} from 'node:util';
import {rules as guideRules, merge} from '../pdf-guide/findings.mjs';
import {runFileRules} from '../pdf-guide/filerules.mjs';
import {auditVera, noVeraIncrease} from './easy-audit.mjs';
import {buildPlan} from './plan.mjs';
import {runApply} from './apply.mjs';
import {documentData, graph, hash, inspect, inTemp, json, ref, tool, writeCandidate} from './pdf.mjs';
import {unchangedContent} from './grid-compare.mjs';
import {parseStream} from './page-stream.mjs';
import {titleSlot} from './title.mjs';
import {kinds, plant, sample} from './wide-plant.mjs';

const load=p=>JSON.parse(readFileSync(p,'utf8'));
const info=e=>String(e?.message??e).slice(0,600);
const digest=p=>hash(readFileSync(p));
const write=(p,x)=>writeFileSync(p,json(x),{mode:0o600});
const report=(d,findings)=>({version:1,pageCount:d.c.pages.length,findings});

function plantPixels(good,tmp){
  const pages=good.c.pages.length, refPath=join(tmp,'referenz');
  const render=(file,base,first,last)=>tool('pdftoppm',['-r','144','-f',String(first),'-l',String(last),resolve(file),base],
    'Eine Seite konnte nicht vollständig als Bild gelesen werden.');
  const pageFile=(base,i)=>base+'-'+String(i).padStart(String(pages).length,'0')+'.ppm';
  let ready=false;
  return (file,dir)=>{
    const base=join(dir,'pflanzung');
    for(let first=1;first<=pages;first+=8){
      const last=Math.min(pages,first+7);
      if(!ready)render(good.file,refPath,first,last);
      render(file,base,first,last);
      for(let i=first;i<=last;i++){
        const path=pageFile(base,i);
        const same=readFileSync(path).equals(readFileSync(pageFile(refPath,i)));
        rmSync(path);
        if(!same)throw Error('Nachweis fehlgeschlagen: Seite '+i+' sieht anders aus.');
      }
    }
    ready=true;
  };
}

function controls(d, audit, tmp){
  const findings=merge([...guideRules(d.c),...runFileRules(d.file,undefined,d.c).findings,...audit.findings]);
  const plan=buildPlan(d,report(d,findings)), p=join(tmp,'kontrolle.json'), v=join(tmp,'keine-freigabe.json');
  const out=join(tmp,'kontrolle.pdf');
  write(p,plan);write(v,{version:1,planId:plan.planId,decisions:[]});
  const r=runApply({file:d.file,plan:p,decisions:v,out});
  const count=plan.items.filter(a=>a.edit).length;
  return {Vorschläge:count,Ausgabe:r.created||existsSync(out),Unverändert:digest(d.file)===d.pdfHash,
    Meldungen:plan.items.length};
}

// qpdf renumbers objects. Follow corresponding references from the actual
// roots, never infer an object from a filename or from a fixed number.
function referenceMap(old,next){
  const seen=new Map(), queue=[[old.trailer.value['/Root'],next.trailer.value['/Root']],
    [old.trailer.value['/Info'],next.trailer.value['/Info']]];
  while(queue.length){
    const [a,b]=queue.pop();
    if(ref(a)&&ref(b)){
      if(seen.has(a))continue;
      seen.set(a,b);
      const x=old['obj:'+a],y=next['obj:'+b];
      queue.push([x?.value??x?.stream?.dict,y?.value??y?.stream?.dict]);
    }else if(a&&b&&typeof a==='object'&&typeof b==='object'){
      for(const k of Object.keys(a))if(Object.hasOwn(b,k))queue.push([a[k],b[k]]);
    }
  }
  return seen;
}

const markOps=new Set(['BDC','BMC','EMC']);
function nonStructure(d){
  const raw={...d.raw}, root=d.c.catalog['/StructTreeRoot'], cat=d.raw.trailer.value['/Root'];
  const catalog={...d.c.catalog};delete catalog['/StructTreeRoot'];
  raw['obj:'+cat]={value:catalog};
  for(const p of d.c.pages){
    const page={...d.c.get(p.ref)};delete page['/StructParents'];
    raw['obj:'+p.ref]={value:page};
    for(const a of p.annotations){
      const value={...d.c.get(a)};delete value['/StructParent'];
      raw['obj:'+a]={value};
    }
  }
  for(const r of new Set(d.rawJSON.pages.flatMap(p=>p.contents))){
    const stream=raw['obj:'+r]?.stream;
    if(!stream?.data||stream.dict['/Filter'])continue;
    const {ops}=parseStream(Buffer.from(stream.data,'base64'),{opaque:true});
    raw['obj:'+r]={stream:{...stream,data:ops.filter(o=>!markOps.has(o.op)).map(o=>o.bytes)}};
  }
  // An XML apostrophe and &apos; represent the same title. Keep all bytes
  // outside the independently parsed title slot under exact comparison.
  const title=titleSlot(d);
  if(title){
    const stream=raw['obj:'+title.id].stream;
    raw['obj:'+title.id]={stream:{...stream,data:[
      title.source.slice(0,title.start),title.title,title.source.slice(title.end)]}};
  }
  const tree={...d.c.get(root)};
  delete tree['/K'];delete tree['/ParentTree'];delete tree['/IDTree'];delete tree['/ParentTreeNextKey'];
  return [documentData(raw),graph(d.raw,tree)];
}
const links=d=>d.c.nodes.flatMap(n=>n.objects.map(o=>[n.role,o.page,d.c.pages[o.page-1]?.annotations.indexOf(o.object)]));
function compare(good, after){
  if(equal(documentData(good.raw),documentData(after.raw)))return null;
  const diff=unchangedContent(good,after);
  if(diff)return diff;
  if(!equal(links(good),links(after)))return 'Ein Verweis zeigt auf ein anderes Seitenobjekt.';
  const a=nonStructure(good),b=nonStructure(after);
  if(!equal(a,b))return 'Dokumentangaben, Kennzeichnungen oder Seitenbefehle stimmen nicht mit dem Original überein ('+deltaPath(a,b).join('/')+').';
  return null;
}
function deltaPath(a,b){
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return [];
  for(const key of new Set([...Object.keys(a),...Object.keys(b)]))
    if(!equal(a[key],b[key]))return [key,...deltaPath(a[key],b[key])];
  return [];
}
const roles={'/P':'Absatz','/Span':'Textteil','/BlockQuote':'Zitat','/Sect':'Abschnitt','/Caption':'Legende',
  '/Div':'Abschnitt','/Figure':'Abbildung','/TH':'Tabellenkopf','/TD':'Datenzelle'};
const scopes={'/Row':'Zeile','/Column':'Spalte','/Both':'Zeile und Spalte'};
function decision(item,answer){
  const v={id:item.id,choice:'übernehmen'};
  if(item.order){
    if(item.order.length>3&&answer?.refs)throw Error('Die Auswahl enthält mehr als drei Teile.');
    const ranks=item.edit.refs?.map(r=>answer?.refs?.indexOf(r)??-1);
    if(ranks?.length!==item.order.length||ranks.some(i=>i<0)||new Set(ranks).size!==ranks.length)
      throw Error('Das Original liefert keine eindeutige Reihenfolge für diese Auswahl.');
    v.order=ranks.map((rank,i)=>[rank,i]).sort(([a],[b])=>a-b).map(([,i])=>i);
  }
  if(item.ask){
    const type=answer?.heading??answer?.role;
    const options=item.options??[];
    const role=roles[type]??(/^\/H[1-6]$/.test(type??'')?'Überschrift '+type[2]:null);
    const slot=item.edit.slots?.find(s=>s.parent===answer?.parent&&s.index===answer?.index&&
      (s.role??'/P')===(answer?.roleName??'/P'));
    const value=slot?.label??answer?.text??(type?options.find(k=>k===type||k.toLowerCase()===role?.toLowerCase()||
      k.replace(/^\//,'')===type.slice(1))??(answer.heading?type[2]:role):scopes[answer?.scope]);
    if(!value)throw Error('Das Original liefert keine sichere Eingabe für diesen Vorschlag.');
    v.text=value;
  }
  return v;
}
function attempt(d,f,x,tmp){
  const row={Art:x.kind,Bedingung:x.condition,Seite:x.page,Variante:x.variant,Stelle:f.place.object??f.place.box};
  function verdict(Status,Grund){return {...row,Status,Grund};}
  const plan=buildPlan(d,report(d,[f]));
  const local=plan.items.filter(a=>a.from.includes(f.id));
  const proposals=local.filter(a=>a.edit);
  if(proposals.length!==1)return verdict('verweigert',proposals.length?'Mehr als ein Vorschlag.':
    local.map(a=>a.change).join(' ')||'Kein Vorschlag für die gezeigte Stelle.');
  const p=join(tmp,'plan.json'), v=join(tmp,'wahl.json'), out=join(tmp,'repariert.pdf');
  try{
    const wish=decision(proposals[0],x.choice);
    write(p,plan);write(v,{version:1,planId:plan.planId,decisions:[wish]});
    const r=runApply({file:d.file,plan:p,decisions:v,out});
    if(!r.created||!existsSync(out))return verdict('verweigert','Nach der Freigabe wurde keine Datei geschrieben.');
  }catch(e){return verdict(existsSync(out)||digest(d.file)!==d.pdfHash?'falsch':'verweigert',info(e));}
  return {out,verdict};
}
function caseVerdict(good,d,audits,{out,verdict}){
  try{
    if(digest(d.file)!==d.pdfHash||digest(good.file)!==good.pdfHash)
      return verdict('falsch','Eine Eingabedatei wurde verändert.');
    const after=inspect(out), audit=audits.get(out);
    noVeraIncrease(audits.get(d.file),audit);
    noVeraIncrease(audits.get(good.file),audit);
    const reason=compare(good,after);
    return reason?verdict('falsch',reason):verdict('repariert','Originalvergleich und veraPDF bestanden.');
  }catch(e){return verdict('falsch',info(e));}
}

function inputs(paths){
  const jobs=[];
  for(const [set,{dir,key}] of paths.entries()){
    const actual=load(join(dir,'key.json')), wanted=key?load(key):actual;
    const regenerated=new Map(actual.filter(x=>!x.mistakes.length).map(x=>[x.file,x]));
    for(const x of wanted.filter(x=>!x.mistakes.length)){
      const got=regenerated.get(x.file),file=resolve(dir,x.file);
      const inside=file.startsWith(resolve(dir)+'/');
      if(!inside||!got||x.pages!==got.pages||x.documentId!==got.documentId||got.sha256&&digest(file)!==got.sha256)
        throw Error('Die erzeugte Kontrolldatei passt nicht zum Schlüssel: '+x.file);
      jobs.push({file,set:set+1,id:x.documentId,pages:x.pages,hashDiff:Boolean(x.sha256&&x.sha256!==got.sha256)});
    }
  }
  return jobs;
}
function runDoc(job,only,cap){
  return inTemp(null,tmp=>{
    const good=inspect(job.file), audits=auditVera([good.file]);
    const control=controls(good,audits.get(good.file),tmp);
    const {chosen,available}=sample(good,cap);
    const rows=[], rejected=[], samePlantPixels=plantPixels(good,tmp);
    const queue=chosen.filter(x=>!only.length||only.includes(x.kind));
    for(let i=0;i<queue.length;i+=8){
      const chunk=queue.slice(i,i+8), prepared=[];
      for(const [j,x] of chunk.entries()){
        const dir=join(tmp,'Fall-'+(i+j));
        mkdirSync(dir,{mode:0o700});
        let d,f;
        try{
          const raw=plant(good,x);
          d=inspect(writeCandidate(good,raw,dir));
          const map=referenceMap(raw,d.raw), object=x.object?map.get(x.object):null;
          if(x.object&&!object)throw Error('Das bezeichnete Objekt fehlt nach der Pflanzung.');
          f={id:'breite-prüfung',condition:x.condition,page:x.page,place:{object,box:x.box,anchor:x.anchor},
            label:'Geprüfte Stelle',evidence:['Einzelne Abweichung im Prüfbereich.']};
          samePlantPixels(d.file,dir);
          const choice=x.choice?.parent?{...x.choice,parent:map.get(x.choice.parent)}:
            x.choice?.refs?{...x.choice,refs:x.choice.refs.map(r=>map.get(r))}:x.choice;
          prepared.push({d,f,x:{...x,choice},dir});
        }catch(e){rejected.push({Art:x.kind,Seite:x.page,Variante:x.variant,Grund:info(e)});}
      }
      if(!prepared.length)continue;
      for(const [path,result] of auditVera(prepared.map(({d})=>d.file)))audits.set(path,result);
      const attempts=prepared.map(({d,f,x,dir})=>[d,attempt(d,f,x,dir)]);
      const written=attempts.flatMap(([,a])=>a.out??[]);
      if(written.length)for(const [path,result] of auditVera(written))audits.set(path,result);
      for(const [d,a] of attempts)rows.push(a.out?caseVerdict(good,d,audits,a):a);
    }
    return {Satz:job.set,Dokument:job.id,AbweichenderHash:job.hashDiff,Kontrolle:control,
      Fundstellen:available,Pflanzfehler:rejected,Fälle:rows};
  });
}
const counts=rows=>[rows.length,...['repariert','verweigert','falsch'].map(s=>rows.filter(r=>r.Status===s).length)];
export function table(results){
  const rows=results.flatMap(d=>d.Fälle), rejected=results.flatMap(d=>d.Pflanzfehler);
  const control=results.filter(d=>d.Kontrolle.Vorschläge||d.Kontrolle.Ausgabe||!d.Kontrolle.Unverändert);
  const reasons=(list,key)=>[...new Set(list.map(x=>x[key]))].map(s=>[list.filter(x=>x[key]===s).length,s])
    .sort((a,b)=>b[0]-a[0]).map(([n,s])=>n+' × '+s.replace(/\|/gu,'/')).join(' <br> ');
  const lines=[
    '| Art | Bedingung | Gepflanzt | Repariert | Verweigert mit Grund | Falsch |',
    '|---|---|---:|---:|---|---:|',
    ...Object.entries(kinds).map(([k,c])=>{
      const subset=rows.filter(r=>r.Art===k), [n,r,v,w]=counts(subset);
      return '| '+[k,c,n,r,v+(v?' ('+reasons(subset.filter(r=>r.Status==='verweigert'),'Grund')+')':''),w].join(' | ')+' |';
    }),
    ...(rows.length?[('| **Summe** | | '+counts(rows).join(' | ')+' |')]:[]),
    '', 'Kontrolldokumente: '+results.length+'; Kontrollen mit Vorschlag, Ausgabe oder Änderung: '+control.length+'.',
    'Nicht als Pflanzung gezählt (Ausführung oder Bildnachweis gescheitert): '+rejected.length+'.',
    ...(rejected.length?['',...Object.keys(kinds).flatMap(k=>{
      const e=rejected.filter(x=>x.Art===k);
      return e.length?['- '+k+': '+reasons(e,'Grund')]:[];
    })]:[]),
  ];
  return lines.join('\n')+'\n';
}

function opts(args){
  const result={paths:[],only:[],documents:[],jobs:2,cap:3};
  for(let i=0;i<args.length;i+=2){
    const [key,v]=args.slice(i,i+2);
    if(!v||v.startsWith('--'))throw Error('Zu '+key+' fehlt ein Wert.');
    if(key==='--long')result.paths.push({dir:resolve(v)});
    else if(key==='--key'&&result.paths.length&&!result.paths.at(-1).key)result.paths.at(-1).key=resolve(v);
    else if(key==='--out')result.out=resolve(v);
    else if(key==='--jobs')result.jobs=Number(v);
    else if(key==='--cap')result.cap=Number(v);
    else if(key==='--only')result.only=v.split(',');
    else if(key==='--documents')result.documents=v.split(',');
    else if(key==='--limit')result.limit=Number(v);
    else throw Error('Unbekannte Option: '+key);
  }
  if(!result.paths.length||!result.out||!Number.isInteger(result.jobs)||result.jobs<1||result.jobs>6||
     !Number.isInteger(result.cap)||result.cap<1||result.cap>3||
     result.only.some(k=>!Object.hasOwn(kinds,k))||result.limit!==undefined&&(!Number.isInteger(result.limit)||result.limit<1))
    throw Error('Erwartet: --long ORDNER [--key SCHLÜSSEL] (je Satz), --out ORDNER, optional --jobs 1–6, --cap 1–3, --only ART, --documents KENNUNG, --limit ANZAHL.');
  return result;
}
const parallelDoc=(file,job,only,cap)=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[file,'--worker',JSON.stringify(job),JSON.stringify(only),String(cap)],
    {stdio:['ignore','pipe','inherit']});
  let stdout='';
  child.stdout.setEncoding('utf8').on('data',s=>{stdout+=s;});
  child.on('error',reject);
  child.on('close',code=>{
    if(code!==0)return reject(Error('Dokumentprüfung abgebrochen: '+basename(job.file)));
    try{resolve(JSON.parse(stdout));}catch(e){reject(e);}
  });
});
function save(out,results){
  const data=join(out,'Ergebnisse.json'), markdown=join(out,'Tabelle.md');
  write(data+'.tmp',results);renameSync(data+'.tmp',data);
  writeFileSync(markdown+'.tmp',table(results),{mode:0o600});renameSync(markdown+'.tmp',markdown);
}
async function main(args,file){
  if(args[0]==='--worker'){console.log(JSON.stringify(runDoc(JSON.parse(args[1]),JSON.parse(args[2]),Number(args[3]??3))));return;}
  const o=opts(args), work=inputs(o.paths).filter(d=>!o.documents.length||o.documents.includes(d.id)).slice(0,o.limit),results=[];
  if(!work.length)throw Error('Keine Kontrolldokumente für diese Auswahl.');
  const version=execFileSync('verapdf',['--version'],{encoding:'utf8',timeout:30_000});
  const [,major,minor]=version.match(/veraPDF (\d+)\.(\d+)/u)??[];
  if(!(Number(major)>1||Number(major)===1&&Number(minor)>=28))throw Error('veraPDF 1.28 oder neuer ist erforderlich.');
  mkdirSync(o.out,{recursive:true,mode:0o700});
  await Promise.all(Array.from({length:o.jobs},async()=>{
    while(work.length){
      const doc=await parallelDoc(file,work.shift(),o.only,o.cap);
      results.push(doc);results.sort((a,b)=>a.Satz-b.Satz||a.Dokument.localeCompare(b.Dokument));
      save(o.out,results);
      console.error('Satz '+doc.Satz+', '+doc.Dokument+': '+counts(doc.Fälle).join(' / '));
    }
  }));
  console.log(table(results));
  if(results.some(d=>d.Fälle.some(r=>r.Status==='falsch')||d.Kontrolle.Vorschläge||d.Kontrolle.Ausgabe||!d.Kontrolle.Unverändert))
    process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  try{await main(process.argv.slice(2),resolve(process.argv[1]));}
  catch(e){console.error('Breitenprüfung abgebrochen: '+info(e));process.exitCode=1;}
