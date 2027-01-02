# pdf-tests-long2: 14 more long documents, each in a correct and a flawed version

This was the secret exam of 2 January 2027, then called `pdf-exam-long2`. It is public since the tools were examined with it, so it proves nothing new about tools that have seen it. Results: [docs/TEST-COVERAGE.md](../docs/TEST-COVERAGE.md).

A self-contained, zero-dependency Node 24 benchmark suite of **14 long, realistic, domain-distinct documents** (28 PDFs: 14 PDF/UA-1 correct originals + 14 pixel-identical flawed counterparts) spanning German, French, Italian, and English.

All people, towns, schools, cooperatives, transit lines, and contact addresses are invented.

## Usage

Requires **Node 24** with no third-party npm packages and no network access:

```bash
node generate.mjs OUTDIR
```

This deterministically generates 28 PDFs with random-looking hex filenames (`<id>.pdf`) plus `OUTDIR/key.json`.

The PDFs are not stored here. The top-level `key.json` matches the generated one.

### Running the Test Suite

```bash
node tests/run-tests.mjs --full
```

Optional flag `--dump-tags` prints the structure-element counts of every correct version. The test suite verifies:

1. **Determinism**: Two independent runs produce byte-identical PDFs and `key.json`.
2. **Syntax integrity**: `qpdf --check` passes cleanly on all 28 PDFs.
3. **PDF/UA-1 conformance**: `veraPDF --flavour ua1` accepts all 14 correct versions with 0 failed rules.
4. **Pixel-for-pixel pair identity**: Every correct/flawed pair renders via `pdftoppm` to byte-identical PNGs on every page.
5. **No giveaway strings**: All 28 PDFs unpacked with `qpdf --qdf --object-streams=disable` contain zero occurrences of giveaway terms (`bad`, `wrong`, `defect`, `missing`, `test`, `good`, `flawed`, `broken`, `error`, `mistake`, `exam`, `matterhorn`) or Matterhorn condition numbers.
6. **Zero shared filler**: Extracted text blocks across all 14 documents share no paragraphs, tables, charts, or pictures.
7. **Key completeness**: 14 documents (28 PDFs), **84 mistakes** (6 per flawed document), **59 distinct Matterhorn Protocol 1.1 conditions**, at most one mistake per condition per document, and an exact 50/50 split (`42 file`, `42 picture and tags`).

## The 14 Documents

| ID | Lang | Pages | Purpose & Layout | PDF Writer Habits (Both Versions) |
| --- | --- | --- | --- | --- |
| `doc01` | DE | 6 | School camp letter & interactive medical/consent AcroForm (A4) | Classic xref, single stream/page, standard tags, ParentTree `/Nums` |
| `doc02` | EN | 8 | Two-column civic energy annual report with bar chart (A4) | Compressed `/ObjStm` + `/XRef`, multi-stream pages, custom `/RoleMap` |
| `doc03` | FR | 6 | Public health sleep leaflet with horizontal bar chart (A4) | Split text runs (`Tj` word chunks), `/MCR` indirect references |
| `doc04` | DE | 7 | Housing cooperative building rules with footnotes (A4) | ParentTree with `/Kids`, inherited `/Resources` on `/Pages` root |
| `doc05` | IT | 8 | Museum permanent-gallery guide with floorplan schematic (A4) | Nested Form XObjects (`MuseumBadge` -> `CrestInner`), custom `/RoleMap` |
| `doc06` | FR | 9 | Municipal council minutes with agenda `<TOC>` and roll-call votes (A4) | Compressed `/ObjStm`, multi-stream pages, ParentTree with `/Kids` |
| `doc07` | DE | 6 | Utility tariff list with merged `/ColSpan`/`/RowSpan` headers & formulas (A4) | WinAnsiEncoding TrueType + Type 0 mixed fonts, inherited `/Resources` |
| `doc08` | EN | 5 | Industrial park emergency handbook, muster map & drill form (A4) | Multi-stream pages, `/MCR` indirect references, AcroForm widgets |
| `doc09` | IT | 6 | Landscape parking map with legend, ZTL emblem & shuttle schedule (A4 Landscape) | Landscape media box, nested Form XObjects, compressed `/ObjStm`, `/RoleMap` |
| `doc10` | EN | 7 | Botanical garden newsletter with shaded sidebar & bulb chart (A4) | Split text runs, multi-stream pages, ParentTree with `/Kids` |
| `doc11` | EN | 8 | Applied acoustics lab manual with strongly-structured `<Sect>`/`<H>` (US Letter) | US Letter, `<H>` headings inside `<Sect>`, inherited `/Resources`, `/MCR` |
| `doc12` | DE | 7 | Regional bus timetable with route schematic & merged-header schedule (A4) | Compressed `/ObjStm`, split text runs, custom `/RoleMap` |
| `doc13` | FR | 6 | Municipal library guide with floor directory, `<UpperAlpha>` list & card form (A4) | Multi-stream pages, ParentTree with `/Kids`, nested Form XObject |
| `doc14` | IT | 10 | Water quality annual report with multi-series line chart & two-column analysis (A4) | Compressed `/ObjStm`, inherited `/Resources`, WinAnsi + Type 0, `/MCR`, `/RoleMap` |

