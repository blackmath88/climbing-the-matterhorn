# Last Rules

Offline, package-free Node 24 checker for 15 conditions in [Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf). It found 29 of 30 negatives in the pinned key, with no findings on the 42 positives or inapplicable cases for their keyed condition. The remaining negative is a Hidden TrapNet that the protocol excludes. This is a condition checker, not a document-wide PDF/UA verdict.

```sh
node check.mjs FILE.pdf
node own-tests/generate.mjs
node own-tests/materialize-stress.mjs
node --test own-tests/check.test.mjs own-tests/stress.test.mjs
node audit.mjs GENERATED-CORPUS PINNED-REPOSITORY corpus-results.json VERAPDF-JSON
node compare.mjs corpus-results.json disputes.md
node rename-check.mjs GENERATED-CORPUS PINNED-REPOSITORY corpus-results.json
```

Requires qpdf (tested with 12.3.2 and Node 24.24.0). The CLI reads bytes from the supplied path, gives qpdf a private copy with a fixed name and returns one JSON object. No keys are available to the checking code. Page numbers are one-based; unknown or document-level pages are null. Object values are PDF indirect references or null for a direct/unidentifiable object. Findings and abstentions can coexist. An empty findings array with an abstention is not a pass.

## Condition results

Repository scores use the pinned condition labels, not document-wide compliance. Secondary triggers, unrelated findings and abstentions are retained in `corpus-results.json`; a keyed pass is not certification for any other condition. The audit includes 804 regenerated PDFs from tags, meaning, rest, objects, fonts, fresh and twins, and two PDFs tracked directly in the repository. Of the 804 regenerated PDFs, 660 match the pinned byte hash and 144 do not. This is a comparison on the current regeneration, not a claim that byte-mismatched inputs reproduce historical validator results.

| Condition | Repository finds | Misses | Alarms on keyed correct/inapplicable | Own tests | veraPDF finds | Main dispute |
|---|---:|---:|---:|---:|---:|---|
| 02-003 | 2/2 | 0 | 0/3 | 4/4 | 1/2 | Unused cycle |
| 02-004 | 2/2 | 0 | 0/4 | 4/4 | 1/2 | Unused remap |
| 06-002 | 2/2 (+2 secondary) | 0 | 0/3 | 4/4 | 2/2 | veraPDF also rejected a prefix-only control |
| 09-007 | 2/2 | 0 | 0/3 | 4/4 | 0/2 | Ruby syntax |
| 09-008 | 2/2 | 0 | 0/3 | 4/4 | 0/2 | Warichu syntax |
| 17-002 | 2/2 | 0 | 0/3 | 4/4 | 1/2 | ActualText-only was accepted |
| 19-004 | 2/2 | 0 | 0/4 | 4/4 | 1/2 | Note ID vs. Sect ID |
| 28-002 | 2/2 (+1 secondary) | 0 | 0/2 | 4/4 | 2/2 | veraPDF flagged excluded Popup |
| 28-007 | 1/2 | 1 key conflict | 0/2 | 4/4 | 1/2 | Hidden TrapNet |
| 28-014 | 2/2 | 0 | 0/2 | 4/4 | 1/2 | Selector rendition |
| 28-015 | 2/2 | 0 | 0/2 | 4/4 | 1/2 | Selector rendition |
| 28-018 | 2/2 | 0 | 0/2 | 4/4 | 0/2 | Unmarked AP streams; three incidental cases keyed only for 28-017 |
| 31-003 | 2/2 | 0 | 0/3 | 4/4 | 0/2 | veraPDF reverses the inequality |
| 31-016 | 2/2 | 0 | 0/3 | 4/4 | 1/2 | Form width miss; incidental width issue on a 31-022 positive |
| 31-030 | 2/2 | 0 | 0/3 | 4/4 | 1/2 | Binary CID-to-GID-zero mapping in a Form |

veraPDF 1.30.4 was run offline with `-f ua1 --format json` on all 806 inputs. It reported the matching profile rule on 13 of the 30 keyed negatives. Whole-file rejections based only on other clauses do not count. The versions, live and recorded outcomes, and individual disputes are in the audit files.

## Verification and coverage limits

