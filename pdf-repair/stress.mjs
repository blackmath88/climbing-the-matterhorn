#!/usr/bin/env node
import assert from 'node:assert/strict';
import {copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {buildPlan} from './plan.mjs';
import {runApply} from './apply.mjs';
import {inspect, inTemp, json, tool, writeCandidate} from './pdf.mjs';
import {planHTML} from './screen.mjs';
import {detect} from './rules.mjs';

const here=dirname(fileURLToPath(import.meta.url));

// Tiny, invented PDFs. Two or more pages share the very same content and resource dictionaries.
function fixture(path,n,{sig=false,role='/Span',formula=false}={}) {
  const first=9, pg=Array.from({length:n},(_,i)=>first+i), font=6;
  const nn=n+first, rootKids=formula?'['+nn+' 0 R]':'[]';
  const ops=formula?'/Span << /MCID 0 >> BDC\nBT /F1 8 Tf 10 25 Td (X = 1) Tj ET\nEMC\n':
    '0.2 0.4 0.6 rg 8 8 45 45 re f\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 3 0 R /MarkInfo << /Marked true >>'+(sig?' /AcroForm << /Fields [8 0 R] >>':'')+' >>',
    '<< /Type /Pages /Count '+n+' /Kids ['+pg.map(i=>i+' 0 R').join(' ')+'] >>',
    '<< /Type /StructTreeRoot /K '+rootKids+(formula?' /ParentTree 7 0 R':' /RoleMap << /P '+role+' >>')+' >>',
    '<< /Length '+Buffer.byteLength(ops)+' >>\nstream\n'+ops+'endstream',
    '<< /Font << /F1 '+font+' 0 R >> >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    formula?'<< /Nums [0 ['+nn+' 0 R]] >>':'null',
    sig?'<< /FT /Sig /T (Test Unterschrift) /V << /Type /Sig /ByteRange [0 0 0 0] /Contents <> >> >>':'null',
    ...pg.map((_,i)=>'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 72 72] /Resources 5 0 R /Contents 4 0 R'+(formula&&i===0?' /StructParents 0':'')+' >>'),
    ...(formula?['<< /Type /StructElem /S /Formula /P 3 0 R /Pg 9 0 R /K 0 >>']:[])
  ];
  let pdf='%PDF-1.7\n%\xE2\xE3\xCF\xD3\n';
  const offsets=[0];
  for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
  const at=pdf.length;
  pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n';
  writeFileSync(path,Buffer.from(pdf,'latin1'),{mode:0o600});
  return path;
}
const report=d=>({version:1,pageCount:d.c.pages.length,findings:detect(d).map((a,i)=>({
  id:'synthetisch-'+i,condition:a.condition,page:a.page,place:{object:a.object}}))});
