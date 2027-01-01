# PDF-Reparatur: Lesestruktur ändern, Seiten behalten

Das Werkzeug schlägt wenige Änderungen vor, die sich an der vorliegenden Datei begründen lassen. Erst Ihr «übernehmen» erlaubt eine Änderung. Die Originaldatei bleibt unverändert. Benötigt werden Node 24, qpdf und pdftoppm. Das Werkzeug läuft offline ohne npm-Abhängigkeiten.

## Planen, entscheiden, anwenden

Der Ordner braucht `pdf-guide/` und `pdf-last-rules/` daneben, so wie in diesem Repository. Benutzen Sie für den Bericht und den Plan geschützte Ordner: Sie können Text aus der PDF enthalten.

```sh
node pdf-guide/guide.mjs Original.pdf --out bericht
node pdf-repair/plan.mjs Original.pdf --report bericht/report.json --out reparaturplan
node pdf-repair/apply.mjs Original.pdf --plan reparaturplan/plan.json --decisions entscheidungen.json --out Neu.pdf
```

Öffnen Sie vor dem letzten Befehl `reparaturplan/plan.html` von der Festplatte. Tab führt zu den Entscheidungen, Pfeiltasten wechseln innerhalb einer Auswahl, Eingabe oder Leertaste aktiviert den Download. Legen Sie die heruntergeladene Datei `entscheidungen.json` für den letzten Befehl bereit. Die Datei aus dem PDF-Guide-Bericht («stimmt», «stimmt nicht», «unklar») ist keine Freigabe und lässt sich dafür nicht verwenden.

## Was geändert wird

- **02-003:** Entfernt einen Kreis in unbenutzten Zuordnungen. Wenn genau eine beteiligte Kennzeichnung tatsächlich verwendet wird, können Sie ihre Funktion von Hand angeben.
- **02-004:** Entfernt die Umdeutung einer festen Kennzeichnung.
- **16-001 und 16-002:** Hinterlegt bei eindeutig fortlaufenden sichtbaren Zahlen oder Buchstaben die fehlende beziehungsweise falsche Listennummerierung.
- **06-004:** Ersetzt nach Ihrer Eingabe einen einfachen gespeicherten Titel. Wenn in der Datei eine zweite Kopie desselben Titels steht, wird diese mitgeändert.
- **17-002:** Speichert Ihre Beschreibung für eine klar abgegrenzte Formel. Falls sie schon einen Ersatztext hat, ersetzt die Beschreibung diesen.
- **01-006:** Korrigiert runde Aufzählungspunkte als hinterlegte Angabe bei einer tatsächlich nummerierten Liste. Korrigiert ausserdem die obersten Köpfe einer einfachen Tabelle, wenn sie über den Daten stehen, aber fälschlich der eigenen Zeile zugeordnet sind.

Nicht umgesetzt: 01-002, 02-002, 06-002, 09-001, 09-002, 09-003, 11-007, 13-001, 13-003, 14-001, 15-001, 15-002, 16-003, 17-001, 18-001, 18-002, 19-001, 19-002, 19-004 und 28-002. Das Werkzeug setzt keine PDF/UA-Angabe (auch nicht nach Texteingabe), erklärt nichts zur Dekoration und ändert weder Schrift noch Seiteninhalt, Ton, Filme, Blinkeffekte oder Skripte. Verschlüsselte, unterschriebene und beschädigte PDFs werden abgelehnt. Ein Berichtshinweis allein reicht nicht, um eine Stelle in der PDF zu ändern; der Guide-Bericht hat keinen Fingerabdruck der Datei. Plan und Freigabe sind an die PDF gebunden; die Fingerabdrücke sind keine Unterschriften.

## Prüfen und rückgängig machen

Ohne «übernehmen» entsteht keine Datei. Nach einer Änderung prüft das Werkzeug alle Seiten bei 144 dpi, vergleicht Seiteninhalt und gelesenen Text, prüft die gespeicherte Lesestruktur und wiederholt die lokalen Dateiregeln. Erst danach schreibt es `Neu.pdf` und `Neu.pdf.nachweis.md`. Ob eine Formulierung passt und ob die Datei barrierefrei ist, bleibt eine menschliche Prüfung. Zum Rückgängigmachen verwenden Sie das unveränderte Original. Für Tests erstellt `--force-empty` ohne Freigaben nur eine bytegleiche, ebenfalls geprüfte Kopie.

Tests mit den erfundenen Dateien aus dem Repository: `node pdf-repair/test.mjs --stage=final --force-correct --corpus=ORDNER` (mit bereits erzeugten Testdateien, siehe [PRUEFSTAND.md](PRUEFSTAND.md)) und `node pdf-repair/stress.mjs --out pdf-repair/grenzfaelle.json`.
