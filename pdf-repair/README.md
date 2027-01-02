# PDF-Reparatur: Lesestruktur ändern, Seiten behalten

Das Werkzeug schlägt nur Änderungen zu Hinweisen aus PDF Guide vor. Erst Ihr «übernehmen» erlaubt eine Änderung. Die Originaldatei bleibt unverändert. Benötigt werden Node, qpdf und pdftoppm. Für die neuen Reparaturen braucht es zusätzlich lokal installiertes veraPDF. Die Reparatur ist mit Node 20 geprüft und läuft offline ohne npm-Abhängigkeiten.

## Planen, entscheiden, anwenden

Der Ordner braucht `pdf-guide/` und `pdf-last-rules/` daneben, so wie in diesem Repository. Benutzen Sie für den Bericht und den Plan geschützte Ordner: Sie können Text aus der PDF enthalten.

```sh
node pdf-guide/guide.mjs Original.pdf --out bericht
node pdf-repair/plan.mjs Original.pdf --report bericht/report.json --out reparaturplan
node pdf-repair/apply.mjs Original.pdf --plan reparaturplan/plan.json --decisions entscheidungen.json --out Neu.pdf
```

Öffnen Sie vor dem letzten Befehl `reparaturplan/plan.html` von der Festplatte. Tab führt zu den Entscheidungen, Pfeiltasten wechseln innerhalb einer Auswahl, Eingabe oder Leertaste aktiviert den Download. Legen Sie die heruntergeladene Datei `entscheidungen.json` für den letzten Befehl bereit. Wenn Sie PDF-Guide-Entscheide haben, ergänzen Sie beim Planen `--checked guide-entscheidungen.json`. «Stimmt nicht» blendet den Hinweis aus. «Stimmt» und «unklar» sind keine Freigaben.

Auf 18 bekannten langen Dokumenten behebt das Werkzeug 78 von 82 eingebauten Fehlern, auf 14 weiteren bekannten 81 von 84 und auf 12 weiteren bekannten 68 von 72. Auf 10 unbekannten waren es im ersten Anlauf 46 von 70, dazu **3 falsche Reparaturen**. Die [Reparaturgeschichte](GESCHICHTE.md) trennt solche ersten Versuche von späteren Läufen auf bekannten Dateien.

Sie können beliebig viele Änderungen zusammen freigeben. Was sich nicht gemeinsam beweisen lässt, übernimmt `steps.mjs` nacheinander. Jeder Schritt durchläuft alle Nachweise. Scheitert einer, entsteht keine neue PDF.

Seitenmarkierungen ändert das Werkzeug nur, wenn es nicht anders geht. Für diese Reparaturen muss veraPDF installiert sein.

## Was geändert wird

Die Zahlen in den folgenden Tabellen ohne Verweis sind historische Werte. Die aktuelle Zwillingsmatrix für Schritt 3B steht im separaten Prüfbericht.

