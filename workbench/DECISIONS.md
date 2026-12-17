# Passhöhe Workbench · Entscheidungen und Verlauf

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
| D10 | **Testvorlagen synthetisch und deterministisch.** Erzeugt durch `workbench/fixtures/generate.ts`. | Öffentliches Repository: keine echten Dokumente. |

## Verlauf

- M0: Basis grün (typecheck, 8 Tests, Build). qpdf 12.4.2, veraPDF 1.30.3, Poppler und Chromium sind lokal vorhanden. pypdf ist nicht vorhanden; der Python-Test des alten Beispiels läuft hier nicht.
- Engine: Sperren, Eigenschaften, Strukturbaum, Inhalt, veraPDF, Befunde, Schreiben, Erhalt und Nachprüfung.
- Testlauf mit dem Beispieldokument: 4 Änderungen, 8 von 8 Erhaltungsprüfungen bestanden, 6 Regeln behoben, keine verschlechtert.
