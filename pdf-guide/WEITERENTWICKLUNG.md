# Erweiterung der PDF Guide

Ausgangspunkt: [Repository, Stand 7c559023220dc70f85f010df41bd48bdc89f372f](https://github.com/blackmath88/climbing-the-matterhorn/tree/7c559023220dc70f85f010df41bd48bdc89f372f). Bedeutung der Bedingungen: [Matterhorn Protocol 1.1 der PDF Association](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf). Die Tests messen Abdeckung an erfundenen Dateien, keine PDF/UA-Konformität.

## Dateiregeln

| Bedingung | Gebrochene Dateien mit passendem Regelfund | Grenze |
|---|---:|---|
| 16-001 | 2 von 2 | Mehrere lesbare, fortlaufende Marken in den eigenen `Lbl`-Tags einer Liste; auch verschachtelte Listen werden separat geprüft. |
| 16-002 | 2 von 2 | Dieselbe Voraussetzung; geprüft wird die im Protokoll zulässige Wertemenge. Direkte und Klassenattribute zählen. Ein zulässiger, aber semantisch unpassender Wert ist nicht automatisch 16-002. |
| 18-002 | 2 von 2 | Wiederholung am selben Rand oder explizite Seitenzahl am Rand, jeweils in einem Pagination-Artefakt ohne Unterart. Auch in Form-XObjects. |
| 14-005 | 0 von 2 | Keine Dateiregel: Die gemeinte Hierarchiestufe ist nicht durch den vorhandenen Tag oder die sichtbare Nummer allein belegt. |
| 28-013 | 0 von 2 | Keine Dateiregel: `IsMap true` belegt den Auslöser, nicht das Fehlen einer gleichwertigen Bedienung. |

Die drei neuen Regeln meldeten auf 473 als korrekt oder nicht anwendbar beschrifteten Dateien nichts. Insgesamt: 804 Dateien, 802 ausgewertet. Zwei absichtlich defekte Dateien in 26-001 konnte qpdf nicht lesen; keine davon ist eine korrekte Kontrolle. Wiederholung: `node pdf-guide/test/more-corpus.mjs` aus dem gepinnten Repository mit der ausgetauschten PDF Guide.

| Bestand | Dateien | Korrekt / nicht anwendbar | Neue Alarme dort |
|---|---:|---:|---:|
| twins | 141 | 76 | 0 |
| pdf-tests-fonts | 145 | 83 | 0 |
| pdf-tests-fresh | 135 | 81 | 0 |
| pdf-tests-meaning | 117 | 69 | 0 |
| pdf-tests-objects | 65 | 35 | 0 |
| pdf-tests-rest | 94 | 62 | 0 |
| pdf-tests-tags | 107 | 67 | 0 |

Die unveränderten Altregeln melden weiterhin `31-016` auf `control-31-022-agl-euro.pdf` und `28-018` auf `28-017-c.pdf`. Beide liefern denselben Fund schon im Ausgangsstand. Das Repository beschreibt an beiden Stellen einen Nebenfehler ausserhalb der jeweiligen Testbedingung ([Abdeckung](https://github.com/blackmath88/climbing-the-matterhorn/blob/7c559023220dc70f85f010df41bd48bdc89f372f/docs/TEST-COVERAGE.md)). Die Nullmeldung bezieht sich deshalb ausdrücklich auf die durch diese Erweiterung hinzugekommenen Regeln, nicht auf alle Altregeln bei einer Prüfung über alle Bedingungen.

## Fälle für die 17 Fragen

„Erreicht“ bedeutet: Die Frage steht im Paket auf der Fundseite und die erwartete Evidenz ist in `seite.txt` nachweisbar. Die 36 Fälle wurden nicht von einem Modell beantwortet. Es sind öffentliche, bereits bekannte Prüffälle, keine Blindprobe.

| Bedingung | Erreicht | Evidenz und Grenze |
|---|---:|---|
| 03-002 | 2/2 | GIF-Framezeiten, Wiederholung, erster ablesbarer Palettenpixel je Frame. Keine vollständige Bildfolge, Leuchtdichtemessung oder Wiedergabe; andere Videoformate nur als Bestandsdaten. |
| 03-003 | 2/2 | Dokumentöffnung oder Fokus, Ausschnitt mit Intervall und Zustandswechsel. Tatsächliches Flackern hängt vom Viewer ab. |
| 05-001 | 2/2 | Medienanmerkung, WAV-Grösse, Clip-Beschreibung, benannte Transkript-Hinweise. Inhalt und Gleichwertigkeit nicht ohne Anhören prüfbar. |
| 05-002 | 2/2 | Tonanmerkung, Streamgrösse, Beschreibung, benannte Transkript-Hinweise. Eine Beschreibung ist kein Transkript. |
| 05-003 | 2/2 | Öffnen oder Eingabeprüfung, zitierter Signalton-Aufruf. Andere Meldungen können ausserhalb des Ausschnitts liegen. |
| 08-001 | 2/2 | Unsichtbare Textzeilen neben Scanregion, darunter verfälschtes Datum. Vergleich mit dem Seitenbild notwendig. |
| 08-002 | 2/2 | Dieselbe Lageangabe plus Zuordnung zu Tag, Dekoration oder ohne Tag. Unsichtbarkeit durch Übermalen oder Transparenz wird nicht allgemein erkannt. |
| 12-001 | 2/2 | Folge einzelner Balken oder Striche und vorhandener Textersatz im Baum. Das Bild entscheidet, ob die Folge ein gedehntes Zeichen darstellen soll. |
| 13-002 | 4/4 | Linktext, Alternativtext des Links, Grafik und deren eigener Alternativtext; die sichtbare Grafikbedeutung muss im Bild geprüft werden. |
| 13-007 | 2/2 | Rasterbild im Figure-Tag und Inhalt in der Beschreibung. Bild gegen bessere Darstellung als echter Text oder strukturierte Tabelle abwägen. |
| 14-004 | 2/2 | Ursprünglicher Tagname, Rollenzuordnung und Text; ob es sich wirklich um eine Überschrift handelt, bleibt eine Sichtfrage. |
| 14-005 | 2/2 | Sichtbare Tiefennummerierung neben H6 beziehungsweise P. Die Nummer ist ein Anhaltspunkt, kein Beweis der gemeinten Ebene. |
| 15-005 | 2/2 | Zellen, Scope und übergreifende Zellen; ID-Links und Anzahl erreichbarer TH-Ziele. Ob Scope ohne explizite Verweise genügt, ist eine inhaltliche Frage. |
| 22-001 | 2/2 | Reihenfolge, Seite, Rechteck und kurze Textprobe pro Artikelabschnitt; keine Ersetzung der PDF-Lesestruktur. |
| 28-003 | 2/2 | Typ, Rechteck, Tag, Beschriftung sowie vorhandene Darstellung; die tatsächliche Funktion im Seitenbild beurteilen. |
| 28-013 | 2/2 | `IsMap=true` am richtigen Link, Grafikbereich und mögliche sichtbare Bedienalternativen; die verlinkte Karte wurde nicht geöffnet. Funktionsgleichheit bleibt von einer Person zu prüfen. |
| 29-001 | 2/2 | Tastaturereignis mit Zeitmessung und Ablehnung beziehungsweise Rücksetzen. Reale Eingabebedienung wird nicht simuliert. |

Für den Filter ist jede Auslassung im v1-Paket mit dem maschinenlesbaren Schlüssel `fact` und einer deutschen Erläuterung `why` gespeichert. Dokumentweite Skripte und nicht lokalisierbare Skripte werden auf Seite 1 bilanziert; lokale Feld- und Seitenaktionen am Auslöser. Ausser bei gesicherter Abwesenheit bleiben Fragen an: zum Beispiel auch bei einem langsamen GIF, einem benannten Transkript, einem vorhandenen `IsMap`-Ersatzlink oder einer formal plausiblen Listenangabe. Die Filtertests belegen alle 18 Auslassungswege an einer leeren Seite, die Ortszuordnung einer indirekten, verketteten Aktion und die Ablehnung von Antworten auf nicht gestellte Fragen.

## Länge und Prüfung von zehn Lesefassungen

Gemessen in UTF-8-Bytes, inklusive Fragen, ohne Anleitung, Bild oder `packet.json`. Das lange Dokument ist das eigens geschriebene 200-seitige „Handbuch der Faltstation Riedfarn“ mit fünf erfundenen Abschnitten, komprimierten Seiten und Form-XObjects. Es ist kein Teil des Fresh-Korpus.

| Dokumente | Seiten | Mittel | Maximum | Ø Fragen von 46 |
|---|---:|---:|---:|---:|
| pdf-tests-fresh, alle 135 PDFs | 209 | 4.438 B | 6.858 B | 32,2 |
| Eigenes langes Handbuch | 200 | 3.923,2 B | 3.942 B | 35 |

| Gelesene Stelle | Beobachtung und Nacharbeit |
|---|---|
| GIF auf Seite 2 | Framezeit und erster Pixel sind hilfreich, aber keine Aussage über das ganze Bild. Stichprobe ausdrücklich beschriftet und defekten Dateititel sichtbar gemacht. |
| Tastenanschlag des Zugangscodes | Auslöser, Ort und 300-ms-Grenze sind im Ausschnitt zusammen auffindbar. Lange Skripte bleiben auf 500 Codeeinheiten plus Auslassungszeichen begrenzt. |
| Tondurchsage auf Seite 2 | Die Clip-Beschreibung war leicht als Ersatz zu lesen. Jetzt steht ausdrücklich, dass sie kein Transkript nachweist. |
| Unsichtbarer Scantext als Dekoration | Status und Überlappung sind in derselben Zeile; doppelte Zwischenüberschrift entfernt. |
| Tabelle mit fehlender ID | Nicht auflösbarer Kopf steht vor Routineverweisen. Übergreifende Zellen und fehlende explizite Verweise sind benannt. |
| Artikel über zwei Seiten | Der Seitensprung war sichtbar, sein Thema nicht. Abschnittszitate werden jetzt auch für die jeweils andere Seite gezeigt. |
| Anmerkung als Rahmen | Tag und Aussehen stehen nebeneinander; Bedeutung erfordert das Bild. Koordinaten haben eine gemeinsame Legende. |
| Link mit Fahrradsymbol | Grafiktext und Linktext getrennt. Das Bild bleibt nötig, um den Betriebsstatus der Grafik zu lesen. Links ohne erkennbare Grafik werden normalerweise nicht doppelt aufgeführt. |
| Gedehnte Klammer | Die Folge von fünf Balken bleibt wörtlich erhalten; kein Textersatz wird erfunden. Die Klammerfunktion muss man im Bild lesen. |
| Eigener Film mit Textlücken | Mediengrösse, benannter Transkript-Hinweis und zwei markierte Zeichenausfälle stehen getrennt. Binärdaten des Films landen nicht in der Lesefassung. |

## Wiederholen

```sh
node --test pdf-guide/test/*.test.mjs
node pdf-guide/test/more-corpus.mjs
node pdf-guide/test/outline-audit.mjs
# Optional: dieselben zehn Lesefassungen und ihre Seitenbilder dauerhaft ablegen
node pdf-guide/test/outline-audit.mjs /tmp/pdf-guide-leseprobe
```

Die neuen Tests erzeugen öffentliche Prüffälle aus temporären Kopien der Generatoren und löschen sie wieder. Für die Messung der Fehlerfälle verwendet der Generator keine echten Modellaufrufe. Geprüft mit Node 24.24.0, qpdf 12.3.2 und Poppler 26.01.0. Die bestehenden 14 automatisierten Guide-Tests und sieben neue Tests bestehen. Die bestehende Offline-CLI-Prüfung erzeugte für 141/141 Twins und 135/135 Fresh-Dateien einen Bericht. Die zwei alten Beispielantworten wurden unter ihren alten Kennungen auf Seite 4 und 9 wieder eingelesen. Kein Versand, keine Konformitätsaussage.

## Nachtrag bei der Übernahme, 2. Januar 2027

- **Lange Dokumente:** Auf denselben 36 Dokumenten wie im Blindtest finden Regeln allein jetzt 48 statt 46 von 82 Fehlern, weiterhin ohne Fehlalarm auf den 18 korrekten. Neu sind die zwei Fälle von 16-001.
- **18-002:** Die zwei verpassten Fälle findet keine Regel. Die Lesefassung zeigt den Unterschied jetzt, und die Frage wird gestellt. Ob ein Modell sie beantwortet, ist noch nicht gemessen.
- **Kosten:** 32 bis 37 Fragen pro Seite, die Lesefassung im Median rund 6 KB, höchstens 13 KB.
- **macOS:** Zwei Tests erzeugten keine Dateien, weil der Temp-Ordner dort ein Verweis ist. Behoben. Alle 22 Tests bestehen.
- **Zweite unbekannte Prüfung:** Leser ohne Kenntnis der Lösung fanden 36 von 40 Fehlern zu den neuen Fragen. Zwei verpasste lagen an der Lesefassung: Eine Schaltfläche mit Bildkarte und eine blinkende SVG-Grafik waren nicht erkennbar. Beides steht jetzt darin, `fresh2.test.mjs` prüft es.
