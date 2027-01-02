# Ideas: what survived the experiments

The lab tried methods from other fields on invented PDFs with known faults. Tune-set scores are not new-document results, and none of these numbers changes the public score. The [coverage report](../docs/TEST-COVERAGE.md) distinguishes the two. Raw verdicts, page observations and answer keys are evidence; the active checker and repair are not in this folder.

## Ideas from other fields

| Idea and origin | Measured result and where it went |
|---|---|
| 01. Partial order from archaeology and stratigraphy | 5/5 unambiguous reading-order defects across both halves, abstained on all 3 ambiguous layouts, 0/76 false alarms (0/38 untouched); retained test prototype, not a general rule, because sidebars and footnotes have more than one defensible order. |
| 02. Cross-field invariants from forensic accounting | 14/14 tuned, 10/12 untouched, 1/38 false alarms untouched and 0/6 hard controls; the structure-only subset got 10/10 while words in role names or alternate text got 0/2. Keep the principle in the [file rules](../pdf-guide/filerules.mjs), not the word-list guesses; sibling comparison also misses tables with no tagged headers. |
| 03. Pixel-sealed repair from error correction and evidence handling | 10/10 tuned and 9/9 untouched targeted repairs matched their twins with identical 120 dpi pixels, with false alarms 0/38 and 1/38 respectively. The [repair tool](../pdf-repair/README.md) carries forward approval and the before/after check; a tag-only list repair cannot split a shared marked piece. |
| 04. Language from forensic stylometry | No separate score; the checker asks about the language of a passage, but short names and loanwords made a purely lexical decision too uncertain. |
| 05. Graphic grouping from optical music recognition | No separate score; group visible marks before judging their meaning, but do not assume that proximity proves a single figure. The checker asks about related graphics; the proposed notation graph was not implemented. |
| 06. Flash and timers from broadcast safety and embedded systems | No separate score; the checker can expose some animated content, but screen-dependent flicker still requires recording a specific viewer. |
| 07. Running headers from codicology | No separate score; repeated positions are a cue, not proof that text should disappear. The [repair history](../pdf-repair/GESCHICHTE.md) records the cases with tagged or untagged page furniture. |
| 08. Sequence alignment from GPS map matching | No separate score; fitting a plausible path cannot settle author intent, and no HMM alignment shipped. |
| 09. Zoom and second reads from radiology | No separate score; PDF Guide supplies an image, coordinates and tags and allows uncertain answers, but independent double-reading across zooms was not validated. |
| 10. Critical omissions from translation quality estimation | No separate score; ask if alternative text loses a decisive fact, not if its wording matches a reference. Still a proposal; adequacy belongs to human review. |
| 11. Reconstructing the surface from structural biology and inverse rendering | No separate score; a visually consistent reconstruction need not have the same meaning. The implemented check compares before/after pixels, not inferred semantics. |
| 12. Readback from aviation human factors | No separate score; the app exposes reading order and before/after output for review, but no closed-loop accessibility claim was measured. |
| 13. Visual-to-tag alignment from phonetics and speech alignment | No separate score; aligning visible and tagged spans is a useful diagnostic, but the proposed model-driven diff/patch was not validated. |
| 14. Risk-controlled queue from active learning and conformal risk control | No separate score; the app already needs human approval, but the small, synthetic sample cannot calibrate a statistical risk guarantee. |

## What the prototypes and exams measured

