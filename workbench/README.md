# pdf-check · PDF-Werkbank

Lokale Open-Source-Werkbank für die Barrierefreiheit von PDF-Dateien. pdf-check findet Barrieren, schlägt nachvollziehbare Korrekturen vor, schreibt nur, was eine Person freigibt, und prüft jede Kopie unabhängig. Es ist eine Teilprüfung, keine Konformitätsbescheinigung.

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
3. **Prüfen**: Nach der Analyse öffnet sich direkt die Seite. Oben ein Satz, was zu tun ist (z. B. «4 Vorschläge warten auf Ihre Entscheidung. 3 Stellen prüfen Sie selbst.»), mit Fortschritt und «Alle Stellen». Alle Stellen der Seite sind nummeriert markiert und wählbar; die gewählte trägt ein einzeiliges Etikett mit Vorschlag. Reihenfolge nach Ort: Seite, dann von oben nach unten, danach das ganze Dokument. Die Befundliste ist am Desktop zuerst zu und gliedert nach Ort (Seite 1, Seite 2, Ganzes Dokument), mit Suche, Filter (Alle, Offen, Erledigt, Manuell) und Zählern (Offen, Übernommen, Abgelehnt, Manuell prüfen). In der Mitte die Seite mit Markierung, wo das PDF eine Position liefert, oder die Strukturansicht (Dokumentangaben, Überschriften, Lesereihenfolge, Abbildungen) für Unsichtbares. Rechts die Erklärung: Bisher → Vorschlag, warum, wer betroffen ist, was sich ändert (alle schreibbaren Änderungen sind auf der Seite unsichtbar, das steht dort ausdrücklich), wie sicher, nächster Schritt. Darunter Übernehmen, Bearbeiten, Ablehnen, Zurückstellen, Rückgängig, nächster offener Befund; Tastenkürzel abschaltbar. «Zurückstellen» ist nur eine lokale Merkhilfe im Browser und ändert keinen Zustand. Auf dem Telefon: ganze Breite für die Seite, schwebende Leiste unten, Befundliste und Erklärung als Blätter.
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

## Oberfläche

- `ui/review-model.ts`: reine Regeln für die Prüfansicht (Themen, Prüfstatus, Filter, nächster offener Befund, Erklärungen), getestet in `tests/review-model.test.ts`.
- `ui/primitives.ts`: Material, Toolbar, SegmentedControl, IconButton, Button, StatusIndicator, FindingRow, Comparison, Sheet, Notification.
- **Gestaltung (PX04):** redaktioneller Arbeitsplatz mit Fotografie: beim Öffnen eine gerahmte Bildtafel, in der Prüfung nur eine verschleierte Spur hinter der Seite, beim Ergebnis eine zweite Tafel. Dokument, Erklärung und Listen bleiben deckend; «Flächen: Deckend», «Transparenz reduzieren» und erzwungene Farben blenden die Fotografie aus. Bilder lokal, Herkunft in `ui/photos/PHOTOS.md`.
- **Seitenleiste:** Vorschaubilder aller Seiten mit der Zahl offener Stellen; ein Klick zeigt die Seite und wählt ihre erste Stelle.
- **Manuelle Stellen:** «In Ordnung» oder «Bleibt offen» als lokale Notiz (wie «Zurückstellen»), nie als Nachweis.
- `ui/styles.css`: Gestaltungsgrundlagen als CSS-Variablen, helles und dunkles Erscheinungsbild. Durchscheinende Flächen nur für Navigation, Bedienleisten, Inspektor und Blätter. Deckend bei «Transparenz reduzieren», ohne `backdrop-filter` und auf Wunsch (Darstellung → Flächen: Deckend). Erzwungene Farben, reduzierte Bewegung, Systemschriften, keine externen Schriften.
- `tests/screens.mjs`: Bildschirmfotos in 1440 × 1000, 1280 × 800, 768 × 1024, 390 × 844 und 320 × 700, hell und dunkel (`SCHEME=dark`). Ergebnisse in `evidence/screens/viewports`, Ausgangslage vor der Überarbeitung in `evidence/screens/baseline`.

## Tests

```sh
npm run typecheck
npm run workbench:test       # Domäne, Engine mit qpdf/PDF.js/Poppler/veraPDF, API gegen echten Server
npm run workbench:fixtures   # Testvorlagen neu erzeugen (byte-identisch)
npm run workbench & npm run workbench:journey   # Browser-Durchlauf, Bildschirmfotos, axe
```

## Sicherheit

