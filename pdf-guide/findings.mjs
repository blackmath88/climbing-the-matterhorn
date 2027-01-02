import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pageBox} from './reader.mjs';
import {questions} from './questions.mjs';
import {moreRules} from './more-rules.mjs';
import list from './upstream/rules/01-006.mjs';
import caption from './upstream/rules/13-003.mjs';
import nesting from './upstream/rules/09-002.mjs';
import {one} from './upstream/rules/helpers.mjs';
import {localToolEnv} from './providers.mjs';
import roleTermination from './upstream/rules/02-001.mjs';
import reusedMarkedForm from './upstream/rules/30-002.mjs';

const guidance={
  '02-001':['Ein Vorleseprogramm erhält für eine eigene Kennzeichnung keine Standardfunktion.','Prüfen Sie auch die unbenutzten Zuordnungen. Jede eigene Kennzeichnung muss am Ende auf eine Standardfunktion zeigen.'],
  '30-002':['Die Lesestruktur kann die wiederholten Zeichnungen nicht eindeutig unterscheiden.','Kennzeichnen Sie Schmuck ohne MCID oder verwenden Sie je eine eigene Zeichnung mit eigener Markierung.'],
  '01-001':['Wer zuhört, muss sich durch Dekoration arbeiten, bevor die Information kommt.','Kennzeichnen Sie reine Dekoration als Inhalt, der nicht vorgelesen wird.'],
  '01-002':['Wer zuhört, erfährt den als Dekoration ausgeblendeten Inhalt nicht.','Nehmen Sie die wichtige Stelle mit passender Kennzeichnung in die Lesestruktur auf.'],
  '01-006':['Die angesagte Art des Inhalts kann falsche Erwartungen wecken.','Bringen Sie die Kennzeichnung mit der sichtbaren Aufgabe des Elements in Einklang.'],
  '02-002':['Ein Vorleseprogramm kann die Funktion des Elements falsch ansagen.','Ordnen Sie die eigene Kennzeichnung der passenden Standardfunktion zu.'],
  '04-001':['Ohne das Seitenbild fehlt ein Teil der Information.','Geben Sie die visuelle Information zusätzlich in Worten oder in der Lesestruktur an.'],
  '06-004':['Wer sich den Titel vorlesen lässt, erfährt nicht, welches Dokument geöffnet ist.','Hinterlegen Sie in den Dokumenteigenschaften einen eindeutigen Titel.'],
  '09-001':['Wer sich den Inhalt vorlesen lässt, hört zusammengehörige Teile in der falschen Reihenfolge.','Ordnen Sie die Elemente in der Reihenfolge an, in der sie gelesen werden sollen.'],
  '09-002':['Beim Vorlesen kann die Stelle als Teil eines Inhalts erscheinen, zu dem sie nicht gehört.','Verschieben Sie die Stelle auf die passende Ebene der Lesestruktur.'],
  '09-003':['Das Vorleseprogramm kann die sichtbare Funktion der Stelle falsch ansagen.','Kennzeichnen Sie die Stelle entsprechend ihrer sichtbaren Funktion.'],
  '11-007':['Das Vorleseprogramm kann die Wörter mit der falschen Aussprache lesen.','Hinterlegen Sie die passende Sprache am betreffenden Abschnitt.'],
  '13-001':['Wer zuhört, erkennt nicht, dass die Stelle eine Abbildung ist.','Kennzeichnen Sie die Abbildung und beschreiben Sie ihre Aussage.'],
  '13-002':['Ohne das Bild fehlt ein Teil der Information, die der Link vermittelt.','Beschreiben Sie im Alternativtext des Links sowohl das Ziel oder die Aktion als auch den Zweck der Hintergrundgrafik.'],
  '13-003':['Wer zuhört, kann die Legende für einen Absatz halten und ihren Bezug übersehen.','Kennzeichnen Sie den Text als Legende der zugehörigen Abbildung oder Tabelle.'],
  '13-005':['Wer zuhört, kann die Aussage der Abbildung aus der Textfassung nicht nachvollziehen.','Ergänzen Sie eine Beschreibung der Abbildung anstelle einer blossen Textwiedergabe.'],
  '13-006':['Wer zuhört, bekommt getrennte Teile statt der Aussage der ganzen Abbildung.','Fassen Sie die Teile zu einer Abbildung zusammen und beschreiben Sie sie gemeinsam.'],
  '13-008':['Das Vorleseprogramm kann den gezeichneten Text nicht lesen.','Stellen Sie den Wortlaut als echten Text oder passenden Textersatz bereit.'],
  '14-001':['Wer nach Überschriften springt, kann diesen Abschnitt nicht direkt finden.','Kennzeichnen Sie den Text als Überschrift auf der richtigen Ebene.'],
  '15-001':['Wer durch die Tabelle tastet, kann den zugehörigen Zeilenkopf verpassen.','Kennzeichnen Sie die betreffende Zelle als Kopf für die Zeile.'],
  '15-002':['Wer durch die Tabelle tastet, kann den zugehörigen Spaltenkopf verpassen.','Kennzeichnen Sie die betreffende Zelle als Kopf für die Spalte.'],
  '15-004':['Das Vorleseprogramm kündigt eine Tabelle an, obwohl hier gewöhnlicher Text steht.','Ersetzen Sie die Tabellenkennzeichnung durch die tatsächliche Struktur des Textes.'],
  '16-003':['Wer zuhört, erkennt unter Umständen nicht, welche Punkte zur Liste gehören.','Kennzeichnen Sie die Liste und ihre einzelnen Einträge.'],
  '17-001':['Wer zuhört, kann die Formel mit gewöhnlichem Text verwechseln.','Kennzeichnen Sie die Formel und geben Sie eine verständliche Lesefassung an.'],
  '18-001':['Wiederholte Kopf- oder Fusszeilen können beim Vorlesen den Textfluss stören.','Kennzeichnen Sie wiederkehrende Seitenangaben ausserhalb des eigentlichen Lesetextes.'],
  '19-001':['Wer zuhört, kann die Anmerkung nicht als solche erkennen.','Kennzeichnen Sie die Anmerkung und stellen Sie den Bezug zum Text her.'],
  '19-002':['Wer zuhört, kann den Verweis und sein Ziel nicht sicher verbinden.','Kennzeichnen Sie den Verweis und verknüpfen Sie ihn mit dem richtigen Ziel.'],
  '24-001':['Wer zuhört, kann ein gedrucktes Eingabefeld übersehen.','Kennzeichnen und benennen Sie das gedruckte Eingabefeld.'],
  '28-001':['Wer mit der Tastatur von Element zu Element springt, kann den Zusammenhang verlieren.','Bringen Sie Links und Felder in eine nachvollziehbare Tastaturreihenfolge.'],
  '03-002':['Flackernde Medien können Beschwerden oder Anfälle auslösen.','Bearbeiten Sie das Medium so, dass es nicht flackert, oder ersetzen Sie es durch eine ruhige Darstellung.'],
  '03-003':['Flackern durch eine Aktion kann Beschwerden oder Anfälle auslösen.','Entfernen Sie schnelle Helligkeits- und Sichtbarkeitswechsel aus dem Skript.'],
  '05-001':['Wer den Ton des Mediums nicht hören kann, verpasst seinen Inhalt.','Stellen Sie den Toninhalt zum Beispiel als gut auffindbares Transkript bereit.'],
  '05-002':['Wer die Tonanmerkung nicht hören kann, verpasst ihren Inhalt.','Bieten Sie bei der Tonanmerkung ein Transkript oder eine gleichwertige Alternative an.'],
  '05-003':['Wer den Signalton nicht hört, erfährt nichts von der Meldung.','Zeigen Sie dieselbe Meldung zusätzlich als für das Vorleseprogramm erreichbaren Text.'],
  '08-001':['Beim Vorlesen oder Suchen können Wörter, Zahlen oder ganze Teile des Scans falsch wiedergegeben werden.','Vergleichen Sie die Texterkennung mit dem Scan und korrigieren Sie sinnverändernde Fehler.'],
  '08-002':['Das Vorleseprogramm kann die Texterkennung nicht in der vorgesehenen Lesereihenfolge lesen.','Nehmen Sie den erkannten Text mit den passenden Tags in die Lesestruktur auf.'],
  '12-001':['Ein gedehntes Zeichen kann als Folge unverständlicher Einzelzeichen vorgelesen werden.','Geben Sie das gedehnte Zeichen als ein korrektes Zeichen oder mit passendem Textersatz wieder.'],
  '13-007':['In einer Grafik eingeschlossene Inhalte lassen sich schlechter lesen, durchsuchen oder navigieren.','Verwenden Sie, wo möglich, echten Text, eine strukturierte Tabelle oder eine andere besser zugängliche Darstellung.'],
  '14-004':['Das Vorleseprogramm kann die Überschriftenebene nicht sicher erkennen.','Nutzen Sie H mit arabischer Ebenenzahl oder ordnen Sie den eigenen Tag einem solchen Überschriftentag zu.'],
  '14-005':['Beim Navigieren ist die Unterordnung unter tiefen Überschriften nicht erkennbar.','Verwenden Sie H7 oder einen höheren nummerierten Überschriftentag entsprechend der tatsächlichen Ebene.'],
  '15-005':['Beim Vorlesen ist nicht klar, zu welchem Kopf der Zellenwert gehört.','Korrigieren Sie die Kopfzellen, ihre Geltungsbereiche oder ihre eindeutigen ID-Verknüpfungen.'],
  '22-001':['Beim Verfolgen eines Artikels können Abschnitte übersprungen oder vertauscht werden.','Ordnen Sie die Abschnitte der Artikelkette in der tatsächlichen Lesereihenfolge an.'],
  '28-003':['Das Vorleseprogramm kann reine Gestaltung als Inhalt ansagen oder die Funktion einer Hervorhebung verschweigen.','Kennzeichnen Sie die Funktion passend; behandeln Sie reine Dekoration nicht als Inhalt.'],
  '28-013':['Wer keinen Punkt mit der Maus auswählen kann, erreicht die entsprechende Funktion nicht.','Bieten Sie dieselben Ziele oder Aktionen über zugängliche, einzeln bedienbare Steuerelemente an.'],
  '29-001':['Wer eine Eingabe langsamer oder in einem anderen Rhythmus macht, kann die Funktion verlieren.','Machen Sie die Bedienung unabhängig vom zeitlichen Abstand einzelner Tastenanschläge.'],
  ...Object.fromEntries(Object.entries(moreRules).map(([id,[,meaning,repair]])=>[id,[meaning,repair]])),
};