| Bedingung | Repariert / verweigert im Zwillingstest | Ihre Eingabe | Wann der Plan nichts ändert |
|---|---:|---|---|
| 01-001: Schmuck im Lesetext | Siehe Seitenprüfung | Schmuckart | Stelle, Seitenstrom oder Zuordnung sind nicht eindeutig. |
| 09-001: Falsche Lesereihenfolge | 8 / 0 | Neue Reihenfolge, dann ausdrücklich übernehmen | Keine kurze Gruppe direkter Nachbarn auf derselben Seite oder ein neuer Sprung in den Überschriftenebenen. |
| 11-001: Sprache eines Texts fehlt | 2 / 0 | Sprachcode | Text oder Stelle sind nicht klar abgrenzbar, oder eine Sprache ist bereits hinterlegt. |
| 11-002: Sprache einer Beschreibung fehlt | 2 / 0 | Sprachcode | Keine zugehörige Beschreibung oder eine Sprache ist bereits hinterlegt. |
| 11-003: Sprache der Lesezeichen fehlt | 2 / 0 | Standard-Sprachcode | Keine Lesezeichen oder die Dokumentsprache fehlt nicht. |
| 11-004: Sprache einer Anmerkung fehlt | 2 / 0 | Sprachcode | Anmerkung oder Text sind nicht eindeutig, oder eine Sprache ist bereits hinterlegt. |
| 11-005: Sprache einer Feldbezeichnung fehlt | 2 / 0 | Sprachcode | Feld oder Bezeichnung sind nicht eindeutig, oder eine Sprache ist bereits hinterlegt. |
| 11-006: Dokumentsprache fehlt | 2 / 0 | Standard-Sprachcode | Eine gültige Dokumentsprache ist bereits hinterlegt. |
| 11-007: Falsche Sprache | 4 / 0 | Sprachcode | Stelle nicht eindeutig oder Sprache in nicht getrennt änderbaren Dokumentangaben gespeichert. |
| 13-003: Legende als Absatz | 4 / 0 | Keine Texteingabe | Keine einzelne passende Abbildung oder Tabelle direkt daneben. |
| 13-004: Abbildung ohne Beschreibung | 2 / 0 | Beschreibung | Kein klarer Bildbereich, schon beschrieben oder geteilte Kennzeichnung. |
| 14-001: Überschrift als Absatz | 5 / 0 | Ebene 1 bis 6 | Die Stelle ist kein einfacher Absatz, liegt z. B. in einer Tabelle oder gehört nicht eindeutig zu dieser Seite. |
| 14-003: Überschriftenebene übersprungen | 2 / 0 | Ebene 1 bis 6 | Es liegt kein Ebenensprung vor, oder die Auswahl behebt ihn nicht oder erzeugt einen neuen. |
| 15-001: Zeilenkopf als Datenzelle | 5 / 0 | Keine Texteingabe | Zelle nicht am Zeilenanfang, Tabelle nicht einfach oder Zuordnung bereits vorhanden. |
| 15-002: Spaltenkopf als Datenzelle | 5 / 0 | Keine Texteingabe | Zelle nicht in der obersten Zeile, Tabelle nicht einfach oder Zuordnung bereits vorhanden. |
| 15-003: Tabellenkopf ohne Richtung | 2 / 0 | Zeile, Spalte oder beides | Keine passende Kopfzelle, Zuordnung bereits vorhanden oder komplexe Tabelle. |
| 16-003: Liste als Absätze | 3 / 2 | Keine Texteingabe | Listenzeichen und Text stehen im selben markierten Stück oder die Gruppe lässt sich nicht getrennt umbauen. |
| 18-001: Wiederholte Kopf- oder Fusszeile | Siehe Seitenprüfung | Kopf- oder Fusszeile | Stelle, Seitenstrom oder Zuordnung sind nicht eindeutig. |
| 18-002: Art von Kopf- oder Fusszeile fehlt | Siehe Seitenprüfung | Kopf- oder Fusszeile | Nicht eindeutig abgegrenzt, bereits gekennzeichnet oder mehrfach verwendet. |
| 19-001: Anmerkung nicht gekennzeichnet | 2 / 2 | Keine Texteingabe | Die Anmerkung ist nicht klar abgegrenzt oder hat noch keine eigene Kennung. |
| 19-002: Verweis als gewöhnlicher Text | 4 / 0 | Keine Texteingabe | Kein kurzer, einzeln gekennzeichneter Verweis im Absatz; es wird kein Sprungziel angelegt. |
| 19-003: Fehlende Kennung einer Anmerkung | 2 / 0 | Eindeutige Kennung | Die Kennung fehlt nicht oder das Verzeichnis lässt sich nicht sicher bearbeiten. |
| 19-004: Doppelte Kennung einer Anmerkung | 2 / 0 | Eindeutige Kennung | Kein eindeutiger Konflikt belegbar, Verzeichnis zu komplex oder neue Kennung ebenfalls doppelt. |
| 28-004: Anmerkung ohne Beschreibung | 0 / 2 | Beschreibung | In beiden Korpusfällen gibt es nicht eindeutig zuordenbare markierte Inhalte. |
| 28-005: Feld ohne Bezeichnung | 0 / 2 | Bezeichnung | In beiden Korpusfällen gibt es nicht eindeutig zuordenbare markierte Inhalte. |
| 28-011: Link ohne Beschreibung | 0 / 2 | Beschreibung | Die Korpuslinks haben schon eine Beschreibung, aber keine passende Link-Kennzeichnung. |

### Bisherige Änderungen

