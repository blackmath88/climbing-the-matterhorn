# Evaluation scorecard

The [pinned twin corpus](https://github.com/blackmath88/climbing-the-matterhorn/tree/b008822ff6b574c1ac0ba1092ab066441b158540/twins) has 65 pixel-identical good/bad pairs and 11 separately authored controls. The split kept pairs together: SHA-256 ordering with seed `matterhorn-paired-holdout-v1:2027-01-01`, half (rounded down) per condition first, then the ranked odd-stratum remainders until 32 pairs were reserved for tuning. The other 33 were not opened or scored during rule development. The public README's summaries mean this was a case-level held-out experiment, not a fully blind external test.

| Evaluation | Finds / planted defects | False alarms / correct files | Off-target calls on bad files | Reader errors |
|---|---:|---:|---:|---:|
| Original tuning | 11 / 32 | 0 / 32 | 0 | 0 |
| Original holdout | 3 / 33 | 0 / 33 | 0 | 0 |
| Original hard controls | Not applicable | 0 / 11 | Not applicable | 0 |
| Independent files, including eight challenges | Not applicable | 0 / 28 | Not applicable | 0 |
| Trace-stripped tuning | 11 / 32 | 0 / 32 | 0 | 0 |
| Trace-stripped holdout | 3 / 33 | 0 / 33 | 0 | 0 |
| Trace-stripped hard controls | Not applicable | 0 / 11 | Not applicable | 0 |

Across the 13 requested conditions, the denominators are 14 tuning and 15 holdout defects, so recall in that scope was 11/14 and 3/15. On the full corpus, with a miss costing as much as an alarm, the tuning cost was 21 and the holdout cost was 30, versus 32 and 33 for always abstaining. The earlier 24-find figure is a stated reference, not a result reproduced by this detector. The rules here were not combined with that checker; a combined score cannot be inferred. Zero observed alarms on a small, partly tuned dataset is not a guarantee of zero alarms on new PDFs.

## By condition

Entries are **finds / planted defects**, followed by **A** for the number of those defects the checker explicitly abstained on, or **U** for defects outside the implemented scope. All conditions recorded **zero alarms** on original and trace-stripped correct files, including controls. A case not reported by an active rule is never called a pass. Counts are by document and condition, not by number of objects flagged.

| Condition | Tuning | Holdout | Trace-stripped tuning | Trace-stripped holdout |
|---|---:|---:|---:|---:|
| 01-001 | 0/1, A1 | 0/2, A2 | 0/1, A1 | 0/2, A2 |
| 01-002 | 0/1, A1 | 0/2, A2 | 0/1, A1 | 0/2, A2 |
| 01-006 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 02-002 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 04-001 | 1/1 | 1/1 | 1/1 | 1/1 |
| 06-004 | 0/1, A1 | 0/1, A1 | 0/1, A1 | 0/1, A1 |
| 09-001 | 0/3, U3 | 0/3, U3 | 0/3, U3 | 0/3, U3 |
| 09-002 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 09-003 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 11-007 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 13-001 | 0/1, U1 | 0/2, U2 | 0/1, U1 | 0/2, U2 |
| 13-002 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 13-003 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 13-005 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 13-006 | 1/1 | 1/1 | 1/1 | 1/1 |
| 13-008 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 14-001 | 2/2 | 1/1 | 2/2 | 1/1 |
| 15-001 | 0/1, U1 | 0/2, U2 | 0/1, U1 | 0/2, U2 |
| 15-002 | 0/2, U2 | 0/1, U1 | 0/2, U2 | 0/1, U1 |
| 15-004 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 16-003 | 0/2, U2 | 0/1, U1 | 0/2, U2 | 0/1, U1 |
| 17-001 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 18-001 | 1/1 | 0/1, A1 | 1/1 | 0/1, A1 |
| 19-001 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 19-002 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 24-001 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |
| 28-001 | 0/1, U1 | 0/1, U1 | 0/1, U1 | 0/1, U1 |

For the rows marked U, the [Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf) covers inappropriate structure tags or attributes (01-006), a custom role mapped to the wrong meaning (02-002), incorrect tag reading order (09-001), meaningful non-text graphics missing Figure (13-001), a Figure using literal replacement where a description is appropriate (13-005), a Figure missing literal replacement for text-like content (13-008), missing row or column header tags (15-001/15-002), a table tag on content that is not tabular (15-004), an untagged list (16-003), missing Note or Reference on notes and references (19-001/19-002), missing PrintFields for a printed form (24-001), and wrong annotation reading order (28-001).

## Trace removal and evidence limits

The scrubber removes document Info and XMP references, structure IDs and ID-tree entries, and alternate descriptions left on generic nodes whose own paint is solely graphic. It renames custom RoleMap tokens without changing the map's meaning, saves every copy under an opaque filename, and rewrites with compressed object streams, which can renumber objects. It keeps semantic inputs such as ActualText, language, Figure and Link alternatives, artifact attributes and page content. This intervention does not erase authoring style, font choice, layout or every conceivable producer feature; it tests specific disclosed traces. All 141 rewritten copies passed qpdf checks, and their per-document Poppler rasters at 48 dpi matched their source files byte for byte. The original twin generation supplied the planted decisions; the score is not a new human review of those PDFs.

The holdout contains several failure shapes the tuned witnesses do not attempt: a tagged ornament or running title rather than a folio, an independent instruction swallowed by a marginal note rather than a quotation, and a running footer rather than a standalone labeled fraction. This gap is a concrete reason not to extrapolate from tuning recall. No detector changes were made after scoring those cases. The new 01-002 paraphrase fixture had already caused that detector to be removed before the holdout run.

[Original scores and finding locators](original.json) and [trace-stripped scores and finding locators](trace-stripped.json) contain exact outputs, including correct-file abstentions, unsupported cases, misses and reader errors. The frozen `rules.mjs` SHA-256 is `71c401fbe68736c507dadd704a306aa7b921c0cd0fec68b0582ac62e79f4fd7a`.