const defs=[
  ['01-006',list,'Eine als Aufzählung mit Punkten deklarierte Liste trägt fortlaufende Zahlzeichen.'],
  ['09-002',nesting,'Eine Tabelle steckt in einer Überschrift oder ein sichtbar abgetrennter Hinweis steckt im Zitat.'],
  ['13-003',caption,'Eine nummerierte Legende steht direkt bei genau einer Abbildung oder Tabelle, ist aber als Absatz gekennzeichnet.'],
];
const quotes=(condition,n,core)=>{
  if(condition==='01-006') return ['Listenangabe '+core.attributes(n).find(a=>a['/O']==='/List')?.['/ListNumbering'],
    'Sichtbare Zeichen: '+n.children.map(c=>one(c.children.find(z=>z.role==='/Lbl'))?.text).join(' · ')];
  if(condition==='09-002') return ['Kennzeichnung: '+n.rawRole+' in '+n.parent?.rawRole,one(n)?.text].filter(Boolean);
  return ['Kennzeichnung: '+n.rawRole,one(n)?.text].filter(Boolean);
};
export const activeRules=defs.map(([condition,,test])=>({condition,test}));
export function rules(core) {
  const technical=[...roleTermination(core),...reusedMarkedForm(core)];
  if(core.issues.length) return technical;
  return technical.concat(defs.flatMap(([condition,rule,test])=>rule(core).map(hit=>{
    const n=core.nodes.find(n=>n.object===hit.object), p=core.pages[hit.page-1];
    return {condition,source:'rule',certainty:'sure',page:hit.page,place:{object:hit.object,box:p?pageBox(p,n?.box):null},
      evidence:[test,...(n?quotes(condition,n,core):[])]};
  })));
}

