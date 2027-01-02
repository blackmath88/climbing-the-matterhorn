# pdf-tests-long4: 12 more long documents, each in a correct and a flawed version

This was the third secret exam of 2 January 2027, then called `pdf-exam-long4`. It is public since the tools were examined with it, so it proves nothing new about tools that have seen it. Results: [docs/TEST-COVERAGE.md](../docs/TEST-COVERAGE.md).

A self-contained PDF/UA-1 (Matterhorn Protocol 1.1) examination suite with **12 long, realistic documents** (5 to 7 pages each, 24 PDFs total: one conforming version and one flawed version per document) in German, French, Italian, and English.

Each flawed document contains **6 non-overlapping mistakes** (**72 mistakes total** across **59 distinct Matterhorn Protocol 1.1 conditions**, split **37 `file`** and **35 `picture and tags`**). Every correct/flawed pair is **pixel-identical** across all pages, every correct version passes **veraPDF 1.28.2** (`-f ua1`), and two runs of `generate.mjs` produce byte-for-byte identical files.

## Quick Start

Requires Node 20 or Node 24 with zero npm dependencies and no network access:

```bash
node generate.mjs OUTDIR
```

This writes `OUTDIR/documents/<id>.pdf` (24 PDFs with deterministic random-looking hex IDs) and `OUTDIR/key.json`.

To run the full verification suite (determinism, `qpdf --check`, unpacked spoiler scan, veraPDF PDF/UA-1 validation, pixel-identity via `pdftoppm`, schema & threshold checks, and cross-document uniqueness):

```bash
node tests/verify.mjs
```

Set `VERAPDF_BIN=/path/to/verapdf` if veraPDF is not installed at `/tmp/tools/run-verapdf.sh`.

## Document Catalogue

| ID | Language | Pages | Genre & Title | PDF Writing Variations (in both versions) |
|---|---|---|---|---|
| `doc01` | `de-CH` | 6 | Tax guide with worked examples — *Wegleitung zur Einkommenssteuer der Gemeinde Falkenried 2026* | Object streams (`/ObjStm` + `/XRef`), `/MCR`, custom `/RoleMap`, unused ParentTree key trap, bold non-heading trap, simple table without row headers trap |
| `doc02` | `en-GB` | 5 | Job advert — *Senior Hydrology Technician — Northmoor Water Authority* | Hierarchical `/ParentTree` (`/Kids`), multiple content streams per page, inherited `/Resources`, split text pieces, Form XObject, bullet inside same `BT..ET` trap, decoration between paragraph lines trap |
| `doc03` | `fr-CH` | 6 | Voting booklet — *Brochure explicative pour la votation communale de Montclair — 18 octobre 2026* | Object streams, multiple streams per page, custom `/RoleMap`, TOC, merged-cell financing table & matching bar chart |
| `doc04` | `de-CH` | 6 | Waste calendar — *Abfall- und Recyclingkalender 2027 — Bezirk Lindenbach* | Hierarchical `/ParentTree`, `/MCR`, split text pieces, nested Form XObjects (`FmBayBadge` inside `FmDepotPlan`), non-interactive print fields |
| `doc05` | `it-CH` | 6 | Swimming course programme & enrolment form — *Programma corsi di nuoto e modulo d'iscrizione — Piscina Comunale Valverde* | Inherited `/Resources`, object streams, custom `/RoleMap`, interactive AcroForm fields with appearance streams |
| `doc06` | `en-GB` | 7 | Noise study with measured curves — *Environmental Acoustic Survey — Eastbridge Bypass Corridor* | Multiple streams per page, hierarchical `/ParentTree`, `/MCR`, split text pieces, diurnal & octave-band vector curves matching tables |
| `doc07` | `de-CH` | 5 | Nursing-home cookbook — *Saisonale Rezeptsammlung für die Seniorenresidenz Sonnenhalde* | Object streams, inherited `/Resources`, custom `/RoleMap`, Liberation Serif layout, merged allergen/nutrition matrix |
| `doc08` | `fr-CH` | 7 | Residential lease — *Contrat de bail à loyer pour locaux d'habitation — Régie des Tilleuls* | Hierarchical `/ParentTree`, `/MCR`, multiple streams per page, embedded file attachment, decoration between lines trap |
| `doc09` | `it-CH` | 6 | Hiking map with legend — *Carta escursionistica e guida ai sentieri — Valle del Torrente Chiaro* | Object streams, split text pieces, `/MCR`, custom `/RoleMap`, vector topographic map, elevation profile matching table, `/Text` annotation |
| `doc10` | `en-GB` | 7 | Grant application form — *Community Heritage & Craft Micro-Grant Application — Alderton Civic Trust* | Hierarchical `/ParentTree`, inherited `/Resources`, multiple streams per page, multi-page interactive AcroForm |
| `doc11` | `fr-CH` | 5 | Parents' evening programme — *Soirée des parents d'élèves — Collège de la Rive, Année 2026–2027* | Object streams, multiple streams per page, custom `/RoleMap`, interactive RSVP fields |
| `doc12` | `it-CH` | 6 | Fire inspection report with photo-drawings — *Rapporto d'ispezione antincendio — Edificio Artigianale Corte Nuova* | Hierarchical `/ParentTree`, `/MCR`, inherited `/Resources`, split text pieces, architectural & elevation vector drawings |

