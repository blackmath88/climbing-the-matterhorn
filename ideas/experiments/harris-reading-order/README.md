# Experiment 2: Harris-Matrix Partial-Order Reading-Order Verifier (CARD-01)

- **Source field:** Archaeology & Stratigraphy (Harris Matrix sparse precedence DAGs)
- **Needs AI model:** No (pure Node.js over a single opaque PDF buffer)
- **Run command (from repo root):**
  ```sh
  node ideas/experiments/harris-reading-order/run.mjs
  ```

## Method
Instead of forcing one total reading order (which caused the existing geometry baseline to miss 3/6 `09-001` swaps and trigger 4 good-twin + 1 control false alarms), this verifier constructs a sparse Directed Acyclic Graph (DAG) containing ONLY indisputable local precedence edges `(u -> v)`:
1. **Explicit ordinal precedence (`1 -> 2 -> 3 -> 4`):** Sequential numbered siblings in the same container must follow numerical order regardless of 2D grid geometry (handles numbered refund slips without false alarms).
2. **Same-column vertical stack & full-width band precedence:** Vertically separated siblings with strong horizontal overlap (`>= 65%`), or a full-width band (`>= 68%` content width) above/below other blocks, must follow top-to-bottom order.
3. **Balanced multi-column left-to-right precedence:** Side-by-side siblings of balanced width (`ratio >= 0.70`) must read left-to-right.
4. **Annotation anchor precedence (`28-001`):** Non-Link/non-Widget annotations anchored beside a printed text block must not be stranded after a subsequent printed instruction below that anchor.
5. **Principled abstention:** Floating attachments where multiple reading conventions coexist (narrow sidebars with width ratio `< 0.70`, `<Caption>`, `<Note>`) are left incomparable in the DAG and emit `abstain` when no strict edge is violated.

## Blind Evaluation Results (Fixed Seed `20270101`, Stratified 50/50 Split)

| Split | Target Defects Found | Missed | Abstained | False Alarms on ALL Correct Files | Good-Twin FP | Hard-Control FP | Correct Abstentions |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Tuning half** (33 pairs, 5 controls) | **2 / 4** | **0** | 2 | **0 / 38** (0.0%) | 0 / 33 | 0 / 5 | 6 |
| **Untouched half** (32 pairs, 6 controls) | **3 / 4** | **0** | 1 | **0 / 38** (0.0%) | 0 / 32 | 0 / 6 | 5 |

### Per-Condition Breakdown
- **Tuning half:** `09-001` found 1/3, missed 0, abstained 2 (the two `ambiguous` sidebar & footnote pairs); `28-001` found 1/1, missed 0, abstained 0.
- **Untouched half:** `09-001` found 2/3, missed 0, abstained 1 (the `ambiguous` table-caption pair); `28-001` found 1/1, missed 0, abstained 0.
- **Comparison against existing geometry baseline:** Across all 6 `09-001` pairs + 2 `28-001` pairs + 76 correct files, the Harris-Matrix DAG catches **5/5 unambiguous defects (0 misses)**, abstains on **3/3 corpus-marked ambiguous pairs**, and produces **0/76 false alarms** (vs. 5 false alarms for the existing geometry baseline).
