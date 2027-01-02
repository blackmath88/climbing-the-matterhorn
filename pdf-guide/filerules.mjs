// Verbindet die 15 Dateiregeln aus pdf-last-rules mit dem Bericht.
import {readFileSync} from 'node:fs';
import {check} from '../pdf-last-rules/check.mjs';
import {checkMore,moreRules} from './more-rules.mjs';
import {readPDF} from './upstream/reader.mjs';

export const fileRules={
  '02-003':['Verweisen eigene Kennzeichnungen im Kreis aufeinander?','Das Vorleseprogramm findet keine gültige Funktion und kann das Element falsch oder gar nicht ansagen.','Ordnen Sie jede eigene Kennzeichnung am Ende einer Standardfunktion zu.'],
  '02-004':['Wird eine Standardkennzeichnung auf etwas anderes umgebogen?','Eine bekannte Kennzeichnung bedeutet in dieser Datei etwas anderes als üblich.','Entfernen Sie die Zuordnung der Standardkennzeichnung.'],
  '06-002':['Fehlt die Angabe, dass die Datei für PDF/UA gedacht ist?','Programme erkennen nicht, dass die Datei barrierefrei sein will.','Ergänzen Sie die PDF/UA-Angabe erst, wenn die übrigen Punkte geprüft sind.'],
  '09-007':['Ist eine Aussprachehilfe (Ruby) falsch aufgebaut?','Grundtext und Aussprachehilfe können beim Vorlesen durcheinandergeraten.','Bauen Sie die Gruppe aus Grundtext und Aussprachehilfe in der vorgeschriebenen Reihenfolge auf.'],
  '09-008':['Ist eine zweizeilige Anmerkung im Text (Warichu) falsch aufgebaut?','Die Anmerkung kann beim Vorlesen nicht vom übrigen Text getrennt werden.','Bauen Sie die Gruppe mit ihren Klammerzeichen in der vorgeschriebenen Reihenfolge auf.'],
  '17-002':['Fehlt der Formel eine Beschreibung?','Wer zuhört, erfährt den Inhalt der Formel nicht oder nur als Zeichenfolge.','Hinterlegen Sie für die Formel eine verständliche Beschreibung als Alternativtext.'],
  '19-004':['Hat eine Anmerkung eine Kennung, die schon vergeben ist?','Der Sprung zur Anmerkung kann an der falschen Stelle landen.','Geben Sie jeder Anmerkung eine eigene Kennung.'],
  '28-002':['Hängt eine Anmerkung nicht an einem passenden Element?','Das Vorleseprogramm kann die Anmerkung ohne Zusammenhang ansagen.','Ordnen Sie die Anmerkung einem Annot-Element in der Lesestruktur zu.'],
  '28-007':['Enthält die Seite ein Element nur für die Druckvorstufe (TrapNet)?','Technische Druckangaben können als unverständliche Anmerkung erscheinen.','Entfernen Sie die Druckangabe und exportieren Sie die Datei neu.'],
  '28-014':['Fehlt bei einem Medienclip die Angabe der Medienart?','Ein Programm kann nicht erkennen, ob es Ton oder Film abspielen soll.','Ergänzen Sie die Medienart des Clips.'],
  '28-015':['Fehlt einem Medienclip eine Beschreibung?','Wer den Clip nicht sehen oder hören kann, erfährt nicht, worum es geht.','Ergänzen Sie eine Beschreibung des Clips.'],
  '28-018':['Ist eine Druckmarke nicht als Dekoration gekennzeichnet?','Druckmarken können als bedeutungsloser Inhalt vorgelesen werden.','Kennzeichnen Sie das Aussehen der Druckmarke als Dekoration.'],
  '31-003':['Passt die Zeichensammlung der Schrift nicht zu ihrer Zeichentabelle?','Einzelne Zeichen können falsch angezeigt oder vorgelesen werden.','Betten Sie die Schrift mit einer passenden Zeichentabelle neu ein.'],
  '31-016':['Stimmen die Zeichenbreiten der Datei nicht mit der Schrift überein?','Abstände können falsch wirken, und Wörter können beim Vorlesen falsch getrennt werden.','Exportieren Sie die Datei mit neu eingebetteter Schrift.'],
  '31-030':['Verwendet der Text ein Zeichen, das in der Schrift fehlt?','An dieser Stelle erscheint ein leeres Kästchen; der Inhalt geht verloren.','Ersetzen Sie das Zeichen oder verwenden Sie eine Schrift, die es enthält.'],
};
export function runFileRules(file,run=check,core) {
  const {findings,abstained}=run(readFileSync(file));
  let extra={findings:[],abstained:[]};
  if(run===check) {
    try {extra=checkMore(core??readPDF(file));}
    catch {extra.abstained=Object.keys(moreRules).map(condition=>({condition,why:'PDF-Struktur konnte für diese Regel nicht zuverlässig gelesen werden.'}));}
  }
  return {
    findings:[...findings,...extra.findings].map(f=>{
      const [label,meaning,repair]=(fileRules[f.condition]??moreRules[f.condition]);
      return {condition:f.condition,label,meaning,repair,source:'filerule',certainty:'sure',page:f.page,
      place:{object:f.object,box:null},evidence:[(moreRules[f.condition]||f.condition==='31-016'?'Dateibefund: ':'Technischer Befund (englisch): ')+f.why]};
    }),
    open:[...abstained,...extra.abstained].map(a=>({condition:a.condition,why:a.why})),
  };
}
