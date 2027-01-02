# PDF-Werkstatt

Eine lokale Webanwendung, die zeigt und hörbar macht, was ein Vorleseprogramm aus einer PDF-Datei bekommt — und mit der Sie einzelne Strukturfehler gezielt prüfen, entscheiden und direkt nachhören können.

## Start

Voraussetzungen: Node 24 (auch mit Node 20 geprüft), `qpdf` und `pdftoppm` im Suchpfad. Es werden keine npm-Pakete installiert und kein Build-Schritt benötigt. Die Nachbarordner `pdf-guide/`, `pdf-repair/` und `pdf-last-rules/` müssen im selben Repository liegen.

```sh
node pdf-werkstatt/start.mjs
```

Öffnen Sie danach die im Terminal angezeigte Adresse (`http://127.0.0.1:4173`) im Browser. Ein anderer Port lässt sich über `PORT=4200 node pdf-werkstatt/start.mjs` wählen. Die Anwendung lauscht ausschliesslich auf `127.0.0.1`. Hinter einem privaten HTTPS-Tunnel erlaubt `WERKSTATT_HOST=name:port` genau diese eine zusätzliche Adresse. Dann werden geöffnete PDFs an den Rechner geschickt, auf dem die Werkstatt läuft, und jede Person mit Zugang zum Tunnel kann sie benutzen. Beim Beenden mit `Ctrl+C` werden alle temporären Arbeitsdateien gelöscht.

## Was PDF-Werkstatt tut

- **Ankommen:** Ziehen Sie eine PDF-Datei auf den Arbeitstisch oder öffnen Sie eines der drei mitgelieferten erfundenen Beispiele. Alles bleibt auf diesem Rechner.
- **Zuhören:** Links sehen Sie das Seitenbild mit dem Lesefaden, rechts das fortlaufende Vorleseskript in der exakt gespeicherten Lesereihenfolge (`pdf-guide/reader.mjs`). Sie können abspielen, pausieren, schrittweise vorgehen und auf Wunsch die Browser-Stimme in der Sprache des jeweiligen Abschnitts zuschalten. Ohne Ton funktioniert die Anwendung als bewegtes Skript genauso gut.
- **Tabellen erkunden:** In Tabellen können Sie Zelle für Zelle mit Maus oder Pfeiltasten wandern und sehen sowie hören, welche Spalten- und Zeilenköpfe zugeordnet sind — oder wo eine Verbindung fehlt.
- **Finden:** Hinweise aus den lokalen Dateiregeln von `pdf-guide/` und optional aus einer geladenen `report.json` erscheinen direkt an der betroffenen Stelle im Skript und auf dem Seitenbild. Zuerst steht, was eine hörende Person erlebt, danach was fehlt; die Matterhorn-Nummer steht klein am Schluss. Dateibelege und Prüffragen sind klar getrennt.
- **Entscheiden:** Wo `pdf-repair/` eine sichere Reparatur anbietet, sehen Sie eine einfache Frage, das nötige Eingabefeld sowie Vorher und Nachher zum Anhören. Nichts ist vorausgewählt. Wo das Werkzeug ablehnt, nennt es den Grund und erklärt, was im Ausgangsprogramm zu tun ist.
- **Den Unterschied hören:** Nach «übernehmen» wird eine neue Datei neben dem Original geschrieben; das Original wird nie überschrieben. Beide Fassungen stehen nebeneinander mit einem Abspielknopf, der zwischen Vorher und Nachher wechselt, samt Nachweis (144-dpi-Bildpunktvergleich) und Download für PDF, Entscheidungen und Nachweis.
- **Ordner prüfen:** In der zweiten Ansicht können Sie mehrere PDFs gleichzeitig sichten und einzelne Dateien direkt in der Werkstatt öffnen.

## Was PDF-Werkstatt nicht tut

- **Keine Konformitätsbestätigung:** PDF-Werkstatt bestätigt keine Barrierefreiheit und keine Übereinstimmung mit PDF/UA.
- **Kein Netzverkehr:** Es werden keine Modellserver, Cloud-Dienste, fremden Schriften oder Skripte aufgerufen.
- **Keine Veränderung des Seitenbilds:** `pdf-repair/` ändert ausschliesslich die unsichtbare Lesestruktur. Schrift, Seiteninhalt, Farben, Bilder, Ton, Filme und Skripte bleiben unangetastet.
- **Keine vollständige Reparatur aller Fehler:** Verschlüsselte, unterschriebene oder beschädigte PDFs sowie komplexe Tabellen, unmarkierte Dekorationen oder Schriftfehler werden nicht repariert, sondern zur Bearbeitung im Ausgangsprogramm ausgewiesen.
- **Keine Ausführung von PDF-Inhalten:** Text, Titel, Dateinamen und eingebettete Skripte aus PDFs werden ausschliesslich als Daten behandelt.

## Test

`node --test pdf-werkstatt/tests/app.test.mjs` öffnet alle 36 langen Dokumente, vergleicht jede Seite mit der Lesereihenfolge des Prüfers und testet den Schutz vor fremden Anfragen.
