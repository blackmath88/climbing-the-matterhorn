# pdf-check Workbench · Entscheidungen und Verlauf

Mission vom 17. Dezember 2026 auf Branch `feat/passhoehe-workbench` (Basis `5ab8658`). Lead: Opus. Unabhängige Prüfung: Codex gpt-6.3-astra.

## Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| D1 | **Engine, Domäne und UI in `workbench/`.** Die Engine läuft in Node 26 als TypeScript ohne Build. Die UI wird mit Vite gebaut. | ROADMAP §4 verlangt, die Dokumentlogik unabhängig von der Darstellung zu halten. Ein Foldkit-Port der UI bleibt später möglich. Die Foldkit-Startseite in `src/` bleibt unverändert. |
| D2 | **Domäne mit Effect Schema.** `TaggedUnion` für Vorschlag, Befund und Dokument, je unabhängig. | Unmögliche Zustände sollen nicht darstellbar sein, und Grenzen werden validiert (`decodeCase`). |
| D3 | **Freigabe an den Änderungs-Digest gebunden.** `Accepted.digest` muss `opDigest(op)` entsprechen. | Eine Bearbeitung macht eine frühere Freigabe ohne Sonderfall ungültig. |
| D4 | **Werkzeuge: qpdf 12 schreibt und liest, PDF.js 4.10 liest Text und Struktur, veraPDF 1.30 prüft, Poppler vergleicht die Darstellung.** | Alle sind Open Source und lokal ausführbar. Code aus dem privaten Repository accessibility-red-team wurde nicht übernommen. Dort bewährte Abläufe (Sperren vor dem Schreiben, Nachprüfung im selben Lauf) sind neu implementiert. |
| D5 | **Schreiben nur über `qpdf --update-from-json`.** Ersetzt werden ausschliesslich Katalog, Dokumentinfo, XMP-Strom oder einzelne Strukturelemente. Dazu `--decode-level=none` und `--deterministic-id`. | Seiteninhalt, Schriften, Bilder, Anmerkungen und Formulare bleiben byte-identisch. Kein Rastern, kein Neuaufbau aus Text. |
| D6 | **«Behoben» nur mit Nachweis.** Nachweis ist entweder eine veraPDF-Regel, die im Original im selben Lauf verletzt ist und in der Kopie nicht mehr, oder das Gegenlesen mit PDF.js bei Änderungen ohne Regel. | Eine Zustimmung ist kein Nachweis. |
| D7 | **Kontrast nur als Hinweis.** Messung gegen eine Fläche unter dem Text oder den weissen Seitenhintergrund. Keine Farbänderung. | Mission und ROADMAP verlangen das. Logos und Gestaltung bleiben Sache der Quelle. |
| D8 | **PDF/UA-Kennung wird nie gesetzt.** Regel 5-1 wird bei neu angelegten XMP-Metadaten als «neu sichtbar» geführt, nicht als Verschlechterung. | Eine Teilprüfung belegt keine Konformität. veraPDF prüft 5-1 erst, wenn XMP vorhanden ist. |
| D9 | **Signaturen werden konservativ gesperrt.** Signaturfelder, `SigFlags`, `/Perms` oder ein `/Sig`-Objekt führen zur Sperre. Signaturen werden nicht kryptografisch geprüft. | Jede Änderung würde eine Signatur brechen. |
| D11 | **Freigabe und Kopie an das Gesehene gebunden.** Übernehmen sendet den Digest der angezeigten Änderung, «Kopie erstellen» die Fassung und die Liste der Freigaben. Weicht das Gespeicherte ab, antwortet der Server mit 409. | Eine in einem zweiten Fenster geänderte Fassung darf nicht ungesehen freigegeben oder geschrieben werden. |
| D12 | **XMP nur namensraumbewusst ändern.** Nur dc:title wird ersetzt oder ergänzt; ist das Paket nicht eindeutig gebaut, wird der Titel nicht geschrieben. Die Erhaltungsprüfung vergleicht alle XMP-Angaben. | Rechte- und Herkunftsangaben in XMP dürfen nicht verloren gehen. |
| D13 | **Geteilte Regeln werden nicht einer Stelle zugeschrieben.** Sinkt eine Regel, die mehrere Befunde betrifft, nur teilweise, gelten die betroffenen Befunde als ungeprüft. | veraPDF meldet Summen pro Regel, keine Zuordnung zur einzelnen Stelle. |
| D14 | **Nur ein schwerer Auftrag gleichzeitig, mit Grenzen.** Analyse und Kopie laufen nacheinander; PDF.js mit Zeit- und Bildgrössengrenze, Poppler mit fester Pixelgrösse. Jeder Zugriff, auch lesend, braucht den Loopback-Host. | Unbekannte PDFs sind nicht vertrauenswürdig. Schutz vor DNS-Rebinding. |
| D10 | **Testvorlagen synthetisch und deterministisch.** Erzeugt durch `workbench/fixtures/generate.ts`. | Öffentliches Repository: keine echten Dokumente. |