export function stress() {
  return inTemp(here,tmp=>{
    const records=[];
    let serial=0;
    const file=name=>join(tmp,name);
    const src=fixture(file('gemeinsam.pdf'),2), original=inspect(src);
    const plan=buildPlan(original,report(original));
    const approved=plan.items.filter(a=>a.edit).map(a=>({id:a.id,choice:'übernehmen'}));
    assert.equal(approved.length,1);
    const input=(origin=src,p=plan,v={version:1,planId:p.planId,decisions:approved})=>{
      const base=String(++serial), args={file:origin,plan:file(base+'-plan.json'),decisions:file(base+'-wahl.json'),out:file(base+'-neu.pdf')};
      writeFileSync(args.plan,json(p));writeFileSync(args.decisions,json(v));
      return args;
    };
    const reject=(args,pattern,options)=>{
      assert.throws(()=>runApply(args,options),pattern);
      assert.ok(!existsSync(args.out));
      assert.ok(!existsSync(args.out+'.nachweis.md'));
      assert.ok(!readdirSync(tmp).some(n=>n.startsWith('.pdf-repair-')),'Vorgemerkte Ausgabedatei wurde nicht entfernt');
    };
    const check=(test,run)=>{
      try {run();records.push({test,status:'bestanden'});}
      catch(e){records.push({test,status:'fehlgeschlagen',reason:e.message});}
    };
    check('PDF nach Planung geändert (gleicher Dateiname)',()=>{
      const replaced=fixture(file('gewechselt.pdf'),2);
      const o=input(replaced);
      fixture(replaced,2,{role:'/Sect'});
      reject(o,/seit der Planung geändert/);
    });
    check('Entscheidungen gehören zu einem anderen Plan derselben PDF',()=>{
      const other=buildPlan(original,{...report(original),findings:[{id:'hinweis-2',condition:'05-001'}]});
      assert.notEqual(other.planId,plan.planId);
      reject(input(src,plan,{version:1,planId:other.planId,decisions:[]}),/nicht zu diesem Plan/);
    });
    check('Doppelte Freigabe und abgeänderter Plan werden verweigert',()=>{
      reject(input(src,plan,{version:1,planId:plan.planId,decisions:[...approved,...approved]}),/doppelt/);
      const changed=structuredClone(plan);
      changed.items[0].edit.remove=['/P','/Sect'];
      reject(input(src,changed),/Plan stimmt nicht/);
    });
    check('Formelfreigabe ohne Text wird verweigert',()=>{
      const f=fixture(file('formel.pdf'),1,{formula:true}), d=inspect(f), p=buildPlan(d,report(d));
      const a=p.items.find(x=>x.condition==='17-002');
      assert.ok(a?.ask);
      reject(input(f,p,{version:1,planId:p.planId,decisions:[{id:a.id,choice:'übernehmen',text:'   '}]}),/fehlt eine gültige Eingabe/);
    });
    check('PDF mit Signaturwörterbuch wird verweigert',()=>{
      const signed=fixture(file('signatur.pdf'),2,{sig:true});
      tool('qpdf',['--check',signed],'Testdatei beschädigt');
      reject(input(signed),/Signatur/);
    });
    check('Verschlüsselte PDF wird verweigert',()=>{
      const encrypted=file('verschluesselt.pdf');
      tool('qpdf',['--encrypt','','','256','--',src,encrypted],'Testdatei konnte nicht verschlüsselt werden');
      reject(input(encrypted),/verschlüsselt/);
    });
    check('Beschädigte Datei wird verweigert',()=>{
      const damaged=file('beschaedigt.pdf');
      writeFileSync(damaged,readFileSync(src).subarray(0,200));
      reject(input(damaged),/beschädigt|Schaden/);
    });
    check('Komprimierte Objekte und zwei Seiten mit gemeinsamem Inhalt',()=>{
      const compressed=file('komprimiert.pdf');
      tool('qpdf',['--object-streams=generate',src,compressed],'Testdatei konnte nicht gepackt werden');
      const xref=tool('qpdf',['--show-xref',compressed],'Testdatei ohne lesbaren Index').toString();
      assert.match(xref,/\bcompressed; stream/);
      const b=inspect(compressed), p=buildPlan(b,report(b));
      assert.equal(b.rawJSON.pages[0].contents[0],b.rawJSON.pages[1].contents[0]);
      const o=input(compressed,p,{version:1,planId:p.planId,decisions:p.items.filter(a=>a.edit).map(a=>({id:a.id,choice:'übernehmen'}))});
      assert.equal(runApply(o).pages,2);
      const a=inspect(o.out);
      assert.equal(a.rawJSON.pages[0].contents[0],a.rawJSON.pages[1].contents[0]);
      assert.equal(a.c.get(a.c.root['/RoleMap'])['/P'],undefined);
    });
    check('200 Seiten: tatsächliche Reparatur und Nachweis auf jeder Seite',()=>{
      const long=fixture(file('lang.pdf'),200), d=inspect(long), p=buildPlan(d,report(d));
      const o=input(long,p,{version:1,planId:p.planId,decisions:p.items.filter(a=>a.edit).map(a=>({id:a.id,choice:'übernehmen'}))});
      assert.equal(runApply(o).pages,200);
      assert.match(readFileSync(o.out+'.nachweis.md','utf8'),/Alle 200 Seiten/);
    });
    check('Absichtlich ausgelassene Reparatur: keine Ausgabe, auch bei identischen Pixeln',()=>{
      reject(input(),/nicht genau die genehmigten Änderungen|besteht weiterhin/,{
        testMutate(candidate,d){copyFileSync(d.file,candidate);}
      });
    });
    check('Absichtlich geänderter Seiteninhalt: keine Ausgabe',()=>{
      reject(input(),/Seiteninhalt|sieht anders aus/,{
        testMutate(candidate,_d,staging) {
          const d=inspect(candidate), modified=structuredClone(d.raw);
          const stream=modified['obj:'+d.rawJSON.pages[0].contents[0]].stream;
          stream.data=Buffer.from('0.9 0.1 0.1 rg 4 4 62 62 re f\n').toString('base64');
          const separate=inTemp(staging,folder=>readFileSync(writeCandidate(d,modified,folder)));
          writeFileSync(candidate,separate);
        }
      });
    });
    check('Vorhandene Datei wird nicht überschrieben; Nachweis-Kollision räumt die neue PDF weg',()=>{
      const o=input(), proof=o.out+'.nachweis.md';
      writeFileSync(o.out,'bleibt');
      assert.throws(()=>runApply(o),{code:'EEXIST'});
      assert.equal(readFileSync(o.out,'utf8'),'bleibt');
      const a=input();writeFileSync(a.out+'.nachweis.md','bleibt ebenfalls');
      assert.throws(()=>runApply(a),{code:'EEXIST'});
      assert.equal(existsSync(a.out),false);
      assert.equal(readFileSync(a.out+'.nachweis.md','utf8'),'bleibt ebenfalls');
      assert.equal(existsSync(proof),false);
    });
    check('PDF/UA-Hinweis und Dekoration: keine Freigabe möglich',()=>{
      const p=buildPlan(original,{...report(original),findings:[{condition:'06-002'},{condition:'18-001'}]});
      for(const a of p.items.filter(a=>['06-002','18-001'].includes(a.condition))){
        assert.equal(a.kind,'outside');
        reject(input(src,p,{version:1,planId:p.planId,decisions:[{id:a.id,choice:'übernehmen'}]}),/nicht möglich/);
      }
    });
    check('Berichtstext bleibt Text, auch bei spitzen Klammern',()=>{
      const p=buildPlan(original,{...report(original),findings:[{condition:'05-001',label:'<Prüftext>'}]});
      const html=planHTML(p,'<Datei>');
      assert.match(html,/&lt;Prüftext&gt;/);
      assert.match(html,/&lt;Datei&gt;/);
      assert.doesNotMatch(html,/<Prüftext>|<Datei>|\schecked(?:[\s=>])/);
    });
    return {version:1,records,summary:{bestanden:records.filter(r=>r.status==='bestanden').length,
      fehlgeschlagen:records.filter(r=>r.status==='fehlgeschlagen').length}};
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const result=stress();
  if(process.argv[2]==='--out'&&process.argv[3])writeFileSync(resolve(process.argv[3]),json(result),{mode:0o600});
  console.log(json(result));
  if(result.summary.fehlgeschlagen)process.exitCode=1;
}
