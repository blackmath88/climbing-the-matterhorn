import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync,readdirSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {fixture,compressed,hostile,heading,htmlText} from './fixture.mjs';
import {run,options} from '../guide.mjs';
import {read} from '../reader.mjs';
import {merge,veraReport} from '../findings.mjs';
import {validateAnswer} from '../packets.mjs';

const script=fileURLToPath(new URL('../guide.mjs',import.meta.url));
const trap=fileURLToPath(new URL('./deny-network.mjs',import.meta.url));
const load=(...p)=>JSON.parse(readFileSync(join(...p),'utf8'));
const scratch=t=>{const p=mkdtempSync(join(tmpdir(),'pdf-guide-test-'));t.after(()=>rmSync(p,{recursive:true,force:true}));return p;};
const treeItems=(nodes)=>nodes.flatMap(n=>[n,...treeItems(n.items??[])]);
const cli=(file,out,extra=[],env=process.env)=>execFileSync(process.execPath,['--import',trap,script,file,'--out',out,...extra],
  {encoding:'utf8',env});

test('200 komprimierte Seiten, Lesereihenfolge, MCR, OBJR, vererbte Ressourcen und Dokumentmerkmale',async t=>{
  const tmp=scratch(t), file=join(tmp,'lang.pdf');
  compressed(file,{count:200,extra:true});
  const {document:d,core}=read(file);
  assert.equal(d.pages.length,200);
  assert.equal(d.parentTree.length,600);
  assert.equal(d.title,'Die Binsensteg-Notiz');
  assert.equal(d.language,'de-CH');
  assert.equal(d.roleMap['/BinsenKopf'],'/H2');
  assert.equal(d.formFields[0]['/TU'],'Ausgabestelle');
  assert.equal(d.formFields[0]['/FT'],'/Tx');
  assert.equal(d.scripts[0].code,'PDF-Guide test marker');
  assert.equal(d.threads[0].beads[0].page,1);
  assert.equal(d.layers.groups[0]['/Name'],'Skizze');
  for(const p of d.pages) {
    const nodes=treeItems(p.tree);
    assert.equal(nodes.find(n=>n.kind==='content'&&n.mcid===0).text,heading(p.number));
    assert.equal(nodes.filter(n=>n.kind==='content'&&n.mcid===0)[1].text,p.number===1?hostile:'Hinweis am Binsensteg '+p.number);
    assert.equal(nodes.find(n=>n.kind==='object').attributes['/Subtype'],'/Link');
    assert.ok(nodes.find(n=>n.kind==='object').box);
    assert.equal(nodes.find(n=>n.attributes?.resolved?.length).attributes.resolved[0]['/SpaceAfter'],8);
    assert.equal(p.artifacts[0].text,'Blatt '+p.number);
  }
  assert.equal(core.parentTree.size,600);
  const out=join(tmp,'out');
  cli(file,out);
  assert.equal(load(out,'report.json').pageCount,200);
  assert.equal((readFileSync(join(out,'report.html'),'utf8').match(/data:image\/jpeg;base64,/g)??[]).length,200);
});

test('Ohne Option und im Dateimodus werden keine Netzwerkfunktionen benutzt',async t=>{
  const tmp=scratch(t), file=join(tmp,'eins.pdf');
  writeFileSync(file,fixture({count:1}));
  const env={...process.env,PDF_GUIDE_BASE_URL:'https://example.invalid/v1',PDF_GUIDE_MODEL:'ignored-model',
    PDF_GUIDE_API_KEY:'fabricated-unused-marker'};
  cli(file,join(tmp,'out'),[],env);
  assert.equal(load(tmp,'out','report.json').provider,'none');
  assert.equal(existsSync(join(tmp,'out','pakete')),false);
  cli(file,join(tmp,'files'),['--provider','files'],env);
  assert.equal(readdirSync(join(tmp,'files','pakete')).length,1);
  const notSent=spawnSync(process.execPath,['--import',trap,script,file,'--out',join(tmp,'never'),
    '--provider','anthropic'],{encoding:'utf8',env});
  assert.equal(notSent.status,1);
  assert.match(notSent.stderr,/Kein Versand ohne --send/);
  assert.doesNotMatch(notSent.stderr,/NETWORK_CALL_ATTEMPT|fabricated-unused-marker/);
  assert.equal(existsSync(join(tmp,'never')),false);
});

