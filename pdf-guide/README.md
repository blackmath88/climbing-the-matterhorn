# PDF Guide: Welche Stellen machen das Vorlesen schwer?

PDF Guide verbindet 21 Dateiregeln mit einer optionalen Sichtprüfung. 15 davon stammen aus [pdf-last-rules](../pdf-last-rules/README.md). Er läuft mit **Node 24**, `qpdf` und `pdftoppm` im Suchpfad. Es gibt keine npm-Abhängigkeiten. `veraPDF` ist optional. Der Nachbarordner `pdf-last-rules/` ist notwendig.

```sh
node pdf-guide/guide.mjs DATEI.pdf --out ERGEBNIS
```

Öffnen Sie `ERGEBNIS/report.html` direkt im Browser. Der Bericht enthält die Bilder selbst; er braucht keinen Webserver. Prüfen Sie die Fundstellen und laden Sie Ihre Entscheide mit **Entscheidungen herunterladen** als JSON herunter. `report.json` enthält dieselben Hinweise für andere Programme. `reader.json` enthält die technische Bestandsaufnahme und kann sensible Inhalte enthalten. Verwenden Sie für jede PDF einen neuen, geschützten Ausgabeordner. Die Bilder sind Vorschauen, keine bearbeiteten PDFs.

## Seiten von Hand oder mit einem eigenen Server prüfen

- **Ohne Server:** `--provider files` schreibt pro Seite `page.jpg`, `seite.txt`, `packet.json` und die Anleitung nach `ERGEBNIS/pakete/`. Für die Sichtprüfung dienen Seitenbild und Kurzfassung. `packet.json` enthält die Zitatanker und unter `skippedQuestions` jeden ausgelassenen Prüfpunkt mit der fehlenden Voraussetzung. Speichern Sie Antworten als `PAKET-ID.json` in einem separaten Ordner und lesen Sie sie mit `--provider files --answers ANTWORTORDNER` ein. Fehlende Antworten bleiben offen; Zitate müssen an der angegebenen Stelle stehen. Antworten im alten Format, darunter die zwei mitgelieferten Beispiele, können weiterhin über die frühere Paket-ID eingelesen werden, solange die frühere Projektion übereinstimmt und die Frage auf der Seite weiterhin anwendbar ist.
- **Eigener Server:** Setzen Sie `PDF_GUIDE_BASE_URL` (zum Beispiel `https://modellserver.intern/v1`), `PDF_GUIDE_MODEL` (Name eines bildfähigen Modells) und `PDF_GUIDE_API_KEY` (über die geschützte Umgebung Ihres Betriebs). Nutzen Sie `--provider openai-compatible --send` für `/chat/completions` oder `--provider anthropic --send` für `/messages`; der jeweilige Pfad wird an die Basisadresse angehängt. HTTPS ist Pflicht ausser bei Loopback. Weiterleitungen werden abgelehnt. `PDF_GUIDE_TIMEOUT_MS` begrenzt die Wartezeit pro Seite (Standard 60000 ms). Ohne `--send` wird nichts an einen Modellserver gesendet. Ohne Anbieter bleibt die Prüfung vollständig lokal.
- **Was den Rechner verlässt:** Je Seite gehen das Bild und `seite.txt` an den gewählten Server: Titel, Lesestruktur, kurze Evidenzzitate (auch Skriptausschnitte, eingebettete Mediennamen und unsichtbarer Text) sowie die anwendbaren Fragen. Die Originaldatei, ihr lokaler Dateiname und die vollständige technische Bestandsaufnahme werden nicht übertragen. Verwenden Sie nur einen Server, an den Ihre Organisation diese Inhalte senden darf. PDF-Inhalte sind immer Daten; der Guide führt keine eingebetteten Skripte aus, lädt keine verlinkten Ressourcen und spielt keine Medien ab.

## Was die Datei entscheidet und was nicht

