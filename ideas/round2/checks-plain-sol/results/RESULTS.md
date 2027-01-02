# Matterhorn PDF checks: benchmark results

The frozen checker found **3 of 32 held-out defects**, versus 28 of 33 while tuning. There were **zero alarms on 108 correct PDFs** in the original run, and stripping the tested generator traces did not change a single twin's condition decisions. This is evidence of conservatism on these specimens, not evidence that the checker has a zero false-positive rate in production or that the tuning result generalizes.

## Score and verification

| Group | Files | Correct files | Finds / planted defects | Correct files with alarms | Planted-condition abstentions |
|---|---:|---:|---:|---:|---:|
| Original tuning twins | 66 | 33 | 28 / 33 | 0 | 5 |
| Original held-out twins | 64 | 32 | 3 / 32 | 0 | 29 |
| Original tricky controls | 11 | 11 | none planted | 0 | n/a |
| Independent correct fixtures | 32 | 32 | none planted | 0 | n/a |
| Trace-stripped tuning twins | 66 | 33 | 28 / 33 | 0 | 5 |
| Trace-stripped held-out twins | 64 | 32 | 3 / 32 | 0 | 29 |
| Trace-stripped tricky controls | 11 | 11 | none planted | 0 | n/a |

- **Scoring**: A find requires the planted condition on the bad twin; any finding on a correct file is an alarm, even when it names another condition. Findings on bad twins for a non-planted condition are tracked separately and were also zero. Scoring is condition-level: locators and rationales are emitted, but locators were not matched against the key for credit.
- **Split**: Whole pairs only, stratified by condition using salted SHA-256 rankings with seed `matterhorn-checks/2027-01-01/v1`; 33 tuning pairs and 32 held-out pairs. The 11 public controls and 32 independent correct files were used to attack specificity before opening the held-out results. No rule was changed after the held-out run.
- **Trace stripping**: Removed 8 structure IDs and the ID tree, removed 5 off-role Alt entries on paragraph-like elements, changed 12 custom structure-role occurrences to opaque aliases without changing role-map endpoints, and removed the document Info dictionary reference in all 141 copies. Retained actual accessibility evidence, including XMP title, language, table attributes, genuine Figure/Link alternatives and ActualText. At 72 dpi, qpdf-rewritten copies had byte-identical Poppler rasters to the originals for all 141 pages. This tests those traces, not every generator signature.
- **Independent files**: 32 invented correct PDFs, 112 pages total, two to five pages per file, two text columns, compressed streams and object streams, two levels of form nesting, inherited resources, `/MCR` and `/OBJR`, and a multi-level ParentTree. The reader tests assert that page-local MCID 0 never mixes with another page's or a Form XObject's MCID 0. qpdf checked every file and Poppler rendered every page.
- **Isolation and failure**: A correct file and a positive specimen produced byte-identical CLI output when rerun under a random filename in an otherwise empty directory. A corrupt file produced JSON abstentions, a diagnostic on stderr and a nonzero exit.
- **Direct CLI run**: `check.mjs` ran as a separate CLI process on all 173 originals and all 141 trace-stripped twins and controls. Its output matched the in-process scorer interface, and the stripped and original findings and abstentions agreed by condition for every twin and control.

## Per-condition findings

Each cell is **finds / planted defects**, followed by planted-condition abstentions in parentheses. All 27 conditions had zero alarms on correct files in every group. The raw JSON in the archive also counts abstentions across all documents, not just for their planted conditions.

| Condition | Original tuning | Original held-out | Stripped tuning | Stripped held-out |
|---|---:|---:|---:|---:|
| 01-001 | 1/2 (1) | 0/1 (1) | 1/2 (1) | 0/1 (1) |
| 01-002 | 1/1 (0) | 0/2 (2) | 1/1 (0) | 0/2 (2) |
| 01-006 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 02-002 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 04-001 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 06-004 | 1/1 (0) | 1/1 (0) | 1/1 (0) | 1/1 (0) |
| 09-001 | 1/3 (2) | 0/3 (3) | 1/3 (2) | 0/3 (3) |
| 09-002 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 09-003 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 11-007 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 13-001 | 1/1 (0) | 0/2 (2) | 1/1 (0) | 0/2 (2) |
| 13-002 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 13-003 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 13-005 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 13-006 | 1/1 (0) | 1/1 (0) | 1/1 (0) | 1/1 (0) |
| 13-008 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 14-001 | 0/2 (2) | 0/1 (1) | 0/2 (2) | 0/1 (1) |
| 15-001 | 2/2 (0) | 1/1 (0) | 2/2 (0) | 1/1 (0) |
| 15-002 | 2/2 (0) | 0/1 (1) | 2/2 (0) | 0/1 (1) |
| 15-004 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 16-003 | 1/1 (0) | 0/2 (2) | 1/1 (0) | 0/2 (2) |
| 17-001 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 18-001 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 19-001 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 19-002 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 24-001 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| 28-001 | 1/1 (0) | 0/1 (1) | 1/1 (0) | 0/1 (1) |
| **Total** | **28/33 (5)** | **3/32 (29)** | **28/33 (5)** | **3/32 (29)** |

The three held-out findings were a generic title that did not identify the document (06-004), separately tagged components of one meaningful graphic (13-006), and a row header marked as a data cell (15-001), using the definitions in the [Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf). The 31/65 pooled count mixes tuning and held-out examples; it should not be used as evidence of improvement over the supplied 24/65 baseline.

## Record

The files were generated from [Climbing the Matterhorn](https://github.com/blackmath88/climbing-the-matterhorn), commit `b008822ff6b574c1ac0ba1092ab066441b158540`. Runtime: Node 24.24.0 and qpdf 12.3.2. The sorted SHA-256 list of the archive's `checks/**/*.mjs` files, hashed before first held-out scoring, is `da646837c40d3254dd70e086df37d334dc506a16060bae9e236498f3bdeec19f`.
