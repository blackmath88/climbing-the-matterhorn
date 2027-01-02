# PDF Guide: Prüfprotokoll

Stand: 1. Januar 2027. Geprüft mit Node 24.24.0, qpdf 12.3.2, pdftoppm 26.01.0 und Chromium im Cloud-Sandbox. Keine echten Modellaufrufe und keine automatische Reparatur.

## Gemessen

| Prüfung | Ergebnis |
|---|---|
| Offline-CLI mit gesperrten JavaScript-Netzwerkfunktionen | 141 von 141 Twins und 135 von 135 Fresh-Dateien erzeugten JSON und HTML. |
| Fresh, drei feste Regeln | 0 Fehlalarme auf 81 als korrekt markierten Dateien. 4 von 54 eingebauten Fehlern gefunden: 01-006 einmal, 09-002 einmal, 13-003 zweimal. Keine Meldung einer falschen Bedingung auf den defekten Dateien. |
| Twins, drei feste Regeln | 0 Fehlalarme auf 76 als korrekt markierten Dateien. 3 von 65 eingebauten Fehlern gefunden. |
| Eigenes langes PDF | 200 Seiten mit komprimierten Objekt- und Seitenströmen gerendert. Auf allen 200 Seiten geprüft: Text in der Baumreihenfolge, vererbte Ressourcen, zweistufig verschachtelte Form XObjects, lokalisierte Objektverweise, Artefakte und mehrstufiger ParentTree. Formularwert, Skriptinventar, Artikelkette und Ebene stichprobenartig geprüft. |
| Dateiaustausch | 12 Bilder und Pakete ausgegeben. Zwei von Hand beantwortete Pakete kamen als gerahmte Hinweise auf Seiten 4 und 9 zurück. Automatischer Test weist ein erfundenes Zitat und eine falsche Paket-ID zurück. |
| Loopback | Beide Adapter mit Testserver: Erfolg, langsame Antwort nach ersten Bytes, kaputtes JSON auf beiden Ebenen, Ablehnung, erfundener Beleg, Weiterleitung und Schlüssel-Echo. Ein Lauf über die CLI-Logik prüfte den Inhalt von Bericht, Reader-Ausgabe und Log auf den erfundenen Testwert. |
| Unlesbare Dateien | Leere, abgeschnittene, falsche, passwortgeschützte und zyklische Eingaben brachen mit einer Fehlermeldung ab und erzeugten keinen Bericht. |
| Feindseliger Seiteninhalt | Der PDF-Satz mit einer Anweisung stand nur in den Paketdaten, nicht in der Systemnachricht. Offline änderte er weder Anbieter noch Befund. Der lokale Testserver prüfte Nachrichtenrollen und das Zitat-Gate; das Verhalten eines echten Modells wurde nicht getestet. |
| HTML von Disk | Eigenes Browser-Audit: 0 Fehler in den geprüften Merkmalen, 88 Kontrastmessungen, 12 Bilder, 6 beschriftete Optionen, 16 Überschriften. Chromium zeigte beschriftete Entscheidungsgruppen, Bilder und Status im Accessibility Tree. Nur mit Tastatur: Sprunglink, Optionen, zurück zum Download; heruntergeladener JSON-Inhalt enthielt beide erwarteten Entscheide. |
| veraPDF | Nicht installiert. Nur JSON-Import und Fehlerbehandlung mit synthetischen Ergebnissen geprüft; keine Aussage über den ausführbaren externen Prüfer. |

Die öffentlichen Vergleichsdateien sind keine neue Blindprobe. Die drei Regeln wurden aus unveränderten Regelkörpern gewählt, die im früheren, unabhängigen Fresh-Lauf Treffer und keine Fehlalarme zeigten. Der jetzige Lauf prüft die Integration und bestätigt nur das Verhalten auf den beschriebenen Dateien. Das Browser-Audit prüft ausgewählte Merkmale und ersetzt keinen Test mit einem echten Screenreader oder eine vollständige Prüfung auf Barrierefreiheit. Die JavaScript-Netzwerkfalle ist kein Betriebssystem-Netzwerksandbox; im Standardaufruf werden ausser Node nur die lokalen Programme qpdf und pdftoppm gestartet.