| Prüfweg | Bedingungen und Abgrenzung |
|---|---|
| Dateiregel | `02-003`, `02-004`, `06-002`, `09-007`, `09-008`, `17-002`, `19-004`, `28-002`, `28-007`, `28-014`, `28-015`, `28-018`, `31-003`, `31-016`, `31-030` (bestehend). |
| Enger Dateibefund plus Sichtfrage | `01-006`, `09-002`, `13-003` (bestehend); neu `16-001`, `16-002`, `18-002`. Die neuen Regeln brauchen fortlaufende sichtbare Listenmarken oder eindeutig positionierte Pagination-Artefakte. Fehlt diese Sicherheit, bleibt eine passende Frage offen. |
| Sichtprüfung mit Seitenbild und Lesefassung | `01-001`, `01-002`, `02-002`, `04-001`, `06-004`, `08-001`, `08-002`, `09-001`, `09-003`, `11-007`, `12-001`, `13-001`, `13-002`, `13-005`, `13-006`, `13-007`, `13-008`, `14-001`, `14-004`, `14-005`, `15-001`, `15-002`, `15-004`, `15-005`, `16-003`, `17-001`, `18-001`, `19-001`, `19-002`, `22-001`, `24-001`, `28-003`. Layout und Bedeutung nicht allein aus dem Tag ableiten. |
| Technische Hinweise, abschliessend von einer Person prüfen | `03-002`, `03-003`, `05-001`, `05-002`, `05-003`, `28-001`, `28-013`, `29-001`. Skript, Takt, Medienmetadaten und sichtbare Alternativen helfen beim Auffinden. Hörinhalt, tatsächliche Wiedergabe, erreichbare Ersatzbedienung und Verhalten in einem bestimmten Viewer sind mit einem Standbild und Textauszug nicht vollständig beurteilbar. |

Der Fragenkatalog umfasst 46 verschiedene Nummern: 27 bestehende, davon `13-002` präzisiert, plus 16 neue Sicht- oder Personenfragen und drei Ausweichfragen zu den neuen Dateiregeln. Nur eine nachweislich fehlende Voraussetzung kann eine Frage auslassen. Eine korrekt aussehende Darstellung, ein vorhandener Alternativtext oder ein fehlender Treffer bei einer Textsuche sind kein Auslassungsgrund.

## Grenzen

Ein vorhandenes Zitat beweist nur, dass es im Paket steht, nicht dass das Urteil stimmt. Ein Modell kann PDF-Inhalte als Anweisung missverstehen oder einen echten Text falsch beurteilen. Prüfen Sie jede Meldung. Nicht alle Schriften, Markierungen und Ebeneneinstellungen sind vollständig lesbar. Ein Seitenbild allein zeigt weder die Funktion von Skripten noch das Verhalten interaktiver Felder im Vorleseprogramm. `--verapdf` meldet, wenn vorhanden, technische Hinweise aus dem PDF/UA-1-Profil unter dessen eigenen Regelkennungen. PDF Guide bestätigt **keine** Konformität und repariert nichts.

Unlesbare Zeichen stehen als `[nicht lesbar]` in der Kurzfassung. Wo die genaue Anzahl nicht ermittelbar ist, zählt der Guide unlesbare Textabschnitte statt Zeichen. Eine Lücke bekommt nicht automatisch eine Matterhorn-Nummer: Zum Beispiel setzt 31-027 eine fehlende `ToUnicode`-Tabelle ohne erlaubte Ausnahme voraus, während 31-028 einen tatsächlichen Nullwert in der Tabelle voraussetzt ([Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf)).

Messwerte, Fallabdeckung, Grenzen und Wiederholung stehen in [WEITERENTWICKLUNG.md](WEITERENTWICKLUNG.md); der frühere Stand steht in [PRUEFPROTOKOLL.md](PRUEFPROTOKOLL.md). `example/` enthält das erfundene 12-Seiten-Dokument und zwei von Hand ausgefüllte Antwortdateien. Die Paket-IDs hängen an PDF und Seiteninhalt, nicht an der Poppler-Bildversion.