| Bedingung | Repariert / verweigert im Zwillingstest | Ihre Eingabe | Wann der Plan nichts ändert |
|---|---:|---|---|
| 01-006: Kennzeichnung passt nicht | 4 / 0 | Keine Texteingabe | Weder eine Liste mit klarer Nummernfolge noch eindeutige oberste Tabellenköpfe. |
| 02-003: Kennzeichnungen verweisen im Kreis | 2 / 0 | Funktion eingeben, wenn eine Kennzeichnung verwendet wird | Mehr als eine beteiligte Kennzeichnung wird verwendet oder der Kreis ist nicht eindeutig. |
| 02-004: Feste Kennzeichnung wird umgedeutet | 2 / 0 | Keine Texteingabe | Keine eindeutig bestimmbare Umdeutung einer festen Kennzeichnung. |
| 06-004: Titel fehlt oder passt nicht | 4 / 0 | Titel | Der Titel ist nicht sicher getrennt speicherbar oder die Eingabe ist nur ein Platzhalter. |
| 16-001: Listennummerierung fehlt | 2 / 0 | Keine Texteingabe | Die sichtbaren Zeichen zeigen keine eindeutige Nummernfolge. |
| 16-002: Listennummerierung ist falsch | 2 / 0 | Keine Texteingabe | Die sichtbaren Zeichen zeigen keine eindeutige Nummernfolge. |
| 17-002: Formel ohne Beschreibung | 2 / 0 | Beschreibung | Die Formel lässt sich nicht klar abgrenzen oder hat schon eine Beschreibung. |

Bei Änderungen an einer einzelnen Stelle bleibt eine eigene Kennzeichnung erhalten, wenn sich die Reparatur durch eine Angabe an dieser Kennzeichnung erledigen lässt. Wenn die Rolle wechseln muss, wird nur dieses Element geändert. Die dokumentweiten Zuordnungen werden dafür nicht umgeschrieben.

Das Werkzeug ändert bei den Seitenreparaturen unsichtbare Markierungen im Seitenstrom, etwa wenn eine Zeile als Schmuck ausserhalb des Lesetexts stehen soll. Die sichtbaren Seitenbefehle, die Schriften, Ton, Filme, Blinkeffekte und Skripte bleiben unangetastet. Das Werkzeug setzt keine PDF/UA-Angabe. Verschlüsselte, unterschriebene und beschädigte PDFs werden abgelehnt. Ein Berichtshinweis allein reicht nicht, um eine Stelle in der PDF zu ändern; der Guide-Bericht hat keinen Fingerabdruck der Datei. Plan und Freigabe sind an die PDF gebunden; die Fingerabdrücke sind keine Unterschriften.

## Prüfen und rückgängig machen

Ohne «übernehmen» entsteht keine Datei. Nach einer Änderung prüft das Werkzeug alle Seiten bei 144 dpi, die gespeicherte Lesestruktur und die lokalen Dateiregeln. Bei Seitenmarkierungen vergleicht es zusätzlich die übrigen Seitenbefehle, kontrolliert die Verknüpfungen der Lesestruktur und verlangt einen Vorher-Nachher-Vergleich mit lokal installiertem veraPDF. Es verweigert die Ausgabe, wenn eine Prüfung fehlt oder fehlschlägt. Erst danach schreibt es `Neu.pdf` und `Neu.pdf.nachweis.md`. Ob eine Formulierung passt und ob die Datei barrierefrei ist, bleibt eine menschliche Prüfung. Zum Rückgängigmachen verwenden Sie das unveränderte Original.

Tests mit den erfundenen Dateien aus dem Repository: `npm run test:pdf` führt die lokalen Tests mit Wegwerfkopien der Generatoren aus. Für einzelne Läufe: `node pdf-repair/step2-test.mjs --corpus=ORDNER --repo=WEGWERFKOPIE`, `node pdf-repair/stress.mjs` oder `node pdf-repair/long-test.mjs --out ERGEBNIS --set long --jobs 2`. Der Generator für `pdf-tests-tags/` schreibt auch bei angegebenem Ausgabepfad seinen lokalen Schlüssel neu; den Korpus deshalb nie im Original-Checkout erzeugen.

Stand 2. Januar 2027, zwei bekannte Fehler: `grid trial 1` schlägt fehl, weil im Dokument 07 zu den Bedingungen 15-005 und 09-004 zwei statt einer Fundstelle gemeldet werden. Die Breitenprüfung (`wide-test.mjs`) fand in 44 bekannten, richtigen Dokumenten mit 2.261 eingebauten Fehlern 2.006 richtige Reparaturen, 254 Ablehnungen und **eine falsche Reparatur**: Listenpunkt (09-005) im zweiten Langsatz, Dokument 13, Seite 3. Dort ändert sich mehr als der Listenpunkt. Beides bestand schon vor dem Aufräumen und ist nicht behoben. Der Test `visual headings` wird übersprungen, weil eine Eingabedatei nie im Repository lag.
