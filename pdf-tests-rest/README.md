# pdf-tests-rest

Independent static PDF test fixtures for the remaining 16 Matterhorn Protocol 1.1 conditions covering notes, tab order, optional content, embedded files, dynamic XFA, encryption permissions, XObjects, stretched characters, accessible representations, and article threads.

The generator produces **94 deterministic PDFs** (32 pass/fail pairs = 64 files, 14 hard controls, and 16 `inapplicable` boundary files) plus `key.json`. It imports `../twins/pdf.mjs` to reuse the existing PDF writer and bundled Lato fonts (`NoticeLab-Regular.ttf` and `NoticeLab-Bold.ttf` under SIL OFL 1.1), leaves all 141 existing `twins/` PDFs byte-identical, requires no external npm dependencies, and makes no network calls.

No PDF/UA conformance claim is made for any file. All notices, municipalities, and identifiers are invented.

## Run offline

From the repository root containing `twins/` and `pdf-tests-rest/`:

```sh
node pdf-tests-rest/generate.mjs out-rest
node --test pdf-tests-rest/tests/verify.test.mjs
```

Verified on Node 20.20.2 (uses only standard ESM and Node built-ins `node:crypto`, `node:fs`, `node:path`, `node:url`, `node:zlib`, `node:test`, `node:assert/strict`, compatible with Node 24). Optional external checks used `qpdf 12.3.2`, Poppler `pdftoppm 26.01.0`, and `veraPDF 1.30.4`.

## Coverage and mechanisms (16 conditions)

