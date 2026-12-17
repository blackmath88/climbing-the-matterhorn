# Passhöhe · PDF-Werkbank

Lokale Open-Source-Werkbank für die Barrierefreiheit von PDF-Dateien. Passhöhe findet Barrieren, schlägt nachvollziehbare Korrekturen vor, schreibt nur, was eine Person freigibt, und prüft jede Kopie unabhängig. Es ist eine Teilprüfung, keine Konformitätsbescheinigung.

## Starten

Voraussetzungen: Node.js 26 (führt TypeScript direkt aus), [qpdf](https://qpdf.sourceforge.io/) 12, [veraPDF](https://verapdf.org/) 1.30 im `PATH` und Poppler (`pdftoppm`). Ohne veraPDF läuft die Analyse weiter, eine Kopie gilt dann aber nie als verifiziert.

```sh
npm install
npm run workbench:build      # Oberfläche nach workbench/dist
npm run workbench            # http://127.0.0.1:8740
```

«Beispiel öffnen» lädt einen frei erfundenen Jahresbericht mit typischen Befunden. Daten liegen in `workbench/.data` (nicht versioniert). Pfade zu Werkzeugen: `PASSHOEHE_QPDF`, `PASSHOEHE_VERAPDF`. Datenordner: `PASSHOEHE_DATA`. Port: `PORT`.

## Ablauf

1. **Öffnen**: PDF wählen oder Beispiel. Nichts verlässt den Rechner.
2. **Analyse**: Die Schritte erscheinen, sobald sie tatsächlich abgeschlossen sind: lesen und sperren, Metadaten, Struktur, Seiteninhalt, veraPDF, Empfehlungen.
3. **Prüfen**: Befunde links nach Reparaturklasse, Seite mit Markierung in der Mitte, Entscheidung rechts. Pro Befund ein passender Vergleich (Fenstertitel, Sprache, Gliederung, Bildausschnitt mit Alternativtext, Lesefolge, Kontrastmessung). «Gewählte Fassung» zeigt, was geschrieben wird; «Vorschau Vorschlag» ist ausdrücklich hypothetisch.
4. **Ergebnis**: Kopie schreiben, Erhalt prüfen, Original und Kopie im selben veraPDF-Lauf prüfen, Änderungen gegenlesen. Download nur bei verifizierter Kopie. Bericht (HTML) und Nachweis (JSON) immer.
5. **Rückfragen**: Fragen an die Quelle, Antworten erfassen (keine Antwort gibt etwas frei), neue Fassung hochladen und vergleichen, Verlauf, Fall exportieren.

## Zustände

Drei unabhängige Achsen (`domain/model.ts`, Effect Schema):

| Achse | Werte |
|---|---|
| Vorschlag | offen · übernommen (an den Digest der Änderung gebunden) · verworfen · Rückfrage offen |
| Befund | erkannt · behoben (nur mit Nachweis) · weiterhin vorhanden · neu · ungeprüft · nicht vergleichbar |
| Dokument | Original · Entwurf · verifizierte Kopie · gesperrt · veröffentlicht und nachgeprüft (nur Modell, siehe Matrix) |

Reparaturklassen: **A** sicher automatisch (Titelanzeige bei eindeutigem Titel), **B** Freigabe nötig (Titel, Sprache, Alternativtext, Überschriftenebene), **C** Hinweis (Kontrast, Lesefolge, PDF/UA-Kennung), **D** Quelle nötig (keine Tags, Schriften, Scans, eigene Tag-Namen, weitere veraPDF-Regeln).

## Aufbau

```
workbench/
  domain/      Schema, Entscheidungen, Zähler (rein, ohne Ein-/Ausgabe)
  engine/      inspect (Sperren, Eigenschaften, Strukturbaum), content (PDF.js), analyse, repair (qpdf),
               xmp, preserve (Erhalt), verapdf, build (Kopie + Nachweis), report, model-adapter (optional)
  server.ts    node:http auf 127.0.0.1, ein Auftrag pro Fall, ein schwerer Auftrag gleichzeitig
  ui/          Vanilla TypeScript mit Vite, Zustand + render(), keine Abhängigkeit von der Engine zur Laufzeit
  fixtures/    synthetische Testvorlagen (generate.ts, deterministisch) und adversarial/ aus dem Review
  tests/       vitest (Domäne, Engine, API) und Browser-Durchlauf mit axe (journey.mjs)
  evidence/    Bildschirmfotos und ein Beispiel: original.pdf, verbessert.pdf, bericht.html, nachweis.json
```

Entscheidungen und Verlauf: [DECISIONS.md](DECISIONS.md).

## Tests

```sh
npm run typecheck
npm run workbench:test       # Domäne, Engine mit qpdf/PDF.js/Poppler/veraPDF, API gegen echten Server
npm run workbench:fixtures   # Testvorlagen neu erzeugen (byte-identisch)
npm run workbench & npm run workbench:journey   # Browser-Durchlauf, Bildschirmfotos, axe
```

## Sicherheit

- PDFs sind nicht vertrauenswürdig. Grenzen: 40 MB, 300 Seiten, PDF.js mit Zeit- und Bildgrenze, Poppler mit fester Pixelgrösse, ein schwerer Auftrag gleichzeitig.
- Gesperrt und unverändert bleiben: verschlüsselte, signierte (auch verschachtelte Signaturfelder), beschädigte, gescannte und Nicht-PDF-Dateien.
- Text aus dem Dokument kann nichts auslösen: Er wird nur angezeigt oder als markierte Daten an ein optionales Modell gegeben. Freigaben entstehen nur durch eine Person.
- Server nur auf 127.0.0.1, Host- und Origin-Prüfung, CSP, keine Telemetrie, keine Schlüssel im Browser.
- KI ist aus. Optional: `PASSHOEHE_AI_ENDPOINT` (OpenAI-kompatibel) und `PASSHOEHE_AI_MODEL`, Schlüssel nur als `PASSHOEHE_AI_KEY` im Serverprozess. Nicht-lokale Dienste nur mit `PASSHOEHE_AI_ALLOW_REMOTE=1`, ohne Weiterleitungen, mit Hinweis und Rückfrage vor dem Senden. Gesendet werden nur Bildlegende und Überschriften, nie das PDF.

## Fähigkeiten

**Umgesetzt** heisst gebaut und durch eigene Tests abgedeckt. **Unabhängig geprüft** heisst zusätzlich vom unabhängigen Review (Codex) mit eigenen Reproduktionen nachgeprüft. Der Stand des letzten Reviews steht im Pull Request.

| Fähigkeit | Stand |
|---|---|
| Sperren: verschlüsselt, signiert, beschädigt, Scan, kein PDF, zu gross | Unabhängig geprüft |
| Fenstertitel anzeigen (A) | Unabhängig geprüft |
| Dokumenttitel setzen, Info und XMP, XMP-Angaben bleiben erhalten (B) | Unabhängig geprüft |
| Dokumentsprache setzen mit Spracherkennung de/fr/it/en (B) | Unabhängig geprüft |
| Überschriftenebene korrigieren (B) | Unabhängig geprüft |
| Alternativtext für Abbildungen, Vorschlag aus der Legende (B) | Unabhängig geprüft |
| Kontrast messen, nur Hinweis, keine Farbänderung (C) | Unabhängig geprüft |
| Lesefolge bei zwei Spalten erkennen, nur Hinweis (C) | Teilweise: einfache Spaltenerkennung, keine Korrektur |
| Freigabe an Digest gebunden, Kopie an geprüfte Freigaben gebunden | Unabhängig geprüft |
| Erhaltungsprüfung: Seiten, Inhaltsströme, Anmerkungen, Formulare, Struktur, Eigenschaften, Text, Darstellung | Unabhängig geprüft; Darstellung bis 60 Seiten |
| Unabhängige Nachprüfung mit veraPDF PDF/UA-1, Original und Kopie im selben Lauf | Unabhängig geprüft |
| Rückfragen, Antworten, neue Fassung, Vergleich, Verlauf, Export | Umgesetzt |
| Optionale KI für Alternativtext-Entwürfe | Teilweise: Adapter und Grenzen getestet, kein Modell im Test angebunden |
| Tabellen, Listen, Formularfelder, Lesezeichen, Artefakte reparieren | Nicht unterstützt (Befund an die Quelle über veraPDF-Regel) |
| Texterkennung für Scans | Nicht unterstützt (bewusst gesperrt) |
| PDF/UA-Kennung setzen | Nicht unterstützt (bewusst, eine Teilprüfung belegt keine Konformität) |
| «Veröffentlicht und nachgeprüft» | Geplant: Zustand im Modell, kein Abruf veröffentlichter Dateien |
| Mehrbenutzerbetrieb, Anmeldung, Rollen | Geplant |
