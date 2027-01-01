# Skeptical Review: Attacking Our Favourite Idea

Before finalizing the deliverables, we attacked our favourite idea—**CARD-03 (Syndrome-Decoded Pixel-Sealed Structural Repairer)** and the **CARD-01 / CARD-02** detectors feeding it—from two adversarial perspectives: a sceptical accessibility expert and a statistician.

## Attack 1: Sceptical Accessibility Expert

1. **Single-MCID lists break the "never touch content streams" assumption.**
   - *Critique:* In `twins/`, `16-003` bad twins keep separate MCIDs for each list marker (`•`, `1.`) and its body text inside each `<P>`. That let Experiment 3 build `<LI><Lbl><LBody>` purely by editing `StructTreeRoot` and `ParentTree`. In real-world PDFs exported from Word or InDesign, a flattened list item is usually a single MCID containing `"1. Submit the form"`. Splitting that MCID into `<Lbl>` and `<LBody>` requires rewriting `BDC`/`EMC` markers inside the page content stream—not just indirect structure objects.
   - *Correction applied:* Updated CARD-03's breaking assumption and `ideas/README.md` to state explicitly that `StructTreeRoot`-only list repair works only when label and body already occupy separate MCIDs; single-MCID list items require a content-stream `BDC`/`EMC` splitter (still verifiable under the 120 dpi pixel-hash seal).

2. **Tables with zero `<TH>` cells defeat the sibling-symmetry rule.**
   - *Critique:* Experiments 1 and 3 require at least one sibling `<TH>` in row 0 or column 0 (`row0TH >= 1` / `col0TH >= 1`) to avoid false alarms on layout grids. In real public-sector PDFs, authors frequently leave *every* cell in a table as `<TD>`. Our rule silently passes those tables.
   - *Correction applied:* Added adversarial test #4 (`15-001-all-td-table-no-sibling-th`) to `ideas/new-tests.md` and scoped CARD-02/CARD-03 honestly: sibling-symmetry catches partial header omissions with near-zero false alarms, while all-`<TD>` tables require a stronger typographic/border/header-distribution classifier (with human confirmation).

3. **Good-twin structure match + `qpdf --check` is NOT PDF/UA conformance or screen-reader proof.**
   - *Critique:* `qpdf --check` proves PDF syntax validity and `pdftoppm` proves pixel identity, but neither runs a full PDF/UA-1 validator (veraPDF) or tests real assistive technology (NVDA, JAWS, VoiceOver).
   - *Correction applied:* Every report explicitly states that no PDF/UA conformance or AT behavior is claimed—only pixel identity, PDF syntax validity, and canonical structural parity with the paired good twin.

## Attack 2: Sceptical Statistician

1. **Small untouched-half sample sizes produce wide confidence intervals.**
   - *Critique:* Calling `10/12` "83.3%" or `9/9` "100%" without uncertainty intervals overstates precision when each condition has only `n = 1` or `n = 2` pairs on the untouched half.
   - *Exact Clopper-Pearson 95% confidence intervals (untouched half):*
     - Experiment 1 (`accounting-invariants`): recall `10/12 = 83.3%` (95% CI `[51.6%, 97.9%]`); false alarms `1/38 = 2.6%` (95% CI `[0.1%, 13.8%]`).
     - Experiment 2 (`harris-reading-order`): recall `3/4 = 75.0%` including 1 abstention (95% CI `[19.4%, 99.4%]`), or `5/5 = 100.0%` across both halves' unambiguous defects (95% CI `[47.8%, 100.0%]`); false alarms `0/38 = 0.0%` (95% CI `[0.0%, 9.3%]`).
     - Experiment 3 (`syndrome-repair`): recall `9/10 = 90.0%` including 1 abstention (95% CI `[55.5%, 99.7%]`); false alarms `1/38 = 2.6%` (95% CI `[0.1%, 13.8%]`); pixel-identical + exact structure match `9/9 = 100.0%` (95% CI `[66.4%, 100.0%]`).
   - *Correction applied:* Reported exact Clopper-Pearson 95% CIs alongside raw counts in `ideas/README.md` so no small-sample percentage is presented as a tight population estimate.

2. **Single synthetic generator limits external validity.**
   - *Critique:* All 141 twins come from `twins/pdf.mjs` (uncompressed content streams, single-page notices, two Lato font subsets). Real municipal PDFs have compressed streams, Form XObjects, multi-page tables, scans, and arbitrary producer quirks.
   - *What failed immediately even inside the twins:* Lexical keyword heuristics (`02-002` custom RoleMap names and `13-008` alt-text phrasing) hit `100%` on the tuning half and dropped to `0/2` on the untouched half.
   - *Correction applied:* Removed `02-002` and `13-008` from the list of reliable zero-AI accounting invariants in CARD-02's scope notes and moved them explicitly to multilingual semantic/VLM territory (CARD-09 / CARD-10).
