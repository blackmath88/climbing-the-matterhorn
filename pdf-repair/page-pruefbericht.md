# Seitenmarkierungen: Prüfbericht zu Schritt 3B

Ausgangspunkt: [climbing-the-matterhorn, bb82d6bc3bf964fe0b3cb09849b51dca100f2370](https://github.com/blackmath88/climbing-the-matterhorn/tree/bb82d6bc3bf964fe0b3cb09849b51dca100f2370). Die Prüfungen verwenden erfundene PDFs aus dem Repository. Die Software läuft offline und setzt keine PDF/UA-Angabe.

## Nachweis

- **Seitenbefehle:** Die Eingabe wird in Befehle und ursprüngliche Bytebereiche zerlegt. Nur genehmigte Markierungsbereiche werden ersetzt. Alle übrigen Befehle werden bytegenau verglichen. Bei einer zulässigen Texttrennung prüft das Werkzeug stattdessen die unveränderte Folge der Glyphencodes und Abstände unter demselben Schrift- und Textzustand.
- **Seitenbild:** Alle Seiten müssen bei 144 dpi mit Poppler pixelgleich sein, nicht nur die Seite im Plan. Andere erreichbare Seitendaten, Formobjekte und Ressourcen werden als Objektgraph verglichen.
- **Lesestruktur:** Jede Markierungsnummer muss genau einmal in ihrer Strukturgruppe vorkommen. Vorwärtsverweise und Elterntabelle werden in beide Richtungen geprüft. Die lokale Dateiprüfung und der [veraPDF-Vergleich](https://docs.verapdf.org/install/) sind zusätzliche Schranken, keine Konformitätsbestätigung.
- **Freigabe:** Die Anwendung baut den Plan aus der ursprünglichen PDF und dem Bericht neu auf. Weder ein Hinweis noch eine Kontrollentscheidung ist bereits eine Freigabe. Ohne Zustimmung oder wenn ein Nachweis fehlt, schreibt das Werkzeug keine Ausgabe.

## Rückschreiben und Grenzfälle

Alle 89 Seitenströme in 78 eingecheckten PDFs wurden bytegenau rekonstruiert. Zusammen mit den in einer Wegwerfkopie erzeugten Dateien wurden 1'265 geprüfte Seitenströme bytegenau rekonstruiert. Zwei weitere Dateien haben absichtlich beschädigte Verschlüsselungswörterbücher; qpdf verweigerte das Lesen. Für diese Dateien gibt es keinen Nachweis und keine Ausgabe.

Die 24 Angriffstests bestehen. Zusätzliche Dokumenttests prüfen mehrere Seitenströme, geerbte Ressourcen und komprimierte Objekte. Geteilte Ströme, mehrfach aufgerufene Formen und eine absichtlich veränderte Ressource wurden verweigert. Zwei echte Textbefehle, einmal Tj und einmal TJ, wurden innerhalb ihrer Zeichenfolgen getrennt; die Glyphenfolge und die Bildpunkte blieben gleich.

## Gezielt geprüfte Reparaturen

17 ausgewählte Reparaturen entsprechen ihren korrekten Zwillingen im jeweils verglichenen Umfang. Sie umfassen entfernten Schmuck, zurückgeholten und unmarkierten Text, verschachtelte Markierungen auf der Seite und in Formobjekten, eine Liste aus dem langen Korpus, Tabellenkopf-Zuordnungen mit verbundenen Zellen, einen unbenannten Fuss in einem Formobjekt und Ersatztexte für zwei gedehnte Zeichen. Alle 17 wurden erst nach Freigabe und Nachweis geschrieben. Der erzeugte HTML-Plan wurde auf Seitenbilder, Ortsrahmen und leere Auswahl geprüft; eine Bedienprobe mit Screenreader war nicht Teil dieses Laufs.

## Zwillingsmatrix

Geprüft mit Node 20.20.2, qpdf 12.3.2, Poppler 26.01.0 und veraPDF 1.30.4. Bei kurzen Paaren wurde der geordnete semantische Lesebaum verglichen. Bei langen Mehrfehler-Dokumenten wurde nur der belegte Bereich der jeweiligen Reparatur verglichen. Interne Markierungsnummern sind keine semantischen Namen; die separate Elterntabellen-Prüfung prüft ihre tatsächliche Zuordnung. Ein im Zwilling nicht typisierter Schmuck beweist nur, dass die Stelle nicht zum Lesetext gehört. Ersatztext hat im Vergleich Vorrang vor einer vorhandenen Bildbeschreibung; diese Beschreibung wird durch die Reparatur nicht gelöscht. Bei neuen oder zusammengeführten Abbildungen wurde zusätzlich geprüft, ob der angegebene Bereich den erfassten Inhalt abdeckt.

«Verweigert» umfasst auch Fälle, bei denen der Prüfstand aus dem veröffentlichten Schlüssel keinen eindeutigen Hinweis oder keine eindeutige Eingabe für den Zwilling ableiten konnte. In solchen Fällen wurde keine Reparatur als Erfolg gezählt. «Falsch» sind abweichende Ausgaben oder Fehler im Prüflauf.

| Bedingung | Repariert | Verweigert | Falsch |
|---|---:|---:|---:|
| 01-001 | 5 | 2 | 0 |
| 01-002 | 7 | 0 | 0 |
| 01-003 | 3 | 0 | 0 |
| 01-004 | 2 | 0 | 0 |
| 01-005 | 2 | 2 | 0 |
| 12-001 | 2 | 0 | 0 |
| 13-001 | 7 | 0 | 0 |
| 13-004 | 3 | 1 | 0 |
| 13-006 | 4 | 0 | 0 |
| 13-008 | 4 | 0 | 0 |
| 15-001 | 6 | 1 | 0 |
| 15-002 | 7 | 0 | 0 |
| 15-003 | 3 | 1 | 0 |
| 15-005 | 2 | 0 | 0 |
| 16-003 | 6 | 1 | 0 |
| 18-001 | 5 | 1 | 0 |
| 18-002 | 3 | 1 | 0 |
| **Gesamt** | **71** | **10** | **0** |

## Kontrollen und bisherige Prüfungen

Bei 486 lesbaren Kontrollfällen ergab ein leerer Bericht keinen Vorschlag und keine Ausgabe: 0 Abweichungen. Bei 5 weiteren Kontrollfällen wurde schon die Eingabe abgelehnt. Im bisherigen Prüfstand wurden 62 Reparaturen als gleich mit ihren Zwillingen bewertet, 19 verweigert und 0 als falsch bewertet. 468 Dateien blieben ohne Freigabe unverändert. Von den 14 dortigen Zusatzprüfungen bestanden 14.

Der ältere Stand-3-Prüflauf erreichte erneut 18 Reparaturen, 318 Verweigerungen und 0 falsche Ergebnisse. Die 14 separaten Belastungsprüfungen bestanden ebenfalls, einschliesslich der Fälle für beschädigte, verschlüsselte und signierte Dateien und des Bildvergleichs über 200 Seiten.

Die Matrix verwendet bekannte, erfundene Paare und bei Bedarf vom korrekten Zwilling abgeleitete Testantworten. Sie misst Reparatur und sichere Verweigerung, nicht automatische Fehlererkennung oder die Ausgabe eines Screenreaders.

## Einzelfälle

| Bedingung | Korpus / Datei | Seite | Ergebnis | Grund |
|---|---|---:|---|---|
| 01-001 | pdf-tests-fresh / 23fe2c77.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-001 | pdf-tests-fresh / fd0023f2.pdf | 1 | Verweigert | Die betroffenen Stellen lassen sich nicht als eigene Absätze aus dem Lesetext lösen. |
| 01-001 | pdf-tests-long / def461397bb2.pdf | 1 | Verweigert | Seitennachweis: Die Elterntabelle enthält eine falsche oder verwaiste Zuordnung. |
| 01-001 | pdf-tests-long / dfbbbcfd0f69.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-001 | twins / 01-001-divider-ornament-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-001 | twins / 01-001-printed-folio-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-001 | twins / 01-001-running-title-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | pdf-tests-fresh / 3b2a2327.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | pdf-tests-fresh / f2b140df.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | pdf-tests-long / 2d6bb242821f.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | pdf-tests-long / d8ef09ffb82f.pdf | 4 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | twins / 01-002-cashless-counter-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | twins / 01-002-last-admission-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-002 | twins / 01-002-sharp-glass-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-003 | pdf-tests-long / 2820a47922a9.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-003 | pdf-tests-tags / 01-003-form-xobject-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-003 | pdf-tests-tags / 01-003-nested-bdc-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-004 | pdf-tests-tags / 01-004-direct-mcid-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-004 | pdf-tests-tags / 01-004-xobject-in-artifact-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-005 | pdf-tests-long / 33f86ac47cb1.pdf | 3 | Verweigert | Der unmarkierte Bereich ist nicht als eigener Seitenabschnitt nachgewiesen. |
| 01-005 | pdf-tests-long / af59d1f687aa.pdf | 4 | Verweigert | Der unmarkierte Bereich ist nicht als eigener Seitenabschnitt nachgewiesen. |
| 01-005 | pdf-tests-tags / 01-005-unmarked-text-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 01-005 | pdf-tests-tags / 01-005-unmarked-xobject-path-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 12-001 | pdf-tests-rest / 12-001-stacked-bracket-actualtext-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 12-001 | pdf-tests-rest / 12-001-stretched-dash-actualtext-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | pdf-tests-fresh / aaf14b6d.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | pdf-tests-fresh / fb86a9b0.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | pdf-tests-long / 177b8a55e403.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | pdf-tests-long / dfbbbcfd0f69.pdf | 5 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | twins / 13-001-detour-map-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | twins / 13-001-dropoff-diagram-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-001 | twins / 13-001-lane-diagram-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-004 | pdf-tests-long / d50aae78de15.pdf | 4 | Verweigert | veraPDF meldet eine neue oder nicht eindeutig gleiche Fehlerstelle. Keine PDF geschrieben. |
| 13-004 | pdf-tests-long / e260be355ca5.pdf | 3 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-004 | pdf-tests-meaning / 13-004-figure-no-alt-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-004 | pdf-tests-meaning / 13-004-rolemap-empty-alt-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-006 | pdf-tests-fresh / 10925f9f.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-006 | pdf-tests-fresh / 59cd07fd.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-006 | twins / 13-006-porte-fleche-groupe-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-006 | twins / 13-006-ramp-direction-group-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-008 | pdf-tests-fresh / 4dcd4547.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-008 | pdf-tests-fresh / 56284805.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-008 | twins / 13-008-barrier-wordmark-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 13-008 | twins / 13-008-tor-wortmarke-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-001 | pdf-tests-fresh / 37d0ccb8.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-001 | pdf-tests-fresh / 6713cddf.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-001 | pdf-tests-long / c3fd88321673.pdf | 4 | Verweigert | veraPDF meldet eine neue oder nicht eindeutig gleiche Fehlerstelle. Keine PDF geschrieben. |
| 15-001 | pdf-tests-long / f74e9fd7b3a2.pdf | 6 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-001 | twins / 15-001-hall-rates-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-001 | twins / 15-001-pool-rates-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-001 | twins / 15-001-recycling-times-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | pdf-tests-fresh / 39df38eb.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | pdf-tests-fresh / 681eeec1.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | pdf-tests-long / af59d1f687aa.pdf | 3 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | pdf-tests-long / d8ef09ffb82f.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | twins / 15-002-badge-prices-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | twins / 15-002-material-fees-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-002 | twins / 15-002-pool-sessions-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-003 | pdf-tests-long / 5824d3ee3875.pdf | 3 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-003 | pdf-tests-long / d50aae78de15.pdf | 10 | Verweigert | veraPDF meldet eine neue oder nicht eindeutig gleiche Fehlerstelle. Keine PDF geschrieben. |
| 15-003 | pdf-tests-meaning / 15-003-col-th-no-scope-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-003 | pdf-tests-meaning / 15-003-row-th-layout-attr-only-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-005 | pdf-tests-meaning / 15-005-multilevel-colspan-ambiguous-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 15-005 | pdf-tests-meaning / 15-005-rowspan-broken-header-id-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 16-003 | pdf-tests-fresh / 872c6dbf.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 16-003 | pdf-tests-fresh / ec5a329b.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 16-003 | pdf-tests-long / 33f86ac47cb1.pdf | 4 | Verweigert | Seitennachweis: Eine Markierung hat nicht genau einen Eintrag in der Lesestruktur. |
| 16-003 | pdf-tests-long / dfbbbcfd0f69.pdf | 4 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 16-003 | twins / 16-003-collection-checklist-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 16-003 | twins / 16-003-permit-documents-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 16-003 | twins / 16-003-pool-bag-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-001 | pdf-tests-fresh / 89be3ffa.pdf | 2 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-001 | pdf-tests-fresh / e3a1b5d7.pdf | 1 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-001 | pdf-tests-long / 5824d3ee3875.pdf | 5 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-001 | pdf-tests-long / def461397bb2.pdf | 8 | Verweigert | Seitennachweis: Die Lesestruktur oder Zuordnung der Markierungen ist nicht vollständig lesbar. |
| 18-001 | twins / 18-001-lantern-permit-folio-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-001 | twins / 18-001-leaf-running-foot-bad.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-002 | pdf-tests-long / c3fd88321673.pdf | 5 | Verweigert | veraPDF meldet eine neue oder nicht eindeutig gleiche Fehlerstelle. Keine PDF geschrieben. |
| 18-002 | pdf-tests-long / dfbbbcfd0f69.pdf | 4 | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-002 | pdf-tests-meaning / 18-002-pagination-no-subtype-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |
| 18-002 | pdf-tests-meaning / 18-002-xobject-footer-no-subtype-fail.pdf | – | Repariert | Lesestruktur entspricht dem Zwilling im geprüften Umfang. |

## Wiederholen

Die Generatoren in einer Wegwerfkopie ausführen. Die folgenden Befehle lesen die fertigen Testdateien. Der ganze ZIP-Ordner gehört neben pdf-guide/ und pdf-last-rules/ desselben Repository-Stands.

```sh
node pdf-repair/page-test.mjs KORPUS
node pdf-repair/page-document-test.mjs KORPUS
node pdf-repair/page-integration-test.mjs KORPUS
node pdf-repair/page-corpus.mjs KORPUS --out=seitenpruefung.json
node pdf-repair/step2-test.mjs --corpus=KORPUS --repo=. --out=vorherige-pruefung.json
```

Ohne qpdf oder bei Lesefehlern gibt es keine Ausgabe. Direkt in den Strom eingebettete Bilder, unbekannte Markierungseigenschaften, nicht nachgewiesene Schriftgrenzen und mehrdeutig verwendete Objekte werden beim Bearbeiten verweigert. Der PDF-Container kann beim Schreiben neu aufgebaut werden; der Bytevergleich bezieht sich auf die entpackten Seitenbefehle.
