# PDF Tests — Fonts and Character Mapping (Matterhorn Protocol 1.1)

A self-contained, zero-dependency test suite covering all 32 font and character-mapping failure conditions of the Matterhorn Protocol 1.1 (`10-001`, `17-003`, and `31-001` through `31-030`).

- **145 deterministic PDFs** covering 31 machine-testable conditions:
  - **62 pass/fail pairs** (124 PDFs, at least two distinct pass and two distinct fail files per condition)
  - **17 hard controls** (`control: true`, `expected: "pass"` — more than one per three conditions)
  - **4 inapplicable boundary cases** (`expected: "inapplicable"`)
- **1 honest refusal** in `not-testable.md` (`31-010`, legal font embedding rights).
- **No PDF/UA conformance is claimed for any file.** Expected outcomes are condition-level. All notices, municipalities, and titles are invented, and internal PDF metadata never reveals the expected answer.

## Run offline

Requires Node.js (tested on Node 20.20.2; uses only standard Node built-ins compatible with Node 24, no external packages, no network calls).

```sh
node pdf-tests-fonts/generate.mjs OUTDIR
node --test pdf-tests-fonts/tests/fonts.test.mjs
FONTS_EXTERNAL_QA=1 node --test pdf-tests-fonts/tests/fonts.test.mjs
```

When run inside the `climbing-the-matterhorn` repository, `lib/twins-bridge.mjs` imports `../twins/pdf.mjs` and the bundled `NoticeLab-*.ttf` fonts directly without modifying any existing file (the 141 existing twins PDFs remain byte-identical). When unzipped standalone, it falls back to identical copies in `lib/vendor/`.

## Single-mechanism conditions

Where the PDF 1.7 format permits only one underlying mechanism (absence of a required dictionary entry), the two pairs vary context and syntax instead:

- **31-005** (absent `CIDToGIDMap`): page-1 direct `CIDFontType2` vs Form XObject `CIDFontType2`.
- **31-019** (absent `Encoding` on non-symbolic TrueType): page-1 font vs Form XObject font.
- **31-020** (absent `BaseEncoding` in `Encoding` dictionary): indirect `Encoding` dictionary on page 1 vs inline `Encoding` dictionary on page 2.

## External validator results (`qpdf 12.3.2` and `veraPDF 1.30.4`)

Per-file outcomes for all 145 PDFs are recorded in `verapdf-report.json`.

- **qpdf 12.3.2 (`qpdf --check`)**: **145 / 145 pass** with zero errors and no repair required.
- **veraPDF 1.30.4 (`verapdf -f ua1`)**: **139 / 145 agree** with `key.json`; **6 / 145 disagree**. None of the keys were adjusted to agree with veraPDF. Both disagreement causes were investigated:

1. **31-003 Supplement inequality reversal (4 files)**:
   - `31-003-supplement-lower-fail.pdf` (`CIDFont=1, CMap=2`), `31-003-xobject-indirect-supplement-fail.pdf` (`CIDFont=0, CMap=3`), `31-003-xobject-indirect-supplement-pass.pdf` (`CIDFont=4, CMap=3`), and `control-31-003-higher-cidfont-supplement.pdf` (`CIDFont=5, CMap=2`).
   - **Cause**: ISO 14289-1:2014 clause 7.21.3.1 wrote the Supplement inequality backwards (`CIDFontSupplement <= CMapSupplement`), whereas Matterhorn Protocol 1.1 (`31-003`) and PostScript/PDF character-collection semantics require `CIDFontSupplement >= CMapSupplement` (failing when `CIDFontSupplement < CMapSupplement`). `veraPDF 1.30.4` implements the literal ISO 14289-1:2014 inequality. Our key follows Matterhorn Protocol 1.1 and marks these entries `ambiguous: true` with the full explanation.

2. **veraPDF 1.30.4 Form XObject glyph-level blind spot (2 files)**:
   - `31-016-simple-tt-widths-xobject-fail.pdf` (simple TrueType `/Widths` differs from `hmtx` by 2/1000 inside a page-2 Form XObject). A diagnostic check confirmed that `veraPDF 1.30.4` flags the exact same font and width mismatch (`7.21.5-1`) when painted directly on a page content stream, but passes it when painted inside a Form XObject on page 2.
   - `31-030-cidtogidmap-to-zero-fail.pdf` (non-zero CID `<0002>` mapped to GID 0 `.notdef` via a binary `/CIDToGIDMap` stream inside a page-2 Form XObject). `veraPDF 1.30.4` catches direct `<0000>` on page 1 (`7.21.8-1`), but misses the binary `CIDToGIDMap` indirection to GID 0 inside the Form XObject.

## Five weakest remaining tests

1. **`31-005-missing-in-xobject`**: Because the PDF format only allows omitting `/CIDToGIDMap` in one syntactic way, the two `31-005` pairs differ only by container (page content stream vs Form XObject) rather than by distinct failure mechanisms.
2. **`31-011-cid-out-of-range` and `31-011-cidtogidmap-out-of-range`**: Both unavoidably also trigger `31-030` in validators that treat out-of-range glyph indices as falling back to `.notdef` (recorded in `alsoTriggers`).
3. **`31-017-only-symbol-cmap` and `31-017-empty-cmap-xobject`**: Removing all non-symbolic `cmap` subtables unavoidably also causes glyph lookup to fail (`31-018`, recorded in `alsoTriggers`), so a checker that fails `31-018` without checking `31-017` could still flag the file for the wrong reason.
4. **`31-021-standard-encoding`**: Using `/StandardEncoding` on a non-symbolic TrueType font caused `veraPDF 1.30.4` to throw an internal `IOException` while parsing the font program, cascading into secondary `7.21.4.1-1`, `7.21.7-1`, and `7.21.8-1` failures in veraPDF even though only `/Encoding` changed between the twins.
5. **`31-025-symbolic-missing-cmap`**: Omitting the entire `cmap` table from a symbolic TrueType font causes secondary glyph-lookup/width cascades (`31-011`) in parsers that cannot resolve glyphs without a `cmap`.

## Font origins and licences

- **`NoticeLab-Regular.ttf` and `NoticeLab-Bold.ttf`**: Renamed Latin subsets of Lato by Łukasz Dziedzic, bundled in `climbing-the-matterhorn/twins/` under the **SIL Open Font License 1.1** (`lib/vendor/NoticeLab-OFL.txt`).
- **Original TrueType font programs (`lib/orig-ttf.mjs`)**: Minimal geometric TrueType SFNT programs generated purely in JavaScript for this test suite. Original work, **CC0 1.0**.
- **Original Type 1 font programs (`lib/orig-type1.mjs`)**: Minimal Adobe Type 1 (PFB) font programs with eexec and CharString encryption generated purely in JavaScript for this test suite. Original work, **CC0 1.0**.
- **Original Type 3 glyph programs (`cases/group1-unicode.mjs`)**: Minimal geometric Type 3 CharProc drawing streams generated in JavaScript. Original work, **CC0 1.0**.
