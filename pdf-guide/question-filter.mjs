import {questions} from './questions.mjs';

// Each predicate proves only that a prerequisite is absent, never that a
// feature passes the check. Missing or uncertain parser facts retain questions.
const noScript=['scriptAbsent','Keine Skriptaktion ist dieser Seite zugeordnet. Dokumentweite oder nicht lokalisierbare Skripte werden auf Seite 1 geprüft.'];
const noMedia=['mediaAbsent','Kein Multimediaobjekt auf dieser Seite gefunden.'];
const noMediaAnnot=['mediaAnnotAbsent','Keine Medienanmerkung ausser reinen Tonanmerkungen auf dieser Seite.'];
const noSound=['soundAbsent','Keine Tonanmerkung (Sound) auf dieser Seite.'];
const noText=['textAbsent','Kein Textzeigebefehl mit Text auf der Seite und in ihren gelesenen Form-XObjects.'];
const noLink=['linkAbsent','Weder Link-Anmerkung noch zugänglicher Link-Tag auf dieser Seite.'];
const noAnnot=['annotationsAbsent','Keine Anmerkung auf dieser Seite.'];
const noList=['listAbsent','Kein Listentag auf dieser Seite; visuelle Listen ohne Tags bleiben unter 16-003 zu prüfen.'];
const prerequisites={
  '02-002':['roleMapAbsent','Die Lesestruktur enthält keine Rollenzuordnung.'],
  '03-002':noMedia,
  '03-003':noScript,
  '05-001':noMediaAnnot,
  '05-002':noSound,
  '05-003':noScript,
  '08-001':noText,
  '08-002':noText,
  '13-002':noLink,
  '15-004':['tableTagAbsent','Kein Tabellentag auf dieser Seite.'],
  '16-001':noList,
  '16-002':noList,
  '18-002':['artifactAbsent','Kein Artefakt auf dieser Seite; als Inhalt getaggte Kopf- und Fusszeilen bleiben unter 18-001 zu prüfen.'],
  '22-001':['threadAbsent','Keine Artikelkette enthält einen Abschnitt auf dieser Seite.'],
  '28-001':noAnnot,
  '28-003':noAnnot,
  '28-013':['imageMapAbsent','Keine Aktion eines Links oder einer Schaltfläche auf dieser Seite enthält IsMap=true.'],
  '29-001':noScript,
};

export function selectQuestions(features) {
  const active={},skipped={};
  for(const [id,q] of Object.entries(questions)) {
    const proof=prerequisites[id];
    if(proof&&features?.[proof[0]]===true) skipped[id]={fact:proof[0],why:proof[1]};
    else active[id]=q;
  }
  return {questions:active,skippedQuestions:skipped};
}
