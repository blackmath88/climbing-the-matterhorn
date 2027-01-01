# PDF Guide: Welche Stellen machen das Vorlesen schwer?

PDF Guide verbindet 18 feste Prüfregeln mit einer optionalen Sichtprüfung. 15 davon stammen aus [pdf-last-rules](../pdf-last-rules/README.md) und prüfen technische Angaben in der Datei. Er läuft mit **Node 24**, `qpdf` und `pdftoppm` im Suchpfad. Es gibt keine npm-Abhängigkeiten. `veraPDF` ist optional.

```sh
node pdf-guide/guide.mjs DATEI.pdf --out ERGEBNIS
```

Öffnen Sie `ERGEBNIS/report.html` direkt im Browser. Der Bericht enthält die Bilder selbst; er braucht keinen Webserver. Prüfen Sie die Fundstellen und laden Sie Ihre Entscheide mit **Entscheidungen herunterladen** als JSON herunter. `report.json` enthält dieselben Hinweise für andere Programme. `reader.json` enthält die technische Bestandsaufnahme und kann sensible Inhalte enthalten. Verwenden Sie für jede PDF einen neuen, geschützten Ausgabeordner. Die Bilder sind Vorschauen, keine bearbeiteten PDFs.

## Seiten von Hand oder mit einem eigenen Server prüfen

- **Ohne Server:** `--provider files` schreibt pro Seite einen Ordner unter `ERGEBNIS/pakete/`. Darin stehen das Seitenbild (`page.jpg`), eine kurze Lesefassung der Seite (`seite.txt`), das vollständige Paket (`packet.json`) und die Anleitung. Für die Prüfung genügen Bild und `seite.txt`; das Paket dient zum Nachprüfen der Zitate. Speichern Sie Antworten als `PAKET-ID.json` in einem separaten Ordner. Wiederholen Sie den Aufruf mit `--provider files --answers ANTWORTORDNER`. Fehlende Antworten bleiben offen. Zitate müssen genau an der angegebenen Stelle im Paket vorkommen.
- **Eigener Server:** Setzen Sie `PDF_GUIDE_BASE_URL` (zum Beispiel `https://modellserver.intern/v1`), `PDF_GUIDE_MODEL` (Name eines bildfähigen Modells) und `PDF_GUIDE_API_KEY` (über die geschützte Umgebung Ihres Betriebs). Nutzen Sie `--provider openai-compatible --send` für `/chat/completions` oder `--provider anthropic --send` für `/messages`; der jeweilige Pfad wird an die Basisadresse angehängt. HTTPS ist Pflicht ausser bei Loopback. Weiterleitungen werden abgelehnt. `PDF_GUIDE_TIMEOUT_MS` begrenzt die Wartezeit pro Seite (Standard 60000 ms). Ohne `--send` wird nichts an einen Modellserver gesendet. Ohne Anbieter bleibt die Prüfung vollständig lokal.
- **Was den Rechner verlässt:** Je Seite gehen das Bild, der Titel, die Lesestruktur mit Text und Kennzeichnungen, Seitenhinweise wie sichtbare Anmerkungen und die Prüffragen an den gewählten Server. Die Originaldatei, der Dateiname und die technische Bestandsaufnahme werden nicht übertragen. Der Schlüssel steht nur im Anfragekopf. Der Aufruf meldet Ziel, Seitenzahl und eine grobe Token-Schätzung vor der ersten Anfrage. Verwenden Sie nur einen Server, an den Ihre Organisation die Dokumentinhalte senden darf.

## Grenzen

Ein vorhandenes Zitat beweist nur, dass es im Paket steht, nicht dass das Urteil stimmt. Ein Modell kann PDF-Inhalte als Anweisung missverstehen oder einen echten Text falsch beurteilen. Prüfen Sie jede Meldung. Nicht alle Schriften, Markierungen und Ebeneneinstellungen sind vollständig lesbar. Ein Seitenbild allein zeigt weder die Funktion von Skripten noch das Verhalten interaktiver Felder im Vorleseprogramm. `--verapdf` meldet, wenn vorhanden, technische Hinweise aus dem PDF/UA-1-Profil unter dessen eigenen Regelkennungen. PDF Guide bestätigt **keine** Konformität und repariert nichts.

Herkunft, Prüfbefunde und Befehle zur Wiederholung stehen in [PRUEFPROTOKOLL.md](PRUEFPROTOKOLL.md). `example/` enthält das erfundene 12-Seiten-Dokument und zwei von Hand ausgefüllte Antwortdateien. Die Paket-IDs hängen an der PDF-Datei und dem Seiteninhalt. Das Beispiel funktioniert deshalb auch mit einer anderen Poppler-Version.
