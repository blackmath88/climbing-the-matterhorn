# PDF-Reparatur: Schritt drei A

Ausgangspunkt: `bb82d6bc3bf964fe0b3cb09849b51dca100f2370`. Diese Fassung belegt die Brücke von PDF Guide zur Lesestruktur. Die Zahlen sind Ergebnisse an bekannten Testdateien, kein Nachweis zur Barrierefreiheit beliebiger PDFs.

## Prüfschritt 1: Meldungen aus veraPDF

Einzelne Meldungen ohne Ortsangabe werden anhand der PDF auf konkrete Stellen eingegrenzt. Der Plan benutzt dann dieselben Prüfungen der Stelle wie bei einer Meldung mit Seiten- und Objektnummer. Unbekannte Regeln und nicht sicher zuordenbare Stellen bleiben Hinweise ohne Änderung.

| veraPDF PDF/UA-1 | Matterhorn | Ergebnis |
|---|---|---|
| 7.3-1 | 13-004 | Beschreibung auf der richtigen Seite ergänzt |
| 7.2-2 | 11-003 | Sprache für die Lesezeichen über den Dokumentstandard ergänzt |
| 7.9-1 | 19-003 | Kennung am richtigen Notiz-Tag ergänzt |
| 7.4.2-1 | 14-003 | Sprung in der Überschriftenfolge behoben |
| 7.18.1-3 | 28-005 | Einem Formularfeld eine Beschreibung gegeben |

Alle fünf Fälle: Bericht aus PDF Guide mit veraPDF 1.30.4, Seitenbild im HTML-Plan, keine Ausgabe ohne Freigabe, unveränderte Eingabedatei, identische Seitenpixel bei 144 dpi, keine neue veraPDF-Regelkennung. Diese Stichprobe belegt nicht jede Verzweigung der Brücke.

