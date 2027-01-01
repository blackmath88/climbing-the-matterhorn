# Experiment 1: Accounting-Forensics Cross-Field Invariant Auditor (CARD-02)

- **Source field:** Accounting Forensics & Fraud Detection (ledger reconciliation / cross-field consistency invariants)
- **Needs AI model:** No (pure Node.js over a single opaque PDF buffer)
- **Run command (from repo root):**
  ```sh
  node ideas/experiments/accounting-invariants/run.mjs
  ```

## Method
Inspects one isolated PDF at a time (no key, no filenames, no sibling file) and cross-checks declared PDF structure metadata against empirical surface content footprints inside each element:
1. `01-006`: `ListNumbering` attribute vs. literal `<Lbl>` glyph pattern (decimal numerals vs. bullets).
2. `02-002`: Custom `/RoleMap` name vs. mapped standard target semantics.
3. `13-001`: Non-`Figure` tag (`<P>`, etc.) wrapping pure vector paths + `/Alt` with zero text.
4. `13-005` / `13-008`: `<Figure>` `/ActualText` vs. `/Alt` channel mismatch (multi-word description in `/ActualText`; outlined-text cue in `/Alt` without `/ActualText`).
5. `15-001` / `15-002`: Table row-0 and col-0 cells tagged `<TD>` alongside sibling `<TH>` headers with header typography.
6. `15-004`: Prose sentences stacked inside a 1-column or headerless `<Table>`.
7. `16-003`: Consecutive `<P>` siblings with uniform bullet or sequential decimal markers outside any `<L>`.
8. `19-001`: Non-`Note` container (`<Div>`) retaining a note-style `/ID`.
9. `24-001`: Non-interactive `<Form>` tag lacking `/PrintField` and lacking any Widget annotation.

## Blind Evaluation Results (Fixed Seed `20270101`, Stratified 50/50 Split)

| Split | Target Defects Found | Missed | Abstained | False Alarms on ALL Correct Files | Good-Twin FP | Hard-Control FP |
|---|---:|---:|---:|---:|---:|---:|
| **Tuning half** (33 pairs, 5 controls) | **14 / 14** (100%) | 0 | 0 | **0 / 38** (0.0%) | 0 / 33 | 0 / 5 |
| **Untouched half** (32 pairs, 6 controls) | **10 / 12** (83.3%) | 2 | 0 | **1 / 38** (2.6%) | 1 / 32 | 0 / 6 |

### Per-Condition Breakdown (Untouched Half)
- **100% generalized (10/10):** `01-006` (1/1), `13-001` (1/1), `13-005` (1/1), `15-001` (1/1), `15-002` (2/2), `15-004` (1/1), `16-003` (1/1), `19-001` (1/1), `24-001` (1/1).
- **Missed on untouched half (2/2):** `02-002` (0/1) and `13-008` (0/1). Both misses expose a clear boundary: pure structural-vs-surface invariants generalize cleanly across layouts and languages, whereas lexical keyword heuristics on custom RoleMap names (`02-002`) or alt-text wording (`13-008`) are brittle across languages and authoring styles.
- **False alarm on untouched half (1/38):** One good twin outside the paired target set triggered a false alarm; 0/6 hard controls false-alarmed.