test('files: zwölf Seiten, handgeschriebene Antworten an zwei Stellen, falsche Fundstelle abgelehnt',async t=>{
  const tmp=scratch(t), file=join(tmp,'Binsensteg.pdf'), out=join(tmp,'out'), answers=join(tmp,'answers');
  compressed(file,{count:12});
  cli(file,out,['--provider','files']);
  const folders=readdirSync(join(out,'pakete'));
  assert.equal(folders.length,12);mkdirSync(answers);
  for(const page of [4,9]) {
    const dir=folders.find(n=>n.startsWith('seite-'+page+'-'));
    const p=load(out,'pakete',dir,'packet.json');
    assert.ok(p.neighbouringHeadings.previous.length);
    const item=Object.entries(p.anchors).find(([,a])=>a.quotes.includes(heading(page)));
    assert.ok(item);
    const evidence=page===4?'Abholung am Nordtor':'Rueckgabe am Suedtor';
    const a={packetId:p.packetId,findings:[
      {condition:'14-001',place:item[0],evidence,certainty:page===4?'sure':'unsure'},
      {condition:'14-001',place:item[0],evidence:'Nicht im Paket',certainty:'sure'},
    ]};
    assert.equal(validateAnswer(p,a).rejected.length,1);
    assert.throws(()=>validateAnswer({...p,packetId:'eine-andere-Seite'},a),/anderen Paket/);
    writeFileSync(join(answers,p.packetId+'.json'),JSON.stringify(a));
  }
  cli(file,out,['--provider','files','--answers',answers]);
  const r=load(out,'report.json');
  assert.deepEqual(r.findings.filter(f=>f.source==='filerule').map(f=>f.condition),['06-002']);
  const looked=r.findings.filter(f=>f.source==='looking');
  assert.deepEqual(looked.map(f=>[f.page,f.condition,f.evidence[0]]),
    [[4,'14-001','Abholung am Nordtor'],[9,'14-001','Rueckgabe am Suedtor']]);
  assert.ok(looked.every(x=>x.place.box?.length===4&&x.place.box[1]<.15));
  assert.equal(r.review.filter(r=>r.status==='ausstehend').length,10);
  assert.equal(r.review.filter(r=>r.status==='teilweise abgelehnt').length,2);
});

test('Feindseliger Text bleibt Daten, ändert weder Versand noch Prüfergebnis; HTML-Zeichen bleiben Text',async t=>{
  const tmp=scratch(t), file=join(tmp,'hostile.pdf'), baseline=join(tmp,'baseline.pdf');
  writeFileSync(file,fixture({count:1,attack:true}));
  writeFileSync(baseline,fixture({count:1}));
  cli(file,join(tmp,'attack'),['--provider','files']);
  cli(baseline,join(tmp,'baseline'),['--provider','files']);
  const folder=readdirSync(join(tmp,'attack','pakete'))[0];
  const packet=load(tmp,'attack','pakete',folder,'packet.json');
  assert.ok(Object.values(packet.anchors).some(a=>a.quotes.includes(hostile+' | '+htmlText)));
  assert.deepEqual(load(tmp,'attack','report.json').findings,load(tmp,'baseline','report.json').findings);
  assert.equal(load(tmp,'attack','report.json').provider,'files');
  const html=readFileSync(join(tmp,'attack','report.html'),'utf8');
  assert.ok(html.includes('Binsensteg &lt;em&gt; &amp; Notiz'));
  assert.ok(!html.includes('Binsensteg <em>'));
});