export function veraReport(output) {
  const jobs=JSON.parse(output).report?.jobs;
  const vr=jobs?.length===1?jobs[0].validationResult?.[0]:null;
  if(typeof vr?.compliant!=='boolean'||(!vr.compliant&&!Array.isArray(vr.details?.ruleSummaries)))
    throw Error('veraPDF lieferte kein auswertbares Prüfergebnis.');
  const failed=(vr.details?.ruleSummaries??[]).filter(r=>r.ruleStatus==='FAILED');
  if(!vr.compliant&&!failed.length) throw Error('veraPDF lieferte keinen auswertbaren Grund für den Prüfhinweis.');
  return failed.map(r=>{
    if(!/^\d+(?:\.\d+)*$/.test(String(r.clause))||!/^\d+$/.test(String(r.testNumber))) throw Error('veraPDF lieferte eine unbekannte Regelkennung.');
    const id=r.clause+'-'+r.testNumber;
    return {condition:'veraPDF:UA1:'+id,label:'Dateiprüfung '+id,page:null,place:{box:null},source:'veraPDF',certainty:'unsure',
      evidence:'veraPDF meldet für PDF/UA-1 die Regel '+id+' als verletzt.',
      meaning:'Eine technische Angabe in der Datei hat die Prüfung nicht bestanden; die Wirkung beim Vorlesen muss geprüft werden.',
      repair:'Prüfen Sie die genannte Regel in der Auswertung von veraPDF und korrigieren Sie die betroffene Datei im Ursprungsprogramm.'};
  });
}
export function runVera(file) {
  const r=spawnSync('verapdf',['--flavour','ua1','--format','json',resolve(file)],{timeout:120000,maxBuffer:32*1024*1024,encoding:'utf8',env:localToolEnv()});
  if(r.error?.code==='ENOENT') throw Error('veraPDF ist nicht installiert. Nur die anderen Prüfungen wurden durchgeführt.');
  if(r.error||!r.stdout) throw Error('veraPDF konnte die Datei nicht auswerten.');
  return veraReport(r.stdout);
}

