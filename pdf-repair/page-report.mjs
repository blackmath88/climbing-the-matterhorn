import {readFileSync, writeFileSync} from 'node:fs';

const load=p=>JSON.parse(readFileSync(p,'utf8'));
const clean=s=>String(s??'').replace(/[\r\n]/g,' ').replace(/\|/g,'\\|').replace(/[<>]/g,'').trim();
const [report, controlFile, legacyFile, ...files]=process.argv.slice(2);
if(!report||!controlFile||!legacyFile||!files.length)
  throw Error('Aufruf: node page-report.mjs BERICHT KONTROLLEN ALTSTAND FALLERGEBNISSE ...');
const rows=new Map();
for(const file of files)for(const r of load(file).rows)
  rows.set(JSON.stringify([r.condition,r.corpus,r.file,r.page]),r);
const values=[...rows.values()].sort((a,b)=>a.condition.localeCompare(b.condition)||
  a.corpus.localeCompare(b.corpus)||a.file.localeCompare(b.file)||((a.page??0)-(b.page??0)));
const controls=load(controlFile).controls, legacy=load(legacyFile);
const blank=()=>({repariert:0,verweigert:0,falsch:0});
const groups=new Map(), total=blank();
for(const v of values){
  if(!groups.has(v.condition))groups.set(v.condition,blank());
  groups.get(v.condition)[v.status]++;
  total[v.status]++;
}
const header='## Zwillingsmatrix';
const intro=readFileSync(report,'utf8').split(header)[0].replace('Die vollständige Zwillingsmatrix wird noch geprüft.','').trimEnd();
const statuses={repariert:'Repariert',verweigert:'Verweigert',falsch:'Falsch'};
const lines=[
  intro,'',header,'',
  'Geprüft mit Node 20.20.2, qpdf 12.3.2, Poppler 26.01.0 und veraPDF 1.30.4. Bei kurzen Paaren wurde der geordnete semantische Lesebaum verglichen. Bei langen Mehrfehler-Dokumenten wurde nur der belegte Bereich der jeweiligen Reparatur verglichen. Interne Markierungsnummern sind keine semantischen Namen; die separate Elterntabellen-Prüfung prüft ihre tatsächliche Zuordnung. Bildbereiche wurden zusätzlich auf Abdeckung des erfassten Inhalts geprüft.',
  '',
  '«Verweigert» umfasst auch Fälle, bei denen der Prüfstand aus dem veröffentlichten Schlüssel keinen eindeutigen Hinweis oder keine eindeutige Eingabe für den Zwilling ableiten konnte. In solchen Fällen wurde keine Reparatur als Erfolg gezählt. «Falsch» sind abweichende Ausgaben oder Fehler im Prüflauf.',
  '',
  '| Bedingung | Repariert | Verweigert | Falsch |','|---|---:|---:|---:|',
  ...[...groups].map(([k,v])=>'| '+k+' | '+v.repariert+' | '+v.verweigert+' | '+v.falsch+' |'),
  '| **Gesamt** | **'+total.repariert+'** | **'+total.verweigert+'** | **'+total.falsch+'** |','',
  '## Kontrollen und bisherige Prüfungen','',
  'Bei '+controls.tested+' lesbaren Kontrollfällen ergab ein leerer Bericht keinen Vorschlag und keine Ausgabe: '+controls.wrong+
    ' Abweichungen. Bei '+controls.refused+' weiteren Kontrollfällen wurde schon die Eingabe abgelehnt. Im bisherigen Prüfstand wurden '+
    legacy.summary.repariert+' Reparaturen als gleich mit ihren Zwillingen bewertet, '+legacy.summary.verweigert+
    ' verweigert und '+legacy.summary.falsch+' als falsch bewertet. '+legacy.summary.unverändert+
    ' Dateien blieben ohne Freigabe unverändert. Von den '+legacy.checks.length+' dortigen Zusatzprüfungen bestanden '+
    legacy.checks.filter(c=>c.status==='bestanden').length+'.',
  '',
  'Die Matrix verwendet bekannte, erfundene Paare und bei Bedarf vom korrekten Zwilling abgeleitete Testantworten. Sie misst Reparatur und sichere Verweigerung, nicht automatische Fehlererkennung oder die Ausgabe eines Screenreaders.',
  '',
  '## Einzelfälle','',
  '| Bedingung | Korpus / Datei | Seite | Ergebnis | Grund |','|---|---|---:|---|---|',
  ...values.map(r=>'| '+r.condition+' | '+r.corpus+' / '+r.file+' | '+(r.page??'–')+' | '+statuses[r.status]+' | '+clean(r.reason)+' |'),
  '',
  '## Wiederholen','',
  'Die Generatoren in einer Wegwerfkopie ausführen. Die folgenden Befehle lesen die fertigen Testdateien. Der ganze ZIP-Ordner gehört neben pdf-guide/ und pdf-last-rules/ desselben Repository-Stands.',
  '',
  '```sh','node pdf-repair/page-test.mjs KORPUS',
  'node pdf-repair/page-document-test.mjs KORPUS','node pdf-repair/page-integration-test.mjs KORPUS',
  'node pdf-repair/page-corpus.mjs KORPUS --out=seitenpruefung.json',
  'node pdf-repair/step2-test.mjs --corpus=KORPUS --repo=. --out=vorherige-pruefung.json','```','',
  'Ohne qpdf oder bei Lesefehlern gibt es keine Ausgabe. Direkt in den Strom eingebettete Bilder, unbekannte Markierungseigenschaften, nicht nachgewiesene Schriftgrenzen und mehrdeutig verwendete Objekte werden beim Bearbeiten verweigert. Der PDF-Container kann beim Schreiben neu aufgebaut werden; der Bytevergleich bezieht sich auf die entpackten Seitenbefehle.'
];
writeFileSync(report,lines.join('\n')+'\n');
console.log({total,controls,legacy:legacy.summary});