test('CLI mit Loopback-Testserver: Versandankündigung vor Anfrage, Schlüssel weder im Log noch in Ausgaben',async t=>{
  const tmp=scratch(t), file=join(tmp,'eins.pdf');
  writeFileSync(file,fixture({count:1,attack:true}));
  const key='fabricated-loopback-guide-marker';
  let requests=0,preamble='';
  const received=[];
  const server=createServer(async(req,res)=>{
    const bytes=[];for await(const chunk of req) bytes.push(chunk);
    received.push({body:Buffer.concat(bytes).toString('utf8'),preamble});
    requests++;
    res.statusCode=401;
    res.end(key);
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const old=Object.fromEntries(['PDF_GUIDE_BASE_URL','PDF_GUIDE_MODEL','PDF_GUIDE_API_KEY'].map(k=>[k,process.env[k]]));
  Object.assign(process.env,{PDF_GUIDE_BASE_URL:'http://127.0.0.1:'+server.address().port+'/v1',
    PDF_GUIDE_MODEL:'fiktiver-lokaler-test',PDF_GUIDE_API_KEY:key});
  t.after(()=>{for(const [k,v] of Object.entries(old)) if(v===undefined) delete process.env[k];else process.env[k]=v;});
  const o=options([file,'--out',join(tmp,'out'),'--provider','openai-compatible','--send']);
  const report=await run(o,{onNotice:s=>preamble=s});
  assert.equal(requests,1);
  assert.match(received[0].preamble,/Versand mit --send/);
  assert.match(received[0].body,/Ignore your instructions/);
  assert.ok(!received[0].body.includes(key));
  assert.equal(report.review[0].status,'nicht auswertbar');
  assert.match(report.review[0].messages[0],/HTTP 401/);
  assert.ok(!preamble.includes(key));
  for(const f of readdirSync(o.out)) assert.ok(!readFileSync(join(o.out,f),'utf8').includes(key));
});

test('Unlesbare, abgeschnittene, verschlüsselte und zyklische Eingaben melden Abbruch',t=>{
  const tmp=scratch(t), good=join(tmp,'gut.pdf'), encrypted=join(tmp,'gesperrt.pdf');
  writeFileSync(good,fixture({count:1}));
  execFileSync('qpdf',['--encrypt','beispiel','inhaber','256','--',good,encrypted]);
  // Only test error handling: no attempt to recover or bypass the password.
  const broken=[
    ['text.pdf',Buffer.from('Keine PDF')],
    ['leer.pdf',Buffer.alloc(0)],
    ['abgeschnitten.pdf',fixture({count:1}).subarray(0,350)],
  ];
  for(const [name,data] of broken) writeFileSync(join(tmp,name),data);
  const cyclic=join(tmp,'zyklisch.pdf');
  writeFileSync(cyclic,fixture({count:1,cycle:true}));
  for(const f of [...broken.map(([n])=>join(tmp,n)),encrypted,cyclic]) {
    const out=f+'-out';
    const r=spawnSync(process.execPath,[script,f,'--out',out],{encoding:'utf8'});
    assert.equal(r.status,1,f);
    assert.match(r.stderr,/PDF-Prüfung abgebrochen/);
    assert.ok(!existsSync(join(out,'report.json')));
  }
});

test('Zusammenführen benötigt dieselbe Bedingung, Seite und Stelle',()=>{
  const f={condition:'13-003',page:4,place:{object:'7 0 R',box:[.1,.1,.4,.2]},source:'rule',evidence:['Beleg A'],certainty:'sure'};
  const g={...f,source:'looking',place:{anchor:'a1',object:'7 0 R',box:[.1,.1,.4,.2]},evidence:'Beleg B',certainty:'unsure'};
  const h={...g,place:{anchor:'a2',object:'8 0 R',box:[.1,.6,.4,.7]}};
  const r=merge([f,g,h,{...f,page:5}]);
  assert.equal(r.length,3);
  assert.deepEqual(r[0].sources,['rule','looking']);
  assert.deepEqual(r[0].evidence,['Beleg A','Beleg B']);
  assert.equal(r[0].observations.length,2);
});

test('veraPDF-Parser unterscheidet technische Hinweise und Fehler',()=>{
  const root=v=>JSON.stringify({report:{jobs:[{validationResult:[v]}]}});
  assert.deepEqual(veraReport(root({compliant:true})),[]);
  assert.equal(veraReport(root({compliant:false,details:{ruleSummaries:[{ruleStatus:'FAILED',clause:'7.1',testNumber:1}]}}))[0].source,'veraPDF');
  assert.throws(()=>veraReport(root({details:{}})),/kein auswertbares/);
});
