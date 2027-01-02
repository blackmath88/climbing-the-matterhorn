import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withCorpus} from './more-corpus.mjs';
import {moreQuestions} from '../questions.mjs';
import {read} from '../reader.mjs';
import {makePackets,validateAnswer} from '../packets.mjs';
import {outline} from '../outline.mjs';
import {fixture} from './fixture.mjs';

const required={
  '03-002':[/Medium Screen/,/2 Frames, Endlosschleife/,/Dauer je Frame: 1[02]0 ms/,/erste Pixel: #[a-f\d]{6}, #[a-f\d]{6}/],
  '03-003':[/JavaScript .*Auslöser "(Dokument öffnen|Fokus erhalten)"/,/app\.setInterval/],
  '05-001':[/Medium Screen.*Rahmen .* pt.*"audio\/wav".*2044 Byte/,/Kein benannter Transkript-Hinweis/],
  '05-002':[/Medium Sound.*Rahmen .* pt.*1600 Byte/,/Kein benannter Transkript-Hinweis/],
  '05-003':[/JavaScript .*Auslöser "(Dokument öffnen|Eingabe prüfen)".*app\.beep/],
  '08-001':[/Unsichtbarer Text .*Tag .*über einem Bild/,/Abtuhr arn l8\. Mal|Delai: \.\. Juln/],
  '08-002':[/Unsichtbarer Text .* (ohne Tag|Dekoration) · über einem Bild/,/Dienstag 09:00|Parkverbot ab Montag/],
  '12-001':[/Span \[a\d+\]\n\s+"(?:\| \| \| \| \||-----)"/],
  '13-002':[/Link .*Link-Alternativtext .*Grafik \d+× Zeichnung.*Grafik-Alternativtext/],
  '13-007':[/Figure .*Alt/,/ohne Text .*\+ 1× Bild/],
  '14-004':[/Rollenzuordnung: .*\/(?:HII|Heading_II)/,/(?:H|P) \(in der Datei: (?:HII|Heading_II)\)/],
  '14-005':[/H6 \[a\d+\]/,/(?:H6 \[a\d+\]\n\s+"1\.1\.1\.1\.1\.1 |P \[a\d+\]\n\s+"A\.1\.1\.1\.1\.1 )/],
  '15-005':[/Tabellenköpfe/,/Sommer.+Scope.*Column|h-unknown.+0 TH im Dokument/,/ColSpan|RowSpan/],
  '22-001':[/#1 Seite 1.*(?:#2 Seite 1.*Termin buchen|#2 Seite 2.*#3 Seite 1)/],
  '28-003':[/Anmerkung (?:Square|Highlight).*Tag Annot.*(?:Rahmen|Surlignage)/],
  '28-013':[/Link IsMap=true.*URI.*Interaktive Karte/],
  '29-001':[/JavaScript .*Auslöser "Tastenanschlag"/,/Date\.now\(\)|app\.setTimeOut/],
};
export const packetsFor=file=>{
  const {document}=read(file);
  return makePackets(document,document.pages.map(()=>''),readFileSync(file));
};
export function auditEvidence(corpora) {
  const tested=Object.fromEntries(Object.keys(required).map(id=>[id,0]));
  for(const {dir,files} of corpora) for(const f of files) {
    if(f.expected!=='fail'||!Object.hasOwn(moreQuestions,f.condition)) continue;
    const packets=packetsFor(join(dir,f.file));
    const p=f.page??Number(/Page\[(\d+)\]/.exec(f.where?.path??'')?.[1]??1);
    const packet=packets[p-1], out=outline(packet);
    assert.ok(Object.hasOwn(packet.questions,f.condition),f.file+' Seite '+p);
    const data=out.split('\n\nFragen:')[0];
    for(const re of required[f.condition]) assert.match(data,re,f.file+' '+re+'\n'+data);
    if(['03-002','05-001','05-002'].includes(f.condition)&&p>1) {
      assert.ok(packets.slice(0,p-1).every(q=>q.skippedQuestions[f.condition]),f.file+' Seite ohne Medium');
    }
    const block=Object.values(packet.evidence).find(xs=>Array.isArray(xs)&&xs.some(x=>x.anchor));
    if(block) {
      const {anchor}=block.find(x=>x.anchor);
      assert.equal(validateAnswer(packet,{packetId:packet.packetId,findings:[
        {condition:f.condition,place:anchor,evidence:packet.anchors[anchor].quotes[0],certainty:'unsure'},
      ]}).findings.length,1);
    }
    tested[f.condition]++;
  }
  for(const id of Object.keys(required)) assert.equal(tested[id],id==='13-002'?4:2,id);
  return tested;
}

test('Alle kaputten öffentlichen Fragen-Fälle: Fundseite und Kontext im Paket',()=>withCorpus(corpora=>{
  auditEvidence(corpora);
  const paths=Object.fromEntries(corpora.map(c=>[c.set,c.dir]));
  const on=(set,file,page=1)=>packetsFor(join(paths[set],file))[page-1];
  const calm=on('pdf-tests-tags','03-002-strobe-gif-screen-pass.pdf');
  assert.ok(calm.questions['03-002']);
  assert.match(outline(calm),/Dauer je Frame: 1000 ms, 1000 ms/);
  const tone=on('pdf-tests-tags','05-001-screen-audio-no-transcript-pass.pdf');
  assert.ok(tone.questions['05-001']);
  assert.match(outline(tone),/Transkript-Hinweise .*\n- Seite 1: "Transkript der Durchsage:/);
  const stretch=on('pdf-tests-rest','12-001-stacked-bracket-actualtext-good.pdf');
  assert.match(outline(stretch),/ActualText|Ersatztext/);
  const mapAlternative=on('pdf-tests-objects','28-013-c.pdf');
  assert.ok(mapAlternative.questions['28-013']);
  assert.match(outline(mapAlternative),/Link IsMap=true/);
}));

test('Film, benannter Textbezug und genaue Zeichenlücken ohne vorschnelle Matterhorn-Zuordnung',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'guide-media-'));
  try {
    const file=join(tmp,'film.pdf');
    writeFileSync(file,fixture({count:1,evidenceExtras:true}));
    const [p]=packetsFor(file), out=outline(p);
    assert.match(out,/Medium Movie.*Rahmen 140×44 pt.*12 Byte.*640,360/);
    assert.match(out,/Benannte Transkript-Hinweise.*\n- Seite 1: "Transkript:/);
    assert.match(out,/K\[nicht lesbar\]r\[nicht lesbar\]/);
    assert.match(out,/Textlücken: 2 nicht lesbare Zeichen/);
    assert.doesNotMatch(out,/31-02[789]/);
  } finally {rmSync(tmp,{recursive:true,force:true});}
});