- **Independent fixtures:** `own-tests/pdfs/` contains four PDFs per condition, from the included writer. They test the specified condition, not whole-document PDF/UA conformance. All 60 gave identical complete JSON when the CLI received a random extensionless copy in an otherwise empty directory. The same was true for 81 corpus inputs with targeted or secondary keys or tracked PDF files.
- **Unusual files:** `stress-pdfs/` contains one legal boundary construction per condition, assessed for the targeted structural property. Every stress case was checked before and after qpdf rewrote it with compressed object streams. The stress tests include nested name and number trees, qualified RDF, inherited page geometry, inline Flate image data and multibyte CMap fallback to a real glyph. All 75 independent and stress PDF containers passed `qpdf --check` without warnings; the Node test suite passed all 76 assertions reported as tests.
- **Structure and metadata:** Ruby and Warichu checks cover logical syntax, not rendered line geometry. Matterhorn cites ISO 32000-1 Table 338; that table refers to §14.8.4.4.4 and Table 339 for the detailed groups. Warichu's group is optional. The XMP rule checks the RDF identifier's URI and literal value, not separate prefix conformance. Invalid XML encoding and multiple conflicting document subjects are abstentions.
- **Font evidence:** 31-016 compares horizontal advances of displayed glyphs, plus explicit width entries of fonts used to render. ISO 32000-1 §9.7.4.3 distinguishes width from vertical displacement. The checker does not use a substitute program to manufacture comparable font widths when no glyph can be resolved. 31-030 also inspects invisible showing operators. System-specific substitute fonts, unsupported symbolic maps, unrecognized CMaps, CFF2 and Multiple Master Type 1 cases can abstain; the checker does not execute PostScript. The format code supports sfnt TrueType, CFF version 1 (including CID-keyed CFF), and the usual embedded Type 1 dictionary/CharString layout. It does not claim all legal font programs are decidable by this implementation.
- **Other abstentions:** qpdf could not read two intentionally malformed encryption fixtures without recovery. Unsupported stream or inline-image encodings are reported where needed. No targeted keyed result required abstention. A finding on one condition does not cancel an abstention elsewhere.

To reproduce the corpus layout, run each pinned suite's `generate.mjs OUTPUT` on a disposable working copy, with separate output subdirectories named `pdf-tests-tags`, `pdf-tests-meaning`, `pdf-tests-rest`, `pdf-tests-objects`, `pdf-tests-fonts`, `pdf-tests-fresh`, and `twins`. Use a disposable copy because the tags generator rewrites its own key. Pass the untouched checkout separately to the audit. For a live comparison, run `verapdf -f ua1 --format json --recurse GENERATED-CORPUS PINNED-REPOSITORY/ideas/first-model/series-ledger/evidence` to produce the optional `VERAPDF-JSON` input. The check command itself needs neither a checkout nor veraPDF.

## Normative sources

- [Matterhorn Protocol 1.1, checkpoints 02 and 06](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf).
- [ISO 32000-1, §14.8.4 and §§7.3, 7.7, 14.3](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/PDF32000_2008.pdf).
- [ISO 14289-1:2014, §§5 and 7.1](https://dap.berkeley.edu/sites/default/files/pdf_iso_standard-14289-1-2014-sponsored.pdf).
- [Adobe XMP Specification Part 1, data model and serialization](https://dl.photoprism.app/pdf/20120101-Adobe_XMP_Specification_Part_1.pdf).
- [Adobe Compact Font Format](https://www.adobe.com/content/dam/acom/en/devnet/font/pdfs/5176.CFF.pdf), [Adobe Type 1 Font Format](https://adobe-type-tools.github.io/font-tech-notes/pdfs/T1_SPEC.pdf), [Adobe CMap and CIDFont files](https://adobe-type-tools.github.io/font-tech-notes/pdfs/5014.CIDFont_Spec.pdf), and [Microsoft OpenType specification](https://learn.microsoft.com/typography/opentype/spec/).
- [Pinned corpus and answer keys](https://github.com/blackmath88/climbing-the-matterhorn/tree/65073ccd25b4837de3efe804aae166894ab3a630).

The checker uses no external font code. Static data in `data/` comprises [Adobe CMap Resources](https://github.com/adobe-type-tools/cmap-resources/tree/f5cf3bca7fdfeaceb77aa82847e974f2306c20b4), [Adobe Glyph List](https://github.com/adobe-type-tools/agl-aglfn/blob/4036a9ca80a62f64f9de4f7321a9a045ad0ecfd6/glyphlist.txt), reference encoding arrays transcribed from [PDF.js](https://github.com/mozilla/pdf.js/blob/b9c0951e2d3077092c032c47caa17a8227714a4c/src/core/encodings.js), and standard CFF and post glyph-name arrays from [FontTools](https://github.com/fonttools/fonttools/tree/9d16e6f8b80128236203ac41b7e528cd135b2580/Lib/fontTools). License notices are included.