const overlap=(a,b)=>{
  if(!a||!b) return false;
  const s=r=>(r[2]-r[0])*(r[3]-r[1]);
  const x=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]));
  const y=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  return x*y/Math.min(s(a),s(b))>=.75;
};
const same=(a,b)=>a.condition===b.condition&&(
  (a.condition==='06-004'&&!a.page&&!b.page)||
  (a.condition.startsWith('veraPDF:')&&!a.page&&!b.page)||
  (a.source==='filerule'&&b.source==='filerule'&&a.page===b.page&&a.place.object===b.place.object)||
  (a.page===b.page&&Boolean(a.page)&&(
    (a.place.object&&a.place.object===b.place.object)||
    (a.place.anchor&&a.place.anchor===b.place.anchor)||
    overlap(a.place.box,b.place.box))));

export function merge(hits) {
  const groups=[];
  for(const item of hits) {
    const group=groups.find(g=>g.some(x=>same(x,item)));
    if(group) group.push(item);else groups.push([item]);
  }
  return groups.map(g=>{
    const [a]=g, [meaning,repair]=guidance[a.condition]??[a.meaning,a.repair];
    const place=g.find(x=>x.place.box)?.place??a.place;
    const sources=[...new Set(g.map(x=>x.source))];
    const key=[a.condition,a.page,place.object??place.anchor??place.box??null];
    const id='h-'+createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0,18);
    return {id,condition:a.condition,label:a.label??questions[a.condition],page:a.page,place,meaning,repair,
      source:a.source,sources,certainty:g.some(x=>x.certainty==='sure')?'sure':'unsure',
      evidence:[...new Set(g.flatMap(x=>x.evidence))],
      observations:g.map(({source,certainty,evidence,place})=>({source,certainty,evidence,place}))};
  }).sort((a,b)=>(a.page??0)-(b.page??0)||a.condition.localeCompare(b.condition));
}