| Condition | Matterhorn 1.1 / PDF/UA-1 | How | Mechanism 1 | Mechanism 2 | Hard control / Inapplicable |
|---|---|---|---|---|---|
| `19-003` | Note tag missing `/ID` (`7.9-2`) | M | Direct `/Note` on page 1 omits `/ID` | Page-2 custom `/Footnote` (`RoleMap` -> `/Note`) omits `/ID`; pass uses indirect `/ID` | Indirect `/ID` on nested `/Note` + `/StickyNote` mapped to `/Div` / No notes |
| `19-004` | Non-unique Note `/ID` (`7.9-2`) | M | `/Note` `/ID` collides with non-Note `/Sect` `/ID` on page 1 | Cross-page collision: page-1 literal `(ref-01)` vs page-2 role-mapped `/Endnote` hex `<7265662D3031>` | Case-distinct byte strings `(Note-1)` vs `(note-1)` / No notes |
| `28-008` | Page with annotation missing `/Tabs` (`7.18.3-1`) | M | Single page with Link annotation omits `/Tabs` | Two-page doc: page 2 with Text annotation omits `/Tabs` while `/Pages` carries non-inheritable `/Tabs /S` decoy | Empty `/Annots []` without `/Tabs` on page 1 + indirect `/Tabs -> /S` on page 2 / No annotations |
| `28-009` | Page with annotation has `/Tabs` != `/S` (`7.18.3-1`) | M | Single page with Link annotation sets `/Tabs /R` | Page 2 with Text annotation uses indirect `/Tabs` resolving to `/C` | Annotation-free page with `/Tabs /R` / No annotations |
| `20-001` | OC config in `/Configs` missing/empty `/Name` (`7.10-1`) | M | Second entry in `/OCProperties/Configs` omits `/Name` | Indirect config in `/Configs[0]` has indirect UTF-16BE BOM-only `<FEFF>` (empty text) | — (covered with 20-002/20-003 controls) / `OCProperties` without `/Configs` |
| `20-002` | Default OC config `/D` missing/empty `/Name` (`7.10-1`) | M | Inline `/OCProperties/D` omits `/Name` | Indirect `/OCProperties/D` has empty string `/Name ()` | Indirect `/D` + indirect `/Name` + unreferenced orphan unnamed config dict / No `OCProperties` |
| `20-003` | `/AS` entry in OC config (`7.10-2`) | M | Inline `/AS` array in default config `/D` | Indirect `/AS` array in secondary config `/Configs[0]` | OCG carries legal `/Usage` dict with no `/AS` in configs / No `OCProperties` |
| `21-001` | Embedded file spec missing `/F` or `/UF` (`7.11-1`) | M | Flat `/Names/EmbeddedFiles` spec has `/F` only, omits `/UF` | Nested `/Kids` name tree spec has `/UF` only, omits `/F` | Indirect `/F`, indirect `/UF`, and indirect `/EF` / No embedded files |
| `25-001` | Dynamic XFA `dynamicRender=required` (`7.15-1`) | M | Single-stream `/AcroForm/XFA` with `required` vs `forbidden` | Multi-packet `/XFA` array with FlateDecode-compressed `config` stream | Static XFA with XML comment and body prose mentioning `dynamicRender required` / No XFA |
| `26-001` | Encrypted file missing `/P` (`7.16-1`) | M | Standard RC4-128 (`V=2, R=3`, empty user password) omits `/P` | Standard RC4-40 (`V=1, R=2`, empty user password) omits `/P` | — (covered by 26-002 control) / Unencrypted PDF |
| `26-002` | Encrypted file `/P` bit 10 false (`7.16-1`) | M | RC4-128 with print/copy/modify ON and ONLY bit 10 cleared (`-516` vs `-4`) | Indirect `/P` integer object (`-3904` bit 10 off vs `-3392` bit 10 only) | Print/copy/modify all disabled, ONLY bit 10 enabled (`-3392`) / Unencrypted PDF |
| `30-001` | Reference XObject present (`7.20-1`) | M | Page-level Form XObject with inline `/Ref` | Nested Form XObject inside outer Form XObject with indirect `/Ref` | Reachable nested Form XObjects without `/Ref` + unreferenced orphan Form XObject with `/Ref` / No XObjects |
| `30-002` | Form XObject with MCIDs used >1 time (`7.20-2`) | M | MCID-bearing Form XObject invoked twice on page 1 | MCID-bearing Form XObject invoked once on page 1 and again on page 2 | Artifact-only Form XObject (zero MCIDs) invoked 3 times across 2 pages / No Form XObjects |
| `12-001` | Stretched characters (`7.2-4`) | H | Tall stretched bracket from 3 stacked `|` glyphs with vs without `/ActualText "["` | Stretched dash from 5 repeated `-` glyphs with vs without `/ActualText "—"` | Literal repeated digits `000` (not stretched) / No stretched characters |
| `13-007` | More accessible representation ignored (`7.3-6`) | H | Fee schedule as legible raster table `<Figure>` with `/Alt` vs real `<Table>` with `<TH>`/`<TD>` | Closure banner as legible raster text `<Figure>` with `/Alt` vs live `<H2>`/`<P>` text | Genuine spatial walking-loop diagram `<Figure>` with `/Alt` / Text-only notice |
| `22-001` | Article threads out of order (`7.12-1`) | H | Two-column single-page thread visits Step 2 before Step 1 | Two-page thread jumps Page 1 Sec 1 -> Page 2 Sec 3 -> Page 1 Sec 2 | Two independent valid threads on one page (main + sidebar) / No `/Threads` |

**Cue vs protocol note**: For `20-001`/`20-002`, the short cue said "optional content: missing names"; Matterhorn Protocol 1.1 specifies both missing `/Name` AND empty-string `/Name` (`""`), separately for `/Configs` (`20-001`) and `/D` (`20-002`), so our fixtures test both missing and empty strings (including UTF-16BE BOM-only `<FEFF>`).

## qpdf and veraPDF 1.30.4 results

Full per-file results are recorded in `verapdf-report.json`.

