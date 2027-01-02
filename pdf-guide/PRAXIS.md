# Der Prüfer an echten Dokumenten

Stand 2. Januar 2027. 40 öffentliche PDFs aus der Schweiz, der EU, Deutschland, Österreich, Frankreich, Italien und Grossbritannien, 1’282 Seiten, 33 davon mit Tags. Die Dokumente und ihre Adressen stehen nicht im Repository, denn hier geht es um unseren Prüfer und nicht um die Stellen, die sie herausgeben.

| Frage | Vorher | Jetzt |
|---|---|---|
| Läuft jedes Dokument durch? | 2 Abbrüche | kein Abbruch |
| Wie viel vom Text sieht der Prüfer? | bei mehreren InDesign-Dokumenten fast nichts | 97,3 Prozent der Wörter, die `pdftotext` findet |
| Dokumente mit mindestens 97 Prozent | | 34 von 40 |
| Zeit für 101 Seiten | Abbruch | 12,5 Sekunden mit Bildern und Regeln |
| Rohe Meldungen zu Zeichenbreiten | 12’673 | einer pro Schrift, und nur für Zeichen, die vorkommen oder eine echte Breite haben |

Bei den sechs übrigen Dokumenten stimmen auf den geprüften Seiten alle Zeichen. Der Abriss trennt dort Wörter anders, zum Beispiel am Zeilenende.

## Stimmen die Hinweise?

23 Fundstellen wurden mit dem Protokoll verglichen: 11 echt, 12 strittig, kein klarer Fehlalarm. Zehn der strittigen betrafen Breiten von 0 für Zeichen, die nie vorkommen. Diese zählt der Prüfer nicht mehr. Die Urteile stammen von einem Modell, nicht von einer Fachperson.

## Was offen ist

- Text in zusammengesetzten Zeichentabellen, in verschachteltem Ersatztext und in unsichtbarer Texterkennung ist nicht vollständig geprüft.
- Auf 20 Seiten wurde der Abriss mit dem Bild verglichen. Das belegt nicht, dass jede Rolle und jede Reihenfolge auf allen Seiten stimmt.
- Die Fragen, für die jemand die Seite ansehen muss, wurden an diesen Dokumenten noch nicht erprobt.

Nachmessen: `test/praxis-woerter.mjs` vergleicht die Wörter einer PDF mit `pdftotext`. Jede behobene Ursache hat eine erfundene Test-PDF in `test/praxis-pdfs/`.