## Verlauf

- M0: Basis grün (typecheck, 8 Tests, Build). qpdf 12.4.2, veraPDF 1.30.3, Poppler und Chromium sind lokal vorhanden. pypdf ist nicht vorhanden; der Python-Test des alten Beispiels läuft hier nicht.
- Engine: Sperren, Eigenschaften, Strukturbaum, Inhalt, veraPDF, Befunde, Schreiben, Erhalt und Nachprüfung.
- Testlauf mit dem Beispieldokument: 4 Änderungen, 8 von 8 Erhaltungsprüfungen bestanden, 6 Regeln behoben, keine verschlechtert.
- M1: Werkbank-Oberfläche A–E, lokaler Server, Browser-Durchlauf mit axe. Automatische Kontrastkorrektur im alten Beispiel entfernt.
- Codex-Gate 1+2: REJECT mit 10 P0 und 7 P1 (doppelte Befund-IDs, ungesehene Freigabe, XMP-Verlust, unvollständiger veraPDF-Bericht, Gegenlesen ohne Ziel, gekachelter Scan, verschachtelte Signatur, einzelne Inhaltsströme, Weiterleitung beim Modell, Host-Prüfung bei GET; Teilverbesserung geteilter Regeln, Grenzen, UI-Zustände, Fokus). Alle behoben, Reproduktionen als `fixtures/adversarial/` mit Tests.
- Codex-Retest 1: 14 von 19 behoben, 5 teilweise, 2 neue P0 (übergrosses Bild verschwand stillschweigend, XMP mit ungebundenem Präfix) und 1 neuer P1 (Konflikte nicht angezeigt). Behoben: Bilder werden aus der Datei gezählt und über dem Budget gesperrt; eingefügte XMP-Elemente binden ihren Namensraum selbst, das Ergebnis wird neu geparst; veraPDF-Batch muss jede Datei als erfolgreichen Auftrag ausweisen; Überschriften werden pro Position mit eigener Strukturanalyse der Kopie beurteilt, neue Sprünge als «neu» gemeldet; PDF.js läuft in einem Worker mit harter Frist und Speichergrenze; Konflikte als 409 vor dem Fortschrittsstrom und sichtbar in Prüfen und Ergebnis.
- Codex-Retest 2: Freigabe-, Build-Konflikte und Überschriften behoben bestätigt. Offen waren Inline-Scans, XML-Steuerzeichen im Titel und veraPDF-Berichte ohne Zähler. Behoben: Inline-Bilder werden gezählt, Dokumente ganz ohne Text immer gesperrt; Steuerzeichen werden abgewiesen und XMP strenger geparst; alle veraPDF-Zähler müssen nichtnegative ganze Zahlen sein.
- Codex-Abnahme (Retest 3): Inline-Scans, Steuerzeichen und veraPDF-Zähler bestätigt behoben. Neu: mehrsprachige XMP-Titel und teilweise geschriebene Freigaben. Behoben: mehrsprachige Titel werden nicht geändert und Übersetzungen verglichen; übersprungene Freigaben führen zu Entwurf und erscheinen in Bericht und Oberfläche; numerische Zeichenreferenzen streng geprüft; Beispielnachweis neu erzeugt.
- Codex-Abnahme 2: teilweise Freigaben bestätigt behoben; mehrsprachiger Titel mit Standard-Namensraum war noch offen. Behoben mit namensraumbewusster Zählung der Titel-Alternativen (auch leere) in Schreiber und Erhaltungsprüfung. Nicht mehr unabhängig nachgeprüft; Matrix entsprechend.
