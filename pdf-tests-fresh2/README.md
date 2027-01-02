# pdf-tests-fresh2

Independent second fresh exam suite for 35 Matterhorn Protocol 1.1 failure conditions, built from scratch with a custom zero-dependency PDF/UA-1 writer.

## Quick Start

```bash
node generate.mjs OUTDIR
```

- Requires Node 20+ / Node 24, zero external dependencies, no network access.
- Deterministically generates **175 PDFs** (35 conditions × 5 files: 2 fail/pass pairs with distinct mechanisms and document types + 1 extra suspicious-looking compliant file) and `key.json` into `OUTDIR`.
- Two consecutive runs produce identical SHA-256 digests for all 175 files.

## Verification

```bash
node tests/verify.mjs
```

The test suite verifies:
1. Bit-for-bit determinism across two independent runs (`sha256`).
2. `key.json` schema completeness and coverage (35 conditions, 2 fail + 3 pass each).
3. `qpdf --check` with zero errors and zero warnings on all 175 PDFs.
4. Leak-word scan on unpacked PDFs (`qpdf --qdf --object-streams=disable`), confirming zero answer-revealing words or condition IDs inside any PDF.
5. Pair distinctness and exact pixel-for-pixel equality via `pdftoppm -png -r 100` for every pair with `samePixels: true`.
6. Full PDF/UA-1 validation via `verapdf -f ua1` (recorded per file in `verapdf-report.json`): **105/105 expected-pass files PASS veraPDF 1.30.4 (`-f ua1`)**.

### Note on veraPDF 1.30.4 and `31-003`

In `31-003`, Matterhorn Protocol 1.1 states that a Type 0 font fails when `CIDFont.Supplement < CMap.Supplement` (requiring `CIDFont.Supplement >= CMap.Supplement`), whereas ISO 14289-1:2014 Clause 7.21.3.1 contains the known inverted wording `CIDFont.Supplement <= CMap.Supplement`. Consequently, veraPDF 1.30.4 passes the two `31-003` fail files (`CIDFont.Supplement < CMap.Supplement`) while passing all three `31-003` pass files (where `CIDFont.Supplement == CMap.Supplement` or `/Encoding /Identity-H`).

## Bundled Fonts and Licences

- `fonts/Caladea-Regular.ttf`, `Caladea-Bold.ttf`, `Caladea-Italic.ttf` — Apache License 2.0 (`fonts/LICENSE-Caladea.txt`)
- `fonts/LiberationSans-Regular.ttf`, `LiberationSans-Bold.ttf` — SIL Open Font License 1.1 (`fonts/LICENSE-Liberation.txt`)

## Five Weakest Pairs Replaced During Final Review

1. `28-003` Pair B (`FreeText` warning box): originally left `/AP /N` text blank; replaced so `/AP /N` renders the identical bold heading text with a 0.5 pt stroke inset, making the pair pixel-identical (`samePixels: true`).
2. `31-030` Pair B (WinAnsi `<81>`): originally used invisible `3 Tr` mode; replaced with visible `0 Tr` so font checkers that skip `3 Tr` still examine it.
3. `16-001` Pair B (alphabetical ordered list): originally omitted `/A` entirely; replaced with a `StructTreeRoot /ClassMap` + `/C` mechanism (`/C /StepLayout` vs `/C /OrderedSteps`).
4. `05-001` Pair B: originally described an embedded WAV file as a video clip in prose; replaced with an honest Link-triggered radio-interview WAV rendition.
5. `08-002` Pair B: replaced `<NonStruct>` wrapper with `<Private>` (explicitly ignored by assistive technology) for sharper semantic separation.

## Five Weakest Remaining Pairs (and Why)

1. **`05-002` Pair A (`gy9gcts4.pdf` / `b4er3th2.pdf`)**: The embedded `/Sound` stream contains 0.1 s of silent PCM audio rather than real recorded speech, so a checker that transcribes actual audio waveforms with ASR cannot hear the dialect greeting; detection relies on the mismatch between the Sound annotation prompt and the surrounding text.
2. **`05-001` Pair A (`tkupwz3g.pdf` / `hw6ffwxs.pdf`)**: Similarly, the embedded WAV file is a minimal silent PCM stub rather than real spoken French audio, so a checker must evaluate whether the surrounding text provides a transcript versus only a topic label and duration.
3. **`08-001` Pair A (`xmyf8cyx.pdf` / `ptaee6n2.pdf`)**: The scanned notice uses a clean, synthetic 5×7 pixel bitmap font rather than a noisy camera or flatbed scan, making OCR verification easier for vision models than real-world degraded scans.
4. **`28-007` Pair B (`wuqd9hu6.pdf` / `79qrqggt.pdf`)**: The failing `/TrapNet` annotation uses a zero-area rectangle (`[120 120 120 120]`) inside the CropBox; while strictly non-exempt under ISO 14289-1 and caught by veraPDF, an overly permissive checker that treats zero-area rectangles as invisible could disagree.
5. **`31-016` Pair A (`6wmkrhes.pdf` / `3kbbehef.pdf`)**: Relies on a single trailing `§` glyph falling back to `/DW` at the end of a heading so that pixels remain identical; while structurally valid and a strong test of `/DW` fallback parsing, it is more synthetic than a whole-paragraph width mismatch.

## Directory Layout

- `generate.mjs` — Deterministic CLI generator (`node generate.mjs OUTDIR`)
- `lib/` — Custom PDF 1.7 writer (`pdf.mjs`), TTF parser (`ttf.mjs`), PDF/UA-1 document builder (`doc.mjs`), raster bitmap text renderer (`raster.mjs`), and invented multilingual templates (`helpers.mjs`)
- `cases/batch01.mjs` .. `cases/batch05.mjs` — All 35 conditions in table order
- `tests/verify.mjs` — Automated determinism, schema, qpdf, leak-scan, pixel-identity, and veraPDF verification suite
- `key.json` — Master answer key for all 175 PDFs
- `verapdf-report.json` — Per-file `verapdf -f ua1` results for all 175 PDFs
- `out/` — Pre-generated 175 PDFs and `key.json`