- **qpdf 12.3.2**: 92 of 94 files pass `qpdf --check` (with `--password=` for encrypted files) with zero warnings or errors. The only 2 failures are the intentional `26-001` `-bad` files (`26-001-rc4-128-missing-p-bad.pdf` and `26-001-rc4-40-missing-p-bad.pdf`), where omitting `/P` from a Standard encryption dictionary violates ISO 32000-1 Table 20.
- **veraPDF 1.30.4 (`-f ua1`)**:
  - **All 62 `pass`, hard `control`, and `inapplicable` files**: `compliant=true`, 0 failed rules.
  - **23 of 26 machine-testable `fail` files**: `compliant=false`, each failing **only** its exact targeted ISO 14289-1 clause (`7.9-1`, `7.9-2`, `7.10-1`, `7.10-2`, `7.11-1`, `7.15-1`, `7.16-1`, `7.18.3-1`, `7.20-1`, `7.20-2`).
  - **2 `26-001` `fail` files**: veraPDF raises an encryption exception (`encrypted PDF with unknown or wrong password`) because Standard decryption requires `/P`.
  - **Disagreement finding (`19-004-note-collides-with-sect-id-bad.pdf`)**: Key expects `fail`; veraPDF 1.30.4 reports `compliant=true`. Investigation: veraPDF's rule `7.9-2` checks `/ID` uniqueness only across `<Note>` elements and ignores `/ID` values on non-`<Note>` elements such as `<Sect>`. ISO 32000-1 Table 323 requires `/ID` to be unique across all structure elements in the document, so the key is kept as `fail`.
  - **6 human-judgment `fail` files (`12-001`, `13-007`, `22-001`)**: Key expects `fail`; veraPDF reports `compliant=true`. Expected because Matterhorn Protocol 1.1 designates these three conditions as Human-judgment (`H`) checks.

## Five weakest tests replaced during final review

1. **`13-007-raster-banner-vs-live-text-bad.pdf`**: Previously painted an abstract striped teal rectangle instead of legible text. Replaced with a deterministic 5×7 pixel-font bitmap image clearly reading `FERME LUNDI 14 JUILLET / BOITE DE RETOUR OUVERTE`.
2. **`13-007-table-as-figure-vs-table-bad.pdf`**: Previously painted an empty vector grid without cell text. Replaced with a legible raster bitmap table clearly showing `CATEGORY / FEE`, `ADULT / CHF 8`, `YOUTH / CHF 5`.
3. **`control-30-001-nested-regular-form-no-ref.pdf`**: Previously only tested nested Form XObjects without `/Ref`. Replaced with `control-30-001-nested-form-and-orphan-ref.pdf`, which adds an unreferenced orphan Form XObject carrying `/Ref` to catch lazy object-table scanners.
4. **`20-001-configs-indirect-empty-name`**: Previously used plain `()`, duplicating `20-002`'s empty-string syntax. Replaced with `20-001-configs-indirect-empty-utf16`, using an indirect UTF-16BE BOM-only `<FEFF>` string (2 raw bytes decoding to `""`).
5. **`19-004-same-page-duplicate-id`**: Previously only tested Note-vs-Note collisions on one page. Replaced with `19-004-note-collides-with-sect-id`, testing a `<Note>` colliding with a `<Sect>` `/ID` (which surfaced the veraPDF 1.30.4 blind spot above).

## Five remaining weakest tests (and why)

1. **`26-001-rc4-40-missing-p-bad.pdf` and `26-001-rc4-128-missing-p-bad.pdf`**: Because ISO 32000-1 requires `/P` in Standard security dictionaries, strict readers reject decryption before inspecting the document body, and `samePixels` cannot be verified by rendering.
2. **`13-007-table-as-figure-vs-table` (`samePixels: false`)**: The good twin uses Lato vector outlines in a real `<Table>` while the bad twin uses a bitmap image in a `<Figure>`, so pixels intentionally differ; a naive pixel-diff detector could distinguish them without reading tags.
3. **`12-001-stretched-dash-actualtext`**: Five hyphens `-----` is a synthetic stand-in for typographic elongation (like Arabic kashida or math extensible bars) because the bundled font is Latin-only.
4. **`control-28-009-no-annots-tabs-row.pdf`**: Tests a narrow spec boundary (`/Tabs /R` on an annotation-free page); some strict accessibility linters intentionally warn on any non-`/S` `/Tabs` value as a best-practice rule even though 28-009 does not trigger.
5. **`control-12-001-literal-repeated-digits.pdf`**: Three zeros (`000`) is a clear non-stretched control, but a more demanding control would use repeated punctuation (such as an ellipsis `...` or ASCII divider) whose visual appearance sits closer to a stretched glyph.