- PDFs sind nicht vertrauenswürdig. Grenzen: 40 MB, 300 Seiten, Seiteninhalt mit PDF.js in einem Worker mit Frist und Speichergrenze, Bildgrenze 40 Megapixel, Poppler mit fester Pixelgrösse, ein schwerer Auftrag gleichzeitig. Das Lesen der Metadaten mit PDF.js beim Gegenlesen läuft ausserhalb des Workers.
- Gesperrt und unverändert bleiben: verschlüsselte, signierte (auch verschachtelte Signaturfelder), beschädigte, gescannte und Nicht-PDF-Dateien.
- Text aus dem Dokument kann nichts auslösen: Er wird nur angezeigt oder als markierte Daten an ein optionales Modell gegeben. Freigaben entstehen nur durch eine Person.
- Server nur auf 127.0.0.1, Host- und Origin-Prüfung, CSP, keine Telemetrie, keine Schlüssel im Browser.
- KI ist aus. Optional: `PASSHOEHE_AI_ENDPOINT` (OpenAI-kompatibel) und `PASSHOEHE_AI_MODEL`, Schlüssel nur als `PASSHOEHE_AI_KEY` im Serverprozess. Nicht-lokale Dienste nur mit `PASSHOEHE_AI_ALLOW_REMOTE=1`, ohne Weiterleitungen, mit Hinweis und Rückfrage vor dem Senden. Gesendet werden nur Bildlegende und Überschriften, nie das PDF.

## Fähigkeiten

**IMPLEMENTED**: gebaut und durch eigene Tests abgedeckt. **INDEPENDENTLY VERIFIED**: zusätzlich im unabhängigen Review (Codex, vier Runden) mit eigenen Reproduktionen nachgeprüft, nur für die getesteten Fälle. **PARTIAL**: Teil des Ziels erreicht. **UNSUPPORTED**: bewusst nicht enthalten. **PLANNED**: noch nicht gebaut.

| Fähigkeit | Stand | Grenze |
|---|---|---|
| Sperren: verschlüsselt, signiert (auch verschachtelte Felder), beschädigt, kein PDF, zu gross | INDEPENDENTLY VERIFIED | Signaturen werden nicht kryptografisch geprüft |
| Scans sperren: in den getesteten Formen (ganzseitig, gekachelt, Inline-Bild, übergrosses Bild) und jedes Dokument mit weniger als 5 Zeichen Text | INDEPENDENTLY VERIFIED | Erkennung nur der erkannten Fälle; gemischte Dokumente: einzelne Bildseiten nur als Befund |
| Fenstertitel anzeigen (A) | INDEPENDENTLY VERIFIED | |
| Dokumenttitel setzen, Info und XMP (B) | IMPLEMENTED | Einsprachige Titel unabhängig geprüft; Schutz mehrsprachiger Titel nach der letzten Review-Runde nachgebessert und nur durch eigene Tests belegt |
| Dokumentsprache setzen, Erkennung de/fr/it/en (B) | INDEPENDENTLY VERIFIED | Nur Dokumentebene, keine Sprachwechsel im Text |
| Überschriftenebene korrigieren (B) | INDEPENDENTLY VERIFIED | Urteil pro Stelle; geteilte Regeln ohne eindeutige Zuordnung bleiben ungeprüft |
| Alternativtext für Abbildungen, Vorschlag aus der Legende (B) | INDEPENDENTLY VERIFIED | Inhaltliche Richtigkeit prüft eine Person |
| Kontrast messen, nur Hinweis, keine Farbänderung (C) | INDEPENDENTLY VERIFIED | Hintergrund nur Fläche oder Weiss; über Bildern unsicher |
| Lesefolge bei zwei Spalten erkennen (C) | PARTIAL | Einfache Spaltenerkennung, keine Korrektur |
| Freigabe an Digest gebunden, Kopie an geprüfte Freigaben gebunden, Konflikte sichtbar | INDEPENDENTLY VERIFIED | Einzelplatz |
| Erhaltungsprüfung (Seiten, Inhaltsströme, Anmerkungen, Formulare, Struktur, Eigenschaften, Text, Darstellung) | INDEPENDENTLY VERIFIED | XMP-Vergleich nur IMPLEMENTED (siehe Titel); Anmerkungen nach Typ/Position/Ziel, Formulare nach Name/Typ der obersten Ebene, Darstellung bis 60 Seiten |
| Nachprüfung mit veraPDF PDF/UA-1, Original und Kopie im selben Lauf, strenge Berichtsprüfung | INDEPENDENTLY VERIFIED | Teilprüfung, keine Konformitätsaussage |
| Teilweise geschriebene Freigaben führen zu Entwurf, nie zu verifizierter Kopie | IMPLEMENTED | |
| Rückfragen, Antworten, neue Fassung, Vergleich, Verlauf, Export | IMPLEMENTED | Kein Versand von Rückfragen, nur lokal erfasst |
| Optionale KI für Alternativtext-Entwürfe | PARTIAL | Adapter, Grenzen und Weiterleitungsschutz getestet; kein Modell im Test angebunden |
| Grenzen für unbekannte PDFs | PARTIAL | Seiteninhalt (PDF.js) im Worker mit Frist und Speichergrenze; Metadaten-Lesen, qpdf, veraPDF, Poppler nur mit Zeitlimit |
| Tabellen, Listen, Formularfelder, Lesezeichen, Artefakte reparieren | UNSUPPORTED | Befund an die Quelle |
| Texterkennung für Scans | UNSUPPORTED | Bewusst gesperrt |
| PDF/UA-Kennung setzen | UNSUPPORTED | Eine Teilprüfung belegt keine Konformität |
| «Veröffentlicht und nachgeprüft» | PLANNED | Zustand im Modell, kein Abruf veröffentlichter Dateien |
| Mehrbenutzerbetrieb, Anmeldung, Rollen, Stapelverarbeitung | PLANNED | |
