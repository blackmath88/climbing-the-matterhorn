import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {withCorpus} from './more-corpus.mjs';
import {compressed,fixture} from './fixture.mjs';
import {read} from '../reader.mjs';
import {makePackets} from '../packets.mjs';
import {outline} from '../outline.mjs';
import {questions} from '../questions.mjs';

const sample=[
  ['pdf-tests-tags','03-002-page2-strobe-gif-fail.pdf',2,'01-animation'],
  ['pdf-tests-tags','29-001-interkey-timeout-fail.pdf',1,'02-skript'],
  ['pdf-tests-tags','05-001-page2-screen-audio-fail.pdf',2,'03-ton'],
  ['pdf-tests-tags','08-002-ocr-wrapped-as-artifact-fail.pdf',1,'04-ocr'],
  ['pdf-tests-meaning','15-005-rowspan-broken-header-id-fail.pdf',1,'05-tabellenkopf'],
  ['pdf-tests-rest','22-001-multipage-thread-jump-bad.pdf',1,'06-artikelkette'],
  ['pdf-tests-objects','28-003-a.pdf',1,'07-anmerkung'],
  ['pdf-tests-fresh','226ee8ac.pdf',2,'08-link'],
  ['pdf-tests-rest','12-001-stacked-bracket-actualtext-bad.pdf',1,'09-zeichen'],
  ['long','film.pdf',1,'10-film-und-textluecken'],
];
const sections=[
  ['Faltkarten',['Falten Sie die Markierung erst nach dem Trocknen.', 'Legen Sie die Karte flach in das beschriftete Fach.', 'Lassen Sie am Rand einen Fingerbreit frei.']],
  ['Nachttische',['Nehmen Sie nur die leere Schale aus dem Regal.', 'Tragen Sie die Zeit auf dem Zettel an der Kante ein.', 'Lassen Sie den Weg zur Seitentür frei.']],
  ['Werkzeugtausch',['Prüfen Sie vor der Ausgabe die Farbe am Griff.', 'Notieren Sie einen fehlenden Griff auf dem gelben Zettel.', 'Legen Sie die Teile einzeln zurück.']],
  ['Hängeregister',['Ordnen Sie das Blatt nach der Nummer oben rechts ein.', 'Verwenden Sie für Nachträge ein separates Blatt.', 'Ein loses Blatt kommt zunächst in die offene Ablage.']],
  ['Ruhefenster',['Kennzeichnen Sie ein belegtes Fenster auf der Tafel.', 'Für eine Verlängerung brauchen Sie einen freien Zeitraum.', 'Tragen Sie nur die Endzeit ein, nicht Ihren Namen.']],
];
const auditCopy={
  title:'Handbuch der Faltstation Riedfarn',
  page(n) {
    const [label,lines]=sections[Math.floor((n-1)/40)];
    return {heading:'Blatt '+n+': '+label,lines:[...lines,'Dieses Blatt gehört zu Fach '+((n-1)%8+1)+'.']};
  },
};
const packets=file=>{
  const {document}=read(file);
  return makePackets(document,document.pages.map(()=>''),readFileSync(file));
};
const measure=ps=>{
  const bytes=ps.map(p=>Buffer.byteLength(outline(p)));
  const mean=ns=>Math.round(ns.reduce((a,b)=>a+b,0)/ns.length*10)/10;
  return {pages:ps.length,meanBytes:mean(bytes),maxBytes:Math.max(...bytes),
    meanQuestions:mean(ps.map(p=>Object.keys(p.questions).length)),maxQuestions:Object.keys(questions).length};
};
const writeSamples=(out,dirs)=>{
  for(const [set,file,page,id] of sample) {
    const p=packets(join(dirs[set],file))[page-1], target=join(out,id);
    mkdirSync(target,{recursive:true});
    const photos=join(target,'bild');
    execFileSync('pdftoppm',['-f',String(page),'-l',String(page),'-singlefile','-scale-to','1100','-jpeg',
      join(dirs[set],file),photos],{stdio:['ignore','pipe','pipe']});
    writeFileSync(join(target,'seite.txt'),outline(p));
  }
};

const runAudit=withCorpus(corpora=>{
  const temp=mkdtempSync(join(tmpdir(),'guide-outline-'));
  try {
    const long=join(temp,'erfundene-notiz.pdf');
    compressed(long,{count:200,auditCopy});
    writeFileSync(join(temp,'film.pdf'),fixture({count:1,evidenceExtras:true}));
    const fresh=corpora.find(c=>c.set==='pdf-tests-fresh');
    const results={fresh:measure(fresh.files.flatMap(f=>packets(join(fresh.dir,f.file)))),long:measure(packets(long))};
    for(const run of Object.values(results)) assert.ok(run.meanBytes<8000,JSON.stringify(run));
    if(process.argv[2]) writeSamples(resolve(process.argv[2]),{...Object.fromEntries(corpora.map(c=>[c.set,c.dir])),long:temp});
    return results;
  } finally {rmSync(temp,{recursive:true,force:true});}
});
console.log(JSON.stringify(runAudit,null,2));
