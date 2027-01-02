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

## Test files and looking models (2027-01-01)

- Implemented: test sets for 133 conditions, four rule checkers and two visual trials as experiments under `ideas/round2/`. Nothing in `src/`, `reports/` or the score changed.
- Verified: every generator gives identical files in two runs. qpdf reads all files except two that lack the encryption permissions entry on purpose. veraPDF was run on all 804 files. Results per condition are in [TEST-COVERAGE.md](TEST-COVERAGE.md).
- Added on 2 January: `pdf-guide/` (checker with a German report) and `pdf-last-rules/` (15 machine conditions). On 36 long unseen documents they found 77 of 82 mistakes together with four blind readers.
- Open: in 7 conditions some unseen mistakes were missed (03-002, 12-001, 13-002, 15-005, 17-002, 28-013, 31-030). No person has reviewed the answer keys. Both fresh exams are now public and can't be reused as unseen tests.

## State on 2 January 2027, evening

- The checker found 66 of 70 and the repair fixed 46 of 70, with 3 wrong, in the fourth secret exam. Code frozen at `780e3e2`. Numbers can be recomputed with `node exam/score.mjs long5`.
- Open: the three wrong repairs (caption beside its figure twice, a short replacement text that removes a longer description), no human review of any answer key, no judged run on real PDFs.
- Read [RETROSPECTIVE.md](RETROSPECTIVE.md) before spending more on this. All exams are public now and can't serve as unseen tests again.