| Trial and origin | Result and decision |
|---|---|
| Keyed edition, editorial cross-references | 2/32 tuned and 2/33 untouched overall, no alarms (0/32, 0/44); match note markers to their nearby referents only with corroboration. It never validated navigation; production handles specific note and link cases, not this trial. |
| Score cues, music score order | 0/32 tuned, 2/33 untouched overall (2/3 targeted untouched), no twin alarms; a correctly ordered set of independent options produced a false alarm, so printed numbers are evidence rather than a verdict. |
| Series ledger, numbering consistency | 1/32 tuned and 1/33 untouched, no alarms (0/32, 0/44); a direct mismatch supports one local attribute change and no claim about spoken output. Two exact PDF examples remain as evidence. |
| Shared reader, following objects rather than names | After adding nested marks, pages, forms and compressed streams, false alarms and potentially wrong proposals fell from 44 to 0 on 145 font files; all 65 annotation files became readable, with 7 warnings; false alarms fell from 1 to 0 on 76 correct twins, and finds stayed at 29/65. This was a targeted rerun, not blind evidence. |
| Four rule checkers, ordinary engineering versus borrowing from other fields | Plain Sol: 28/33 tuned, 3/32 held out, 0/108 correct-file alarms; Far Sol: 11/32 tuned, 3/33 held out, 0/104 correct-file alarms. Plain GLM: 61/65; Far GLM: 63/65 (35/37 tuned, 28/28 held out, 0 alarms; the trace-stripped rerun was also 63/65). Its 24 generated controls were clean, repeated page mark IDs stayed separate, and renaming an isolated file did not change its result. The two higher scorers fell to 9/54 and 10/54 on new files; all four combined found 16/54 and raised 3/81 alarms. No clear gain from borrowing. The checker kept selected narrow rules and parser ideas, not the experimental batteries. |
| Two picture-plus-tag trials, visual inspection | Each found 62/65 and raised 3/76 alarms; the Neon run found 27/29 on 13 conditions without rules and had 0/11 alarms on hard controls. Both lost two title cases after metadata was stripped; permissible note placement was ambiguous. The checker now includes relevant metadata and questions. |
| Blind reading of the first fresh exam, separate readers | Four readers found 53/54 with 3/81 alarms, two of which may be genuine unkeyed defects; the missed link/icon case needed its visual meaning. Readers saw only one twin, knew the condition list, and froze answers before scoring. Results are not a model benchmark for real-world PDFs. |
| Saved-answer replays, artifact boundary and heading labels | The heading replay found 3 missing and 3 correct headings and excluded 1 emphasized line across 7 files. The artifact checker compares saved visible judgments with content ownership, not new model verdicts. The live checker uses the general page-plus-tags approach; both replays are retrospective. |

The four rule projects disagreed most on meaning, not syntax. Numeric strings, bold styling, names and nearby geometry are weak on their own; pruning generator traces is useful but cannot turn familiar fixture designs into unseen examples. Error intervals were wide: for example, 9/9 untouched repairs had an exact 95% interval of 66.4% to 100%.

## What remains useful

- **Current tools:** [PDF Guide](../pdf-guide/README.md), [PDF repair](../pdf-repair/README.md) and [PDF-Werkstatt](../pdf-werkstatt/README.md) are the entry points for actual use.
- **Evidence:** The [76 Neon page observations](round2/eyes-neon/page-observations.json) retain the original UTF-8 bytes and SHA-256 values by filename. The ZIP packager was only a transport step; the separate frozen answers and hashes remain in both visual trials. The early model adapter is gone; its separation of painted lines from the role tree lives on in the retained reader.
- **Research code:** The test-dependent detectors and readers, blinding/replay inputs, and scorers needed to interpret frozen answers remain. From the root, run `node --test ideas/experiments/*.test.mjs`; the two Sol rule suites also have `*.test.mjs` beside their checkers. Run `node --test heading-check.test.mjs` from `ideas/round2/eyes-sol`. Some older GLM self-tests assume their original scratch layout.
- **Design backlog:** Proposed stress pairs included OCR digit swaps and missing OCR tags, multi-tier or all-data-cell tables, ordered lists with absent or wrong numbering, an untyped running header, a stretched bracket, Roman and level-seven headings, a reversed article thread, a keyboard timeout and an unpaired beep. Look in the named [test sets](../docs/REPO-MAP.md) for what is actually implemented.
