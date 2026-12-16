# Inherited pilot baseline

One meter per independently demonstrated Matterhorn condition. The 137-row project catalogue includes 87 machine-designated rows, 48 human-designated rows and two with no test required. The engineering milestone is 132 independently demonstrated paths. The two Swiss documents are practice inputs.

In a 1,000-file Basel sample, 103 conditions were mapped to executable checks. Of the 137 rows, 26 produced an outcome and 11 produced at least one pass or fail. 78 mapped veraPDF rows had no run outcome in that sample. The adapter already exists. Match existing validator reports by file hash and profile/version before writing checks. Start independent reproduction with 28-016, 31-022 or 31-023. Verify known violations and benign controls. Track reviewer-completed paths separately. Public receipt count starts independently of the inherited implementation.

[Engineering tracker](https://github.com/blackmath88/accessibility-red-team/issues/172) · [Pinned aggregate matrix](https://github.com/blackmath88/accessibility-red-team/blob/0b7a24cbfcebadf1e21594f6efefd52234d987c3/docs/build/PILOT_137.md). Matrix fields in data/conditions.json use the Basel after-run. Source links require collaborator access.

## 14-004 heading numerals: ported check and public receipt (2026-12-16)

- Implemented: `src/headingNumerals.ts` is a port of accessibility-red-team `quality/src/checks/structure/Headings.ts` (`checkHeadingNumerals`) at 321585cab89e. `scripts/check-14-004.mjs` reads the structure tree and role map with `qpdf --json=2`.
- Controls: `scripts/fixtures-14-004.mjs` downloads veraPDF-corpus bb75f4f0 `7.4.2-t01-pass-a.pdf` (SHA-256 pinned) and writes three variants with qpdf `--update-from-json --deterministic-id`. Hashes were identical on qpdf 12.4.2 and 12.4.3.
- Verified: ported and inherited checks agreed on 34 of 34 files (18 pass, 5 fail, 11 inapplicable, same evidence pointers). The files were the public variants, the inherited romanHeading mutants and benign twins, the inherited structure fixtures and the veraPDF 7.4 headings files.
- Receipt: `reports/14-004.json` is rebuilt by `npm run receipt:14-004`. All four cases cite public inputs only.

## 14-005 seventh-level headings: ported check and public receipt (2026-12-16)

- Implemented: `checkSeventhLevel` was added to `src/headingNumerals.ts`, ported from the same upstream file and commit as 14-004. `parseHeadingName` now also returns the level. `scripts/check-14-005.mjs` reuses the 14-004 tree reader.
- Controls: `scripts/fixtures-14-005.mjs` renames the source's `/H3` to `/H7` (with and without a mapping to `/H6`: pass), to `/Heading7` mapped to `/H6` (fail) and to `/Heading_VIII` mapped to `/P` (fail). The unchanged source has no sixth level, so 14-005 is inapplicable to it and it is not a control.
- Verified: ported and inherited checks agreed on 39 of 39 files for both 14-005 (3 pass, 3 fail, 1 cantTell, 32 inapplicable) and 14-004. The 14-004 fixture hashes are unchanged after the shared builder refactor. Fixture hashes were identical on qpdf 12.4.2 and 12.4.3.

## 08-002 OCR text tagged: ported check and public receipt (2026-12-16)

- Implemented: `src/ocrText.ts` ports `quality/src/checks/structure/OcrText.ts` and the content-stream tokenizer `ContentStream.ts` from accessibility-red-team at 0b7a24cbfceb (branch `factory/night-137-2026-12-07`; the check is not on main). `scripts/check-08-002.mjs` reads objects and decoded streams with qpdf (`--json-stream-data=inline --decode-level=generalized`, as upstream).
- Kept from upstream for parity, and limits of the check: OCR text means rendering mode 3 text on a page that paints an image XObject with `Do`. MCIDs are matched against the whole structure tree, not per page. Form XObject content and inline images are not examined. Only a single `/Contents` stream reference is read; a `/Contents` array is skipped. The byte position is the operator's first occurrence in the stream.
- Fixed in the shared reader: qpdf exit code 3 (success with warnings) is now accepted. Before, `check-14-004.mjs` threw on damaged but readable files.
- Controls: `scripts/fixtures-08-002.mjs` uses veraPDF-corpus bb75f4f0 `7.21.3.3-t01-pass-a.pdf` (pass: tagged invisible text, no image). It adds a 1x1 image XObject painted with `Do` (pass), then also removes the structure tree's references to the invisible text's MCID (fail).
- Verified: ported and inherited checks agreed on all 297 veraPDF PDF_UA-1 files for 08-002 (14 pass, 283 inapplicable), 14-004 (134 pass, 163 inapplicable) and 14-005 (297 inapplicable), and on the three 08-002 controls.