## What Was Fixed During Visual & Tag-Tree Review

Every page of all 14 documents was rendered to PNG and inspected visually, and the tag tree of every correct version was reviewed as a sceptical accessibility auditor. The following issues were found and corrected:

1. **Cover and letterhead text previously inside Artifact blocks (`doc01`, `doc02`)**: Initial drafts of `doc01` Page 1 (school contact phone, email, letter date) and `doc02` Page 1 (report subtitle and publication date) drew banner text inside `drawArtifact`. These were converted so only the decorative background rectangles remain `/Artifact`, while all real letterhead and cover text is properly tagged in reading order.
2. **Callout box top/bottom padding (`lib/layout.mjs`, `doc01` Page 6)**: Bordered callout boxes crowded the preceding paragraph line because box padding extended upward into the previous element's `spaceAfter`. Added explicit top and bottom `boxPad` vertical offsets in both normal and `flaw01002` paths.
3. **Pixel shift on `flaw01002` callout box (`doc03` Page 2)**: The early return in `flaw01002` initially omitted the bottom `boxPad` cursor advance, causing a 10 pt vertical shift on Page 2 between correct and flawed versions. Fixed so both versions are byte-for-byte pixel identical.
4. **Lost leading space in split text runs (`lib/layout.mjs`, `doc03` Page 4)**: When `splitTextRuns` was enabled on rich inline segments, `text.match(/\S+\s*/g)` dropped leading whitespace after an italic `<Span>`, visually fusing `"jet lag"` and `"social"` into `"jet lagsocial"`. Updated the tokenizer to `/\s+|\S+\s*/g`.
5. **Duplicate `key.json` entry on wrapped multi-line links (`lib/layout.mjs`, `doc03` Page 6)**: A link wrapping across two lines triggered `recordMistake` twice for `28-008`. Added `recordedFlawKeys` deduplication so each flaw records once.
6. **Cover frame height on two-line title (`doc13` Page 1)**: The French library cover title wrapped onto two lines, pushing the italic subtitle onto the bottom border of the cover box. Increased the header frame height by 20 pt so all lines sit cleanly inside the frame.
7. **Visual label mismatch on `UpperAlpha` ordered list (`lib/layout.mjs`, `doc13` Page 3)**: The library classification list declared `/ListNumbering /UpperAlpha` in tags but rendered `1. 2. 3.` visually. Updated `addList` to emit `A. B. C.` for `UpperAlpha` and `a. b. c.` for `LowerAlpha`.
8. **Capitalization typo (`doc02` Page 7)**: Fixed `"Claire-marie Dubois"` to `"Claire-Marie Dubois"` in the board directory table.

## The Five Weakest Mistakes and Why

To keep the benchmark honest for evaluators, these are the five weakest mistakes in the 84-mistake set:

1. **`02-001` in `doc07` (unused `TarifHinweis` -> `UnmappedBlock` entry in `/RoleMap`)**: Although Matterhorn Protocol 1.1 explicitly notes that Checkpoint 02 rules apply to all entries in `/RoleMap` regardless of whether a tag is used in the structure tree, an unused invalid role-map entry has zero direct effect on a screen-reader user reading the document. It tests strict parser conformance rather than reader harm.
2. **`02-003` in `doc09` (unused circular `ZonaBox` <-> `MappaBox` mapping in `/RoleMap`)**: Like `02-001`, this circular pair lives in `/RoleMap` without being instantiated on a structure element, so it tests cycle detection in checkers rather than practical reading impact.
3. **`01-007` in `doc06` (`/Suspects true` in `MarkInfo`)**: Setting `/Suspects true` is a single boolean document flag that almost no human reviewer would notice visually, and its repair is trivial (`remove or set false`). Its value is strictly verifying that automated checkers do not skip `MarkInfo` flags.
4. **`31-028` in `doc10` (ToUnicode CMap maps uppercase `"Z"` to `U+0000`)**: Because `"Z"` appears only once (as the opening letter of `"Zinnia"` on Page 1), the defect affects only one extracted character in copy/paste or text-to-speech while remaining visually invisible. A stronger character-mapping failure would affect a full heading or key numeric table, though that would also overlap with text-extraction heuristics.
5. **`04-001` in `doc09` (red `"R"` badge missing explanatory `/ActualText`)**: Visually, the page still prints `"Indicatore sintetico varco ZTL-A (codice colore rosso)"` beside the red `"R"` square, so a careful reader can still infer part of the meaning from surrounding prose. The mistake relies on the specific missing semantic expansion (`"Accesso riservato ai residenti"`) on the status element itself, making it more borderline for human reviewers than clear-cut reading-order or table-header defects.

## Fonts and Licence

All bundled fonts in `fonts/` (`LiberationSans`, `LiberationSerif`, `LiberationMono` in Regular, Bold, and Italic) are distributed under the **SIL Open Font License 1.1** (full text in `fonts/LICENSE.txt`).
