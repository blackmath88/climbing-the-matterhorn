# PDF-Werkstatt

Eine lokale Webanwendung, die in einer Minute spürbar macht, was ein Vorleseprogramm aus einer PDF-Datei bekommt. Sie hören zuerst ohne Seitenbild zu, decken danach die Seite mit dem roten Lesefaden auf, entscheiden über einzelne Reparaturen und hören den Unterschied direkt im Vergleich.

## Start

Voraussetzungen: Node 24 (auch mit Node 20 geprüft), `qpdf` und `pdftoppm` im Suchpfad. Es werden keine npm-Pakete installiert und kein Build-Schritt benötigt. Die Nachbarordner `pdf-guide/`, `pdf-repair/` und `pdf-last-rules/` müssen im selben Repository liegen.

```sh
node pdf-werkstatt/start.mjs
```

Öffnen Sie danach die im Terminal angezeigte Adresse (`http://127.0.0.1:4173`) im Browser. Ein anderer Port lässt sich über `PORT=4200 node pdf-werkstatt/start.mjs` wählen. Die Anwendung lauscht ausschliesslich auf `127.0.0.1`. Hinter einem privaten HTTPS-Tunnel erlaubt `WERKSTATT_HOST=name:port` genau diese eine zusätzliche Adresse. Dann werden geöffnete PDFs an den Rechner geschickt, auf dem die Werkstatt läuft, und jede Person mit Zugang zum Tunnel kann sie benutzen. Beim Beenden mit `Ctrl+C` werden alle temporären Arbeitsdateien gelöscht.

## Drei erfundene Geschichten

Alle drei Geschichten sind je eine Seite lang, mit dem PDF-Schreiber aus `twins/pdf.mjs` erzeugt (`pdf-werkstatt/examples/build-stories.mjs`) und bringen ihren korrekten Zwilling (`.twin.pdf`) mit:

1. **Notfallplan im Gebäude (Werkgebäude Klingenthal):** Zwei Spalten (Feueralarm und Sturmwarnung) werden quer durcheinander vorgelesen. Im Modus «Zuerst zuhören» widersprechen sich die Anweisungen. Nach dem Aufdecken zeigt der verhedderte rote Faden die Quersprünge und entwirrt sich nach der Reparatur.
2. **Eintrittspreise Hallenbad (Hallenbad Brückenau):** Den drei Preisspalten fehlen die Spaltenköpfe. Beim Vorlesen entsteht eine reine Zahlensuppe ohne Zuordnung.
3. **Schlüsselübergabe Gemeindesaal (Gemeindeverwaltung Schilfau):** Ein Brief verweist für Eingang und Tresor-Code auf einen Lageplan, der als unbeschriebenes Bild gespeichert ist.

## Was PDF-Werkstatt tut

- **Zuerst zuhören:** Jede Geschichte startet ohne Seitenbild. Sie sehen und hören Zeile für Zeile das Vorleseskript mit einer konkreten Frage, ohne Quiz und ohne Punkte. Danach decken Sie die Seite auf. Auch bei eigenen PDFs lässt sich «Ohne Seitenbild hören» im Werkzeugmenü einschalten.
- **Seite und Stimme im Mittelpunkt:** Eine schlanke, immer erreichbare Steuerleiste steuert das Abspielen über alle Seiten eines Dokuments hinweg. Auf grossen Bildschirmen bleibt die ganze Seite im Blick, während das Skript mitläuft. Auf kleinen Bildschirmen bleibt die Seite oben sichtbar, die aktuelle Zeile steht direkt darunter und Hinweise öffnen sich als Sheet.
- **Der rote Lesefaden:** Ruhig von oben nach unten, wenn die Reihenfolge stimmt; sichtbar verspannt und mit deutlichen Pfeilen, wenn die Lesereihenfolge springt. Nach der Reparatur entwirrt sich der Faden vor den Augen (bei reduzierter Bewegung stehen Vorher und Nachher nebeneinander).
- **Verständliche Hinweise:** Zuerst steht, was eine hörende Person erlebt. Fachbegriffe, PDF-Kennzeichnungen und Matterhorn-Nummern warten hinter «Genauer».
- **Vorher und Nachher in einem Satz:** Zuerst erscheint nur die geänderte Stelle mit einem Knopf, der Vorher und Nachher direkt nacheinander abspielt. Der vollständige Vergleich bleibt einen Klick entfernt.
- **Ordner prüfen:** In der Ansicht «Ordner prüfen» lassen sich mehrere PDFs gleichzeitig sichten und einzeln öffnen.

## Unterschied bei Links zwischen Vorleseprogrammen

Wenn eine PDF-Datei bei einem Link sowohl sichtbaren Text im Seiteninhalt als auch eine zusätzliche Beschreibung (`/Contents` an der Link-Anmerkung) enthält, verhalten sich reale Vorleseprogramme unterschiedlich:

- Ist am `/Link`-Tag ein `/Alt`-Text gesetzt, lesen gängige Vorleseprogramme diesen Ersatztext statt des sichtbaren Linktexts vor.
- Stimmen sichtbarer Text und `/Contents` überein, liest PDF-Werkstatt den Text genau einmal vor statt doppelt.
- Unterscheiden sich sichtbarer Text und `/Contents`, geben Programme nicht einheitlich dasselbe aus: NVDA liest je nach Betrachter meist den sichtbaren Linktext (oder ergänzt `/Contents` nur als Zusatz), während VoiceOver und JAWS in Adobe Acrobat je nach Einstellung `/Contents` vorziehen oder zusätzlich ansagen. PDF-Werkstatt liest in diesem Fall den sichtbaren Text vor und legt die abweichende Beschreibung unter «Genauer» offen, statt zu raten oder den Text zu verdoppeln.

## Was PDF-Werkstatt nicht tut

- **Keine Konformitätsbestätigung:** PDF-Werkstatt bestätigt keine Barrierefreiheit und keine Übereinstimmung mit PDF/UA.
- **Kein Netzverkehr:** Es werden keine Modellserver, Cloud-Dienste, fremden Schriften oder Skripte aufgerufen.
- **Keine Veränderung des Seitenbilds:** `pdf-repair/` ändert ausschliesslich die unsichtbare Lesestruktur. Schrift, Seiteninhalt, Farben, Bilder, Ton, Filme und Skripte bleiben unangetastet.
- **Keine Ausführung von PDF-Inhalten:** Text, Titel, Dateinamen und eingebettete Skripte aus PDFs werden ausschliesslich als Daten behandelt.

## Tests

- `node --test pdf-werkstatt/tests/app.test.mjs`: prüft Zugriffsschutz, alle 36 langen Dokumente aus `pdf-tests-long/`, die Link-Ausgabe ohne Verdoppelung sowie alle drei Geschichten gegen ihre korrekten Zwillinge.
- `node --test pdf-werkstatt/tests/browser.test.mjs`: findet selbstständig einen vorhandenen Browser (oder überspringt sauber ohne feste Pfade), führt jede der drei Geschichten per Maus und per Tastatur bis zur reparierten PDF durch, vergleicht das Ergebnis mit dem korrekten Zwilling und prüft alle 36 langen Dokumente bei 390, 820 und 1440 Pixeln auf Überlappung und Überlauf.