Profil: [PDF/UA-1-Prüfprofil von veraPDF](https://github.com/veraPDF/veraPDF-validation-profiles/blob/5df407ec4838374cf6cb3c9d180c794209062705/PDF_UA/PDFUA-1.xml).

Aufruf: `node pdf-repair/easy-vera-test.mjs KORPUS LANG`. `KORPUS` enthält die erzeugten Ordner `pdf-tests-meaning` und `pdf-tests-rest`, `LANG` die erzeugten langen Dokumente. Die Generatoren liefen auf Wegwerfkopien, ohne npm-Pakete.

## Prüfschritt 2: Einträge

| Ergebnis | Bedingungen |
|---|---|
| Einzelne Reparatur mit Freigabe und neuer veraPDF-Prüfung | 06-003, 07-001, 07-002, 20-001, 20-002, 20-003, 21-001, 28-008, 28-009, 28-010, 28-012 |
| Kein Vorschlag, nur Erklärung | 06-001, 25-001 |
| Grundsätzliche Grenze | 06-002, 26-002 |

Beim Versuch zu 06-001 meldete veraPDF vor dem Schreiben 7.1-8 und danach erstmals 5-1. Eine neue PDF/UA-Erklärung wäre nicht zulässig. Dynamisches XFA (25-001) bleibt unverändert, weil ein anderes Programm die Seiten neu aufbauen kann. Verschlüsselte Dateien werden vor der Planung abgelehnt. Die Berechtigungen bleiben unangetastet.

Für 28-010 wurden zusätzlich zwei nicht in der Lesestruktur vorhandene Kontrollkästchen in langen Dokumenten geprüft: einmal mit flachem und einmal mit verschachteltem Verzeichnis. Bei beiden blieb kein Verstoß gegen 7.18.4-1 und es entstand keine neue Regelkennung. Eine Zusammenführung ohne klar zugeordnete Beschriftung wird nicht angeboten.

Alle elf Stichproben mit ausgeführter Reparatur bestanden die Prüfungen für Freigabe, unveränderte Eingabedatei, identische Pixel und keine neue veraPDF-Regelkennung. Aufruf: `node pdf-repair/easy-entries-test.mjs KORPUS`. Die vorhandenen `test.mjs` und `step2-test.mjs` meldeten jeweils null falsche Reparaturen und je 468 unveränderte Kontrollen.

## Prüfschritt 3: Kennzeichnungen

18 geprüfte Wege (17 aus dem Korpus und ein zusätzlich hergestellter Test mit ausgelagerter Eigenschaftsliste): 01-007, 02-001, 02-002, 09-002, 09-004, 09-005, 09-006, 14-002, 14-006, 14-007, 15-004, 17-001, 18-002, 19-001 und 28-002. Für alle ausgeführten Änderungen blieben Seitenpixel und Seitenströme gleich, und veraPDF meldete keine neue Regelkennung.

- `09-004`: nur klar abgrenzbare Zeilen aus schon vorhandenen Zellen. `09-005`: keine Trennung eines gemeinsamen Markierungsstücks.
- `18-002`: nur eine sichtbare Zeile mit eigener indirekter Eigenschaftsliste. Inline-Angaben bleiben unverändert.
- `19-001`: vorhandene sichere Kennungen bleiben erhalten. Andernfalls geben Sie für die bestätigte Anmerkung eine neue Kennung ein. Das Werkzeug prüft, dass sie frei ist, und ergänzt das Verzeichnis.
- `17-003`: betrifft die Zeichenzuordnung. Die Kennzeichnung allein ist keine Reparatur.

Aufruf: `node pdf-repair/easy-tags-test.mjs KORPUS LANG`. Die Stichproben prüfen die betroffene Stelle. Sie sind noch keine vollständige Auswertung aller Paare.

## Prüfschritt 4: Zeichenzuordnung

Elf Dateipaare: je zwei Fälle für 17-003, 31-027, 31-028 und 31-029 in den Schrifttests, sowie die drei Zuordnungsfehler in den langen Dokumenten. Alle elf reparierten Zeichentabellen stimmen vollständig mit der jeweiligen Tabelle des korrekten Zwillings überein. Kein Test führte zu einer neuen veraPDF-Regelkennung.

Die Zeichenprobe wird vor der Reparatur aus der in der PDF eingebetteten Schrift gezeichnet. Die Zuordnung gilt für den Zeichencode an allen Stellen derselben Schrift. Eine Symboltabelle ist kein Unicode-Nachweis. In Tests, in denen eine Eingabe nötig war, lieferte der korrekte Zwilling nur die simulierte Eingabe der prüfenden Person. Ungültige Eingaben wurden abgelehnt.

Aufruf: `node pdf-repair/easy-font-test.mjs KORPUS LANG`.

## Prüfschritt 5: Engere Reparaturen und Gesamtprüfung

Eine Tabellenlegende kann zusammen mit ihrer Leseposition berichtigt werden. Für eine sichtbare Linkadresse wird nur eine schon getrennte Markierung mit dem vorhandenen Link verbunden. Die Adresse, das Sprungziel und die Seite bleiben gleich. Komplexe Zellverbindungen und gemischte Markierungen bleiben ausserhalb dieser Reparaturen.

Mit `node pdf-repair/apply.mjs EINGABE.pdf --plan PLAN.json --decisions WAHL.json --out AUSGABE.pdf --verapdf` prüft die Anwendung vor dem Speichern zusätzlich die alte und neue Datei mit veraPDF. Neue Regelkennungen oder höhere Fehlerzahlen einer Regel brechen diese Ausgabe ab.

Gesamtprüfung ohne Modelle: `node pdf-repair/long-test.mjs --long LANG --corpus KORPUS --out ERGEBNISSE`. Der Prüfer startet bei den langen Dokumenten mit dem gespeicherten Bericht von PDF Guide mit veraPDF. Nach jeder einzeln freigegebenen Reparatur prüft er die betroffene Stelle gegen den korrekten Zwilling. Die Testtabellen nennen die aus Zwillingen ergänzten Ortsangaben und alle Ablehnungsgründe.

Mit `node pdf-repair/long-test.mjs --set all --out ERGEBNISSE` erzeugt das Programm alle Prüfkorpora vorab in Wegwerfkopien. Die Nachbarordner `pdf-guide/`, `pdf-last-rules/` und die Generatorordner aus dem Ausgangsstand bleiben nötig. Es braucht Node, qpdf, pdftoppm und für den Gesamtversuch veraPDF im Suchpfad.

Für eine eigene Datei zuerst `node pdf-guide/guide.mjs EINGABE.pdf --out prüfung --provider none --verapdf` und dann `node pdf-repair/plan.mjs EINGABE.pdf --report prüfung/report.json --out plan` ausführen. In `plan/plan.html` nur die gewünschten Stellen übernehmen. Die dort gespeicherten Entscheidungen an `apply.mjs` übergeben. Neue Struktur- oder Zeichenänderungen, für welche der Plan es verlangt, einzeln freigeben.

Schreibgrenze: Bei einer losen Aktualisierung geladener PDF-Objektströme konnte qpdf in einzelnen Dateien alte Wörterbucheinträge wieder einsetzen. Die Ausgabe blieb durch den exakten Dokumentvergleich gesperrt. Die Schreibstufe übergibt die vollständigen nicht als Strom gespeicherten Objektdefinitionen, aber weiterhin nur die genehmigten Änderungen an Stromobjekten. Der Vergleich prüft beide Grenzen erneut.

Der lange Prüflauf reparierte **64 von 82** Fehlerstellen. Keine Reparatur war falsch, alle 18 korrekten Zwillinge blieben ohne Vorschlag und ohne Ausgabe. Bei den 18 Ablehnungen hätten 16 Fälle für denselben Aufbau wie im korrekten Zwilling andere Markierungen in einem Seitenstrom gebraucht. Zwei Ablehnungen betreffen die Erklärung zur PDF/UA-Übereinstimmung. Die Farbhinweise in 04-001 gehören zur ersten Gruppe: Im fehlerhaften Zwilling ist der Farbpunkt als Schmuck markiert, nicht als getrennt adressierbarer Teil des Lesetexts.

In den übrigen Prüfkorpora kamen für den erfassten Bereich **140 Reparaturen und 42 begründete Ablehnungen** zusammen. Keine geprüfte Reparatur war falsch. Alle 473 Kontrollen blieben ohne Vorschlag und ohne Ausgabe. Die Abschlusszahlen enthalten gezielte Wiederholungen nach Korrekturen am Prüfverfahren und an einzelnen lokalen Regeln. Die vollständigen Tabellen und Maschinenergebnisse liegen in `easy-results/`.

Die bisherigen Prüfungen blieben bestehen: `test.mjs` meldete 18 Reparaturen und 468 unveränderte Kontrollen; `step2-test.mjs` meldete 62 Reparaturen und 468 unveränderte Kontrollen, beide ohne falsche Reparatur. Die 14 Grenzfalltests und die separaten Prüfungen für acht Seiten, Beschreibungen, Schmuck und Übernahme von PDF-Guide-Berichten bestanden ebenfalls.
