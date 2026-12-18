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

## Status update · 16 December 2026

[Research status and Basel talking points](STATUS.md) record the public baseline at c432a71. The two receipts in reports/ are deterministic checks on H-designated conditions. PR #5 was still open at review. The detailed Matterhorn 1.1 tables match the 137 catalogue IDs and their designations (87 M, 48 H, 2 without a test). The introductory count differs. Keep the scoring cap of 135 separate from the 132 milestone and documentation of all 137 entries.

On the next receipt merge, refresh the dated README and status counts from reports/ and the PR state. Preserve the historical pilot and track experimental candidates separately. Review fixture independence and missing failures before awarding credit. No scanner, score, deployment or dependencies changed in this documentation pass.

## Public report and review inbox

See [MISSIONS.md](MISSIONS.md). Baseline 98991f1, Node 24. Run `node --test tests/mission.test.mjs tests/deploy-gate.test.mjs` and `node scripts/build-report.mjs`. The report and local triage use Node built-ins only. Run the reviewer from a separate trusted main checkout. Do not run PR code on the review host. The workflow and Worker config require owner-side activation. No deployment or persistent agent was verified here. Keep the Foldkit app and Alchemy deployment guard intact.


## pdf-check · standalone review example (17 December 2026)

See [review](../review/README.md). Synthetic only, outside the evidence ledger and Foldkit runtime. Node and Python checks passed with pypdf 6.21.4 and pypdfium2 5.13.0 for the tag edits, pixel isolation, rejected change and loopback stub. Browser checks pending because Chromium was unavailable. No external model, deployment or repository-wide npm checks were run.

## pdf-check · 18 December 2026

The workbench and standalone review use pdf-check. Keep the v1 schema identifiers and PASSHOEHE_* settings compatible with 60dea27. Earlier screenshots and evidence retain the original name. The opening screen explains local storage and optional external text sharing before file selection.

## pdf-check · product experience 01 (18 December 2026)

Branch `feat/pdf-check-product-experience` from `e2a3d26`. UI layer only: `workbench/ui/` (new `review-model.ts`, `primitives.ts`, rewritten `main.ts` and `styles.css`), `workbench/tests/review-model.test.ts`, `workbench/tests/screens.mjs`, extended `workbench/tests/journey.mjs`. Engine, server, approval digests and post-write validation are unchanged. Evidence: `workbench/evidence/screens/` (journey), `viewports/` (five sizes, light and dark), `baseline/` (before). Checks: typecheck, `npm test` 8/8, build, `workbench:build`, `workbench:test` 67/67, `workbench:journey` 29/29. The outstanding XMP default-namespace fix from 60dea27 was not re-reviewed in this session.
