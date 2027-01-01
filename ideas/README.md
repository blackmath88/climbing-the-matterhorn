# Porting Solutions From Other Fields Into PDF Accessibility Checks and Repairs

## One-Page Summary for a Non-Programmer

Today's automated PDF accessibility checkers can verify whether a file has structural tags, but they miss almost everything that requires judging whether those tags tell the truth. On the 65 paired test documents in this repository, a standard PDF/UA validator catches only 2 of 65 planted defects, and three rule-based checkers together catch 10. Existing repair tools can fix flat fields like document title or alternative text, but cannot safely repair tables, lists, or reading order.

By stripping away PDF jargon, we mapped all 48 human-judged rules of the Matterhorn Protocol 1.1 and the repair problem into seven general problem shapes, searched 14 fields outside software testing for methods that already work in practice, and tested three of the strongest ideas blindly on the 141-file corpus (tuning only on half of the pairs and measuring the untouched half separately, with no AI models or paid APIs required).

### The Three Best Ideas (Proven With Running Code)

1. **Checking reading order like an archaeologist (`Harris-Matrix Partial-Order Verifier`, CARD-01):**
   Instead of guessing one rigid reading order for every page—which causes false alarms on sidebars, footnotes, and numbered cards—archaeologists record only indisputable "before/after" links and leave genuinely ambiguous items unlinked. Porting that idea to PDF reading order caught **5 of 5 unambiguous reading-order defects** across both halves (including comment annotations placed after the next instruction), **explicitly abstained on all 3 layouts known to be ambiguous** (sidebar, footnote, table caption), and produced **0 false alarms across all 76 correct files** (0/38 untouched, 95% CI 0.0%–9.3%).

2. **Auditing PDF tags like a forensic accountant (`Cross-Field Invariant Auditor`, CARD-02):**
   Forensic accountants catch errors by checking whether a record's declared label contradicts its actual contents. Checking whether declared PDF attributes match the visible page (for example, a list labeled "bulleted" whose visible labels are `1., 2., 3.`, a paragraph wrapping a pure drawing, or a table cell styled like its neighboring headers but tagged as plain data) found **14 of 14 targeted defects on the tuning half** (0/38 false alarms) and **10 of 12 on the untouched half** (83.3%, 95% CI 51.6%–97.9%; 1/38 false alarms, 95% CI 0.1%–13.8%; 0/6 on hard controls).

3. **Repairing tables, lists, and reading order with a forensic pixel seal (`Syndrome-Decoded Pixel-Sealed Repairer`, CARD-03):**
   Inspired by error-correcting codes and forensic chain-of-custody seals, this tool photographs every page before and after repairing the hidden tag structure, checks file integrity, and rolls back automatically if even a single pixel changes. On the blind corpus it repaired tables (row and column headers), lists (turning plain paragraphs into real list trees and fixing numbering attributes), reading order, figures, and notes: **10 of 10 repairs on the tuning half and 9 of 9 on the untouched half** (95% CI 66.4%–100%) stayed **100% pixel-identical at 120 dpi**, passed syntax validation, and matched the paired correct document's structure tree exactly (0/38 tuning false alarms, 1/38 untouched false alarms).

### What Surprised Us
- **How far zero-AI methods go when framed right:** Without any machine-learning model, three small scripts from archaeology, accounting forensics, and coding theory caught and repaired structural defects that today's checkers miss—and explicitly abstained where human judgment is genuinely needed.
- **Abstention eliminated every single reading-order false alarm:** Leaving sidebars, footnotes, and captions incomparable in a partial-order graph immediately solved the false-alarm problem that defeated the repository's existing geometry baseline.

### What Failed (Reported Honestly)
- **Word-list heuristics broke immediately on unseen files:** In Experiment 1, rules that guessed meaning from custom tag names (`02-002`) or English words inside alt text (`13-008`) scored 100% on the tuning half and **0 of 2 on the untouched half**. Pure structure-vs-surface invariants generalized cleanly (10/10 untouched); keyword guessing did not.
- **Real-world gaps remain:** Our skeptical review (`skeptical-review.md`) showed that real Word/InDesign PDFs often pack list bullets and text into a single stream block (requiring content-stream splitting, not just tag-tree edits), and often tag *every* table header cell as plain data (defeating sibling-header symmetry). Also, untouched sample sizes per condition are small (`n = 1` to `2`), so real-world validation on messy public PDFs is still needed.

### What to Try Next
1. **Test on real municipal PDFs with compressed streams and all-data tables**, adding a content-stream list splitter still guarded by the 120 dpi pixel seal.
2. **Pair the zero-AI core with one compact local vision model (such as PaddleOCR-VL-1.5 0.9B or Granite-Docling)** using cross-view zoom abstention (CARD-09) and reference-free omission scoring (CARD-10) for the genuinely visual/semantic conditions (`04-001` color status, `06-004` document title, `08-001` OCR errors, `13-002` link background cues).
3. **Add the 12 missing test pairs** specified in `new-tests.md` (scans, multi-tier tables, stretched brackets, JavaScript timing traps, and all-`TD` tables).

---

## Reproducing All Experiments and Isolation Tests

Run from the repository root (requires Node.js, `pdftoppm`, and `qpdf`; zero network calls or paid APIs):

```sh
# Prove mechanically that experiments cannot see keys, filenames, or sibling files
node --test ideas/experiments/blind-isolation.test.mjs

# Experiment 1: Accounting-Forensics Cross-Field Invariant Auditor (CARD-02)
node ideas/experiments/accounting-invariants/run.mjs

# Experiment 2: Harris-Matrix Partial-Order Reading-Order Verifier (CARD-01)
node ideas/experiments/harris-reading-order/run.mjs

# Experiment 3: Syndrome-Decoded Pixel-Sealed Structural Repairer (CARD-03)
node ideas/experiments/syndrome-repair/run.mjs
```

## Directory Map

- `ideas/shapes.md` — Stage 1: All 48 human-judged Matterhorn 1.1 conditions and the repair problem abstracted into 7 general shapes (+ `31-010` not fitting).
- `ideas/landscape.md` — Stages 2 & 3: Cross-field methods (3+ fields per shape) and 2025–2026 AI capability audit (8 opened primary sources + summary-only references).
- `ideas/cards.json` & `ideas/cards.md` — Stage 4: 14 idea cards across 14 source fields (7 zero-AI, 8 covering repair), updated with skeptical-review corrections.
- `ideas/experiments/` — Stage 5: Shared single-PDF inspector, blind 50/50 harness, mechanical isolation tests, and 3 runnable experiments.
- `ideas/new-tests.md` — Stage 6: 12 new twin test specifications missing from the current corpus.
- `ideas/skeptical-review.md` — Adversarial accessibility-expert and statistical critique with exact Clopper-Pearson 95% confidence intervals.

## After the first round: one reader for real files (1 January 2027)

The reader in `experiments/shared/` was replaced. It now handles several pages, nested marks, form XObjects, annotations and compressed files. `first-model/` holds the three rules of the other model, connected to the same reader.

| | Before | Now |
|---|---|---|
| False alarms on 145 newer font files | 44 | 0 |
| Font files the repair tool would change wrongly | 44 | 0 |
| 65 newer annotation files | none readable | all readable, 7 warnings |
| False alarms on the 76 correct twins | 1 | 0 |
| Defects found in the 65 twin pairs, by these checks | 29 | 29 |

The numbered-form fix was made after seeing the one file that failed, so that row is not a blind result. Six of the seven warnings concern a mark at the top of the page that is read last, in files made to show something else.

`node --test experiments/` runs the checks for all of this.
