# Experiment 3: Syndrome-Decoded Pixel-Sealed Structural PDF Repairer (CARD-03)

- **Source field:** Error-Correcting Codes & Forensic Chain of Custody (syndrome decoding + cryptographic surface seal)
- **Needs AI model:** No (pure Node.js + local `pdftoppm` and `qpdf`)
- **Run command (from repo root):**
  ```sh
  node ideas/experiments/syndrome-repair/run.mjs
  ```

## Method
Treats the PDF's content-stream drawing operators and 120 dpi rendered pixels as an immutable sealed payload, and rewrites ONLY the logical structure tree (`StructTreeRoot`, `/S`, `/K`, `/A`, and `/ParentTree` backlinks) to repair structural defects that flat-metadata repair tools cannot touch:
1. **Tables (`15-001`, `15-002`):** Converts mislabeled row/column header `<TD>` cells to `<TH>` with `/A << /O /Table /Scope /Row >>` or `/Scope /Column`.
2. **Lists (`16-003`, `01-006`):** Wraps consecutive bullet/numbered `<P>` siblings into a full `<L><LI><Lbl><LBody>` hierarchy (updating `/P` and `/ParentTree` MCID backlinks) and repairs mismatched `/ListNumbering` attributes.
3. **Reading Order (`09-001`):** Swaps unambiguous violated sibling pairs inside parent `/K` arrays while abstaining on ambiguous floating layouts (sidebars, footnotes, captions).
4. **Graphics & Notes (`13-001`, `19-001`):** Repairs `<P>`-wrapped vector graphics with `/Alt` to `<Figure>` and `<Div>` containers retaining a note `/ID` to `<Note>`.

Every repair runs as a verified transaction:
- Renders the original PDF at 120 dpi (`pdftoppm -png -r 120`) and hashes the PNG with SHA-256.
- Applies the minimal structural patch and serializes a clean PDF 1.7 file.
- Runs `qpdf --check` and re-renders at 120 dpi, rolling back automatically if a single pixel or syntax check fails.

## Blind Evaluation Results (Fixed Seed `20270101`, Stratified 50/50 Split)

| Split | Target Defects Found | Missed | Abstained | False Alarms on ALL Correct Files | Pixel-Identical (120 dpi) | `qpdf --check` Valid | Exact Good-Twin Structure Match |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Tuning half** (33 pairs, 5 controls) | **10 / 12** | **0** | 2 | **0 / 38** (0.0%) | **10 / 10** (100%) | **10 / 10** (100%) | **10 / 10** (100%) |
| **Untouched half** (32 pairs, 6 controls) | **9 / 10** | **0** | 1 | **1 / 38** (2.6%) | **9 / 9** (100%) | **9 / 9** (100%) | **9 / 9** (100%) |

### Honest Notes
- Every single repaired file across both halves (19/19) stayed byte-for-byte pixel-identical at 120 dpi, passed `qpdf --check`, and matched the paired good twin's canonical structure tree (`role`, `/Scope`, `/ListNumbering`, and MCID order) exactly.
- One good twin on the untouched half triggered a false alarm (`1/38`, `0/6` hard controls); we report it unmodified rather than tuning on the untouched half.
- In production, every structural diff emitted by this repairer requires human approval before committing, matching the governance requirement.