## Herkunft

- [Ausgangscommit](https://github.com/blackmath88/climbing-the-matterhorn/tree/65073ccd25b4837de3efe804aae166894ab3a630) und [Abdeckung](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/docs/TEST-COVERAGE.md): Abgrenzung zwischen Dateiprüfung, Sichtprüfung und offenem Befund.
- [checks-plain-sol](https://github.com/blackmath88/climbing-the-matterhorn/tree/65073ccd25b4837de3efe804aae166894ab3a630/ideas/round2/checks-plain-sol): qpdf-Reader und Inhaltssyntax übernommen. Reader ergänzt um Seitenzuschnitt, schonende Behandlung widersprüchlicher Rückverweise, Diagnose und Übergabe des Objektbestands. Hilfsfunktionen und die Regelkörper für 01-006, 09-002 und 13-003 unverändert übernommen.
- [Frühere Fresh-Regelbefunde](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/ideas/round2/eyes-fresh/rules-fresh-plain-sol.json): Auswahl der drei Regeln. [eyes-fresh/tags.py](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/ideas/round2/eyes-fresh/tags.py) und [Sichtprüffragen](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/ideas/round2/eyes-fresh/conditions.md): Vorbilder für Tags in Baumreihenfolge, sichtbare beziehungsweise ausgeblendete Inhaltsgruppen und die Fragen. Kein Python im Laufzeitpfad.

## Wiederholen

Aus dem Ausgangsrepository, mit dem Ordner `pdf-guide/` unterhalb der Wurzel:

```sh
node --test pdf-guide/test/*.test.mjs
node twins/generate.mjs pdf-guide/.work/twins
node pdf-tests-fresh/generate.mjs pdf-guide/.work/fresh
node pdf-guide/test/corpus.mjs pdf-guide/.work/twins pdf-guide/.work/fresh
node pdf-guide/guide.mjs pdf-guide/example/binsensteg.pdf --out pdf-guide/.work/beispiel \
  --provider files --answers pdf-guide/example/answers
```

Für den Browser-Check `report.html` per `file:` öffnen und den Ausdruck aus `test/browser-audit.js` in der Chromium-Konsole auswerten. Erwartung für das Beispiel: `errors: []`. Tastaturtest: über den Sprunglink zu den Ergebnissen, mit Tab zur ersten Entscheidungsgruppe, mit Pfeiltasten die Auswahl ändern, in der zweiten Gruppe mit Leertaste bestätigen, dann mit Umschalt-Tab zum Download und mit Enter auslösen.

## Nachtrag bei der Übernahme, 2. Januar 2027

- **Kurze Lesefassung:** Ein Seitenpaket war auf 36 langen Testdokumenten im Schnitt rund 105 KB gross, im schlimmsten Fall 745 KB. Modelle erhalten jetzt `seite.txt`, im Schnitt rund 5 KB, höchstens 11 KB. Das volle Paket bleibt lokal und prüft die Zitate.
- **15 Dateiregeln** aus [pdf-last-rules](../pdf-last-rules/README.md) laufen mit. Was sie nicht entscheiden können, steht im Bericht.
- **Paket-IDs** hängen an der PDF-Datei statt an den Bildbytes. Vorher passten die Beispielantworten nur zu einer bestimmten Poppler-Version.
- **Rahmen im Bericht** verdecken den Text nicht mehr.
- **veraPDF** lief hier mit dem echten Programm auf 36 Dokumenten: kein Hinweis auf den 18 korrekten.
- **Zitate** dürfen jetzt auch aus dem Text im genannten Element stammen. Vorher wies das Werkzeug im langen Blindtest 2 von 79 Meldungen ab.
- Alle 15 Tests bestehen. Weiterhin gab es keinen Aufruf eines echten Modellservers.