## Bundled Fonts and Licences

Free system fonts from the Liberation and DejaVu families are bundled in `fonts/` together with their full licence texts (`LICENCE-Liberation.txt`, `LICENCE-DejaVu.txt`). All fonts are embedded as Type 0 CIDFontType2 fonts with exact `hmtx` glyph widths and `/ToUnicode` CMaps.

## Visual & Tag-Tree Review Log (Issues Found and Fixed)

Every page of all 12 documents (72 pages total) was rendered with `pdftoppm` and inspected visually, and every correct version's structure tree was audited against Matterhorn Protocol 1.1:

1. **`doc01` page 4 formula overflow:** The taxable-income formula originally overflowed the right edge of its shaded box and page margin. Added automatic font-size fitting in `addFormula()` so formulas always stay cleanly inside their frame.
2. **`doc01` page 5 & `doc02` page 3 figure caption and post-table spacing:** Captions sat too close to chart bottom borders and body paragraphs sat too close to table bottom rules. Increased post-figure and post-table vertical offsets in `lib/layout.mjs`.
3. **`doc01` page 5 Figure 1 Alt text contradiction:** Sceptical tag-tree review caught `"fünf Einkommensstufen"` in the German Alt text when the chart actually plots six tiers (`30k` to `150k`). Corrected to `"sechs Einkommensstufen"`.
4. **`doc01` `15-003` placement:** Initially placed `15-003` on Table 1 (which uses `/Headers` and `/ID`s). Because Matterhorn `15-003` applies to tables *not* organized with `Headers`/`ID`s, moved `15-003` to Table 2 (`"Betrag (CHF)"`), which uses `/Scope` without `Headers`/`ID`s.
5. **`doc02` page 3 map labels & Alt text:** River gauging labels (`G1`, `G2`, `G3`) slightly touched the river line, and the Alt text mentioned an undrawn telemetry relay tower. Offset the labels above the river line and updated the Alt text to match the drawn elements exactly.
6. **`doc04` page 6 & `doc05` page 6 field spacing:** Print-field boxes in `doc04` overlapped by 2 pt vertically, and the footer note under the final form field in `doc05` was too tight. Added vertical padding in `addPrintField()` and `addFormField()`.
7. **`doc08` page 3 pixel-identity mismatch (`01-003`):** The initial `artifactInsideTag` flaw painted a decorative rule only in the flawed version. Aligned the correct version to draw the exact same rule via `decorationBetweenLines: true` (closed/reopened `/P` MCIDs), achieving 100% pixel identity.
8. **`doc09` page 3 (`18-002`) & page 5 (`/Text` annotation overlap):** Bare `/Artifact BDC` lacked a property operand and caused a PDF syntax warning; replaced with `/Artifact << /Type /Pagination >> BDC` (missing `/Subtype /Header`). On page 5, the sticky-note icon overlapped the word `"giugno"`; moved it cleanly below the paragraph with an introductory caption. On page 3 Figure 2, shifted `"11,5 km"` left so it no longer touches the right frame.

## Five Weakest Mistakes and Why

1. **`doc11` — `04-001` (colour-coded wheelchair accessibility indicator on page 4):** Although green vs. red squares visually convey status and the flawed version strips that meaning by marking the squares as Artifacts, the visible page does not include a printed legend spelling out "green = step-free, red = stairs only". A human reviewer must infer the colour semantics from context, so the exact wording of `personSupplies` is less uniquely forced than in other items.
2. **`doc01` & `doc11` — `01-001` (decorative header banner background rectangle tagged as `<P>`):** Because the rectangle contains only vector fill operators and no text, some screen readers skip empty path-only `<P>` nodes, and an expert could reasonably argue for `01-006` (listed in `acceptAlso`) rather than `01-001`.
3. **`doc09` — `13-008` (summit sign `<Figure>` using `/Alt` instead of `/ActualText` on page 6):** While Matterhorn Protocol 1.1 explicitly added `13-008` for figures intended to be consumed primarily as text, real-world assistive technologies read `/Alt` and `/ActualText` nearly identically on a short sign, making the practical reader harm slight compared to structural or reading-order flaws.
4. **`doc07` — `02-004` (`/RoleMap` remapping unused `/Span -> /P`) and `doc09` — `02-001` (unused `/InfoSentiero -> /BloccoTesto`):** Matterhorn Checkpoint 02 explicitly states that role-map failure conditions apply whether or not a tag is used in the structure tree, so both are unambiguous protocol violations; however, because neither tag is instantiated on a content node, they do not directly degrade reading experience.
5. **`doc06` — `31-028` and `doc09` — `31-029` (ToUnicode CMap mapping a single symbol `§` or `°` to `0000` / `FEFF`):** Both are strictly verifiable from the file and guaranteed pixel-identical, but the impact is confined to copying or speaking a single punctuation/unit glyph rather than disrupting document navigation.
