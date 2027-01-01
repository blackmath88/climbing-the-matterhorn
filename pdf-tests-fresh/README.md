# pdf-tests-fresh

Independent, pixel-matched PDF/UA-1 test suite covering all 27 human-evaluated semantic failure conditions of the Matterhorn Protocol 1.1.

## Quick start

```bash
node generate.mjs ./out
node tests/verify.mjs
```

- Compatible with Node 20+ and Node 24, zero npm dependencies, and no network access.
- Uses the bundled Notice Lab Regular and Bold TrueType fonts under the SIL Open Font License 1.1 (`fonts/LICENSE.txt`).
- Deterministic: repeated runs produce byte-for-byte identical PDFs and SHA-256 hashes.

## Suite summary

- **Conditions covered**: all 27 semantic Matterhorn Protocol 1.1 conditions (`01-001` through `28-001`).
- **Files**: 135 PDFs total (5 per condition: 2 pixel-matched `pass`/`fail` pairs using distinct mechanisms and document types, plus 1 suspicious-looking correct `control` file).
- **Document diversity**: letters, committee minutes, menus, timetables, price lists, paper forms, leaflets, and technical reports; 1 to 4 pages (66/135 files multi-page, 48.9 %; 28/54 fail defects on page 2 or 3); 1 to 3 columns; A4, A4 Landscape, A5, B5, Letter, and Leaflet page sizes; German (`de-CH`), French (`fr-CH`), Italian (`it-CH`), and English (`en-GB`).
- **PDF writer variations**: classic xref tables and compressed object streams (`/ObjStm` + `/XRef`), `/MCR` content references, `/ParentTree` number trees with `/Kids`, `/ActualText`, `/RoleMap`, and inherited `/Resources` on `/Pages`.
- **Opaque naming**: filenames are deterministic 8-character hex IDs (`<id>.pdf`); neither filenames nor PDF metadata reveal the condition, pair, or expected outcome.

## Verification results

- **Determinism**: 135/135 files byte-identical across two independent runs.
- **`qpdf --check`**: 135/135 files clean with zero warnings or errors.
- **Pixel identity (`pdftoppm` at 120 DPI)**: 54/54 pairs are pixel-for-pixel identical on every page.
- **Isolated diff check (`tests/verify.mjs`)**: 54/54 pairs have identical visual drawing operators (with `BDC`/`BMC`/`EMC` stripped) on every page and an isolated planted tagging/metadata/annotation difference at the location recorded in `key.json`.
- **veraPDF 1.30.4 (`--flavour ua1`, full per-file log in `verapdf-report.json`)**:
  - 81/81 `pass` and `control` files report zero findings.
  - 54/54 `fail` files also pass syntactic veraPDF `ua1` validation, confirming that every planted defect requires genuine semantic/visual inspection rather than syntax-only checking.

## Review & replacement log

1. **Milestone 1 critique (`01-001-a`)**: Replaced an initial draft-proof watermark (`PROBEDRUCK – NICHT VERTEILEN`) with purely decorative four-corner printer crop/registration marks, because a "do not distribute" notice conveys real status information that experts could reasonably classify as content.
2. **Final audit — five weakest pairs replaced**:
   - `02-002-b`: Replaced `AccessNote -> Formula` (which triggered veraPDF `7.7-1` for missing `/Alt` on `Formula`) with `AccessNote -> BlockQuote` on original factual venue prose (0 veraPDF findings).
   - `04-001-a`: Replaced artifacted status dots (which overlapped with `13-001` and left empty `TD` cells) with colour-coded route-name text (`ActualText` present in `pass`, omitted in `fail`).
   - `13-001-b`: Replaced `/Artifact` on the sowing-depth diagram (which overlapped with `01-002`) with a generic `Div` tag containing the vector diagram.
   - `13-002-a`: Replaced the generic fail link label `"Lien"` (catchable by a keyword filter) with `"Carte des bornes Véloval"`, which names the destination while omitting the meaning of the green operational bicycle-status icon.
   - `28-001-b`: Replaced moving the Section 2 `Link` before `H1` (too obvious in the tag tree alone) with displacing the Section 2 `Link` to the end of Section 3.

## Five weakest pairs remaining (and why)

1. **`06-004-a` (`Layout_Export_v4_FINAL.indd`)**: An `.indd` extension in `dc:title` can be flagged by a simple filename-pattern heuristic without reading the page content.
2. **`06-004-b` (`Documento senza titolo`)**: A generic "untitled document" string in `dc:title` can likewise be caught by a multilingual placeholder blocklist rather than semantic comparison with the document.
3. **`18-001-a` & `18-001-b` (running headers/footers tagged as `P`)**: Because identical strings repeat at fixed top/bottom page coordinates across all pages, a geometric repetition detector can spot them without deep meaning analysis (and they inherently overlap with `01-001`).
4. **`09-002-a` (`Table` nested inside `H2`)**: While a textbook Matterhorn `09-002` violation, a tree-only structural rule can detect `Table` inside `H2` without inspecting the rendered page.
5. **`13-002-b` (warning-triangle flood-alert link)**: The fail variant omits the amber warning-triangle icon’s meaning (`"River levels"`), which is clear against the visual badge, though a reviewer who treats `"River levels"` as minimally descriptive could argue it is subtler than a pure icon-only link.

## Repository layout

- `generate.mjs` — CLI generator (`node generate.mjs OUTDIR`)
- `lib/ttf.mjs` — zero-dependency TrueType font parser
- `lib/pdf-writer.mjs` — standalone PDF 1.7 / PDF/UA-1 writer
- `lib/layout.mjs` — multi-page, multi-column document layout engine
- `lib/ids.mjs` — deterministic opaque ID and SHA-256 helpers
- `cases/` — case definitions (`batch1.mjs`, `batch1_part2.mjs`, `batch2.mjs`, `batch3.mjs`, `batch4.mjs`, `index.mjs`)
- `fonts/` — bundled Notice Lab TrueType fonts and SIL OFL 1.1 notice
- `tests/verify.mjs` — automated verification suite
- `key.json` — ground-truth manifest for all 135 PDFs
- `verapdf-report.json` — per-file veraPDF 1.30.4 (`--flavour ua1`) results
- `out/` — generated 135 PDFs and `key.json`
