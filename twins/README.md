# PDF twins

Sixty-five pairs and eleven hard controls for testing 27 Matterhorn Protocol 1.1 conditions. The first wave contributes 27 pairs and four controls; its 58 PDFs are preserved byte for byte. The second wave adds 38 pairs and seven controls. Each pair is the same one-page municipal notice in two PDFs: it has the same paint operations in the same order, but one accessibility-tagging decision changes. The notices and municipalities are invented. The corpus covers German (including umlauts and ß), French and English.

## Run offline

From the folder containing `twins/`:

```sh
node twins/generate.mjs out
node twins/reviewer-sheet.mjs out
node --test twins/twins.test.mjs
TWINS_EXTERNAL_QA=1 node --test twins/twins.test.mjs
node twins/baseline.mjs out/boxes.json > predictions.json
node twins/score.mjs predictions.json out/key.json
node twins/score.mjs --all-bad out/key.json
```

The generator uses only Node built-ins and bundled fonts and makes no network calls. The original wave was verified on Node 25.8.2; the expanded corpus was verified on Node 20.20.2. The optional external test needs qpdf, pdffonts and pdftoppm. The PDFs are not tracked in Git: regenerate them to get the same bytes. The matching `key.json` and `boxes.json` are at the root of `twins/`. The scoring script defaults to that bundled key if no second argument is given; the baseline likewise defaults to the bundled geometry.

## Second wave

| Conditions | Planted decisions (two pairs per condition) |
|---|---|
| 19-001, 18-001, 13-003 | Note to Div with the note ID retained; Pagination artifact to Layout artifact; Caption to paragraph. |
| 01-006, 02-002, 09-002, 09-003 | Decimal to disc attribute on the same list; wrong target for the same custom role; correct paragraph moved inside the wrong parent; wrong local custom-role choice under an unchanged map. |
| 04-001, 06-004, 11-007 | Omit the textual color status for one item; replace only the identifying XMP title; set one passage’s language to the wrong language. |
| 13-002, 13-005, 13-006, 13-008 | Omit the background cue from a Link alternative; move an identical figure description from Alt to ActualText; split one figure into separately meaningful tags; omit literal replacement text for outlined letters. |
| 15-004, 17-001, 19-002, 24-001, 28-001 | Impose a tabular model on prose; formula to generic span; reference marker to generic span; remove a Form tag’s PrintField dictionary; move a comment annotation after the next printed instruction in structure order. |

See `wave-two-review.md` for the skeptical review, tested scope and remaining limitations, and `not-twinnable.md` for exclusions and scope boundaries. The answer key adds `wave` and `alsoArguable` for the new cases and retains `ambiguous` with reasons. The closed-world expected verdict is condition-level; it is not a claim that the file passes any standard.

### Blind human review

Open `reviewer-sheet.html` in a browser. The standalone page embeds all PDFs with opaque download names, gives a visual description and tag-order summary, and asks one question for each file. The order is shuffled reproducibly. Export your answers before reloading or closing the page; answers are held only in the open page. Give reviewers **only the HTML**, not the ZIP, filenames from `generate.mjs`, or the key. On the evaluator side, run:

```sh
node twins/score.mjs reviewer-answers.json out/key.json
```

## Cases and evidence

| Condition | Pairs | Planted decision |
|---|---:|---|
| 09-001 | 6 | Swap two siblings in one structure element. Layouts: two columns, sidebar, table caption, footnote, full-width heading between column bands, and paper refund slip. |
| 14-001 | 3 | Tag one visual section heading as P instead of H2. |
| 15-001 | 3 | Tag one row header as TD instead of TH; drop the now-inapplicable Row scope. |
| 15-002 | 3 | Tag one column header as TD instead of TH; drop the now-inapplicable Column scope. |
| 16-003 | 3 | Replace one L with ordinary paragraphs. Its LI, Lbl and LBody semantics disappear, but the marker and body text keep their paint order. |
| 13-001 | 3 | Tag a meaningful vector drawing as P instead of Figure. Its alternative text remains, isolating the role change rather than testing missing alt text. |
| 01-001 | 3 | Promote a footer, folio or ornament from Artifact to tagged P. |
| 01-002 | 3 | Demote one consequential sentence from P to Artifact. |

The hard controls are a large bold conclusion that does not head a section, a card grid that is not tabular data, numbered cards that should be read out of geometric order, and a prominent wave drawing that is purely decorative. In the first render review, the sidebar needed a stronger cue than “Bon à savoir”; its final heading means “After pickup.” The divider sample was too sparse to resemble a real notice, so it now separates the opening information from a counter-services section. The sidebar, table-caption and footnote pairs remain marked ambiguous because other plausible reading conventions exist. Do not treat them as equally strong evidence.

The key labels **expected condition-level outcomes**, not observed conformance or actual assistive-technology behaviour. It gives the object number, structure path and role of each affected element that exists, names removed or absent elements separately, and identifies the content stream and zero-based marked sequence for every affected block. A null MCID is intentional for an artifact. `intendedReadingOrder` is the author’s order in both twins, including content omitted from the bad tag tree. `taggedReadingOrder` reports the emitted structure order. Boxes are in PDF points, with the origin at the lower left and page numbers starting at one. Text boxes bound the painted glyphs; a graphic gets its diagram envelope and intended description. List labels and note references have separate boxes and locators.

The vocabulary comes from the read-only [Climbing the Matterhorn repository](https://github.com/blackmath88/climbing-the-matterhorn) at commit `4522a58d1a11a1bb1b6ac97bd7bab6313b7c1ca9`: `README.md`, `docs/BASELINE.md`, `reports/14-004.json` and `scripts/fixtures-14-004.mjs`. No source PDF, code, or real notice was copied into the corpus.

## Predictions and scoring

Give a predictor only `boxes.json` or page rasters with opaque filenames. Use `predictionId` to associate an image with its geometry record on the evaluator side; do not disclose the key or descriptive PDF filenames to a blind predictor. The geometry inventory supplies opaque document IDs, page dimensions and candidate block rectangles. It includes visible candidate artifacts, not every background or divider stroke. It contains no text, tags, condition labels or expected results. Each pair has identical geometry and block IDs; its document IDs differ.

Prediction format (illustrative IDs; use the actual IDs from the inventory):

```json
{
  "schemaVersion": 1,
  "files": [
    { "id": "p-0123456789abcdef", "order": ["b-a100000000000001", "b-a100000000000002"] },
    { "id": "p-fedcba9876543210", "verdict": "abstain" }
  ]
}
```

- **Order**: Optional ordered list of inventory block IDs. If a vision model proposes its own boxes, align them to inventory rectangles first and submit their IDs. The scorer reports unknown IDs, duplicates, missing intended blocks and correctly matched visible non-content separately. A sparse order with no evidenced inversion cannot earn a pass.
- **Verdict**: Optional `pass`, `fail` or `abstain` for the supplied case’s condition. Document verdict metrics use explicit verdicts only. For 09-001 file calls, an explicit verdict overrides the derived call; otherwise the scorer compares the proposed order with actual tagged order. Missing verdicts and abstentions are reported separately and do not earn credit.
- **Reading-order evidence**: A derived flag is not necessarily the planted swap. The scorer compares individual block-pair inversions with the expected inversion set and reports complete, partial and missed swaps, plus cases with no order evidence. It separates good-twin false alarms from control false alarms. This is a hybrid audit: the predictor sees geometry; the scorer is what consults tags.

| Historical first-wave run | Result |
|---|---|
| Geometry baseline, 09-001 | 4 file-level detections, 2 file-level misses, 4 good-twin false alarms and 1 control false alarm. It recovered all planted inversions in 3 of 6 bad files, but none in the other 3. |
| Geometry baseline, numbered refund slip | It reads down each column, giving 1, 3, 2, 4 rather than 1, 2, 3, 4. It flags the good slip and accepts the bad slip, whose planted swap matches that geometric guess. |
| Always fail, all conditions | 27 true positives and 31 false positives; precision 46.55%, specificity 0%, balanced accuracy 50%. It also flags all 7 correct 09-001 files and provides no evidence locating a swap. |

Identical pixels cannot establish which twin is mistagged. An image-only predictor can propose visually or semantically plausible structure, but it cannot observe the actual tags. A predictor that sees both pixels and actual tag order can be evaluated as an audit, which is a different task.

## What veraPDF says

veraPDF 1.30.0 with the PDF/UA-1 profile, run on 30 December 2026 on all 141 files:

| | Files | Pass |
|---|---:|---:|
| Good twins and controls | 76 | 76 |
| Bad twins, first wave | 27 | 27 |
| Bad twins, second wave | 38 | 36 |

It catches both bad twins of 24-001, through clause 7.18.4. The other **63 of 65 bad twins pass**. As a control, the same command rejects a good twin after its DisplayDocTitle setting is broken. Most of these conditions are left to human judgement by the protocol, so this is no fault of veraPDF. It shows what a clean report leaves open.

```sh
node twins/generate.mjs out && verapdf -f ua1 --format text out/*.pdf
```

## Verified and not verified

The tests generated the corpus twice and compared every byte and every recorded SHA-256. They parsed xrefs, streams and object references; checked backlinks and the ParentTree; decoded painted text through the embedded font maps; and verified key locators. For every pair they compared drawing operators after stripping marked-content wrappers and compared all parsed objects after applying only the allowed decision delta to the good file. The optional run opened all 58 PDFs with qpdf 12.3.2, checked the embedded Unicode fonts, and compared the full 120 dpi Poppler raster for each of the 27 pairs. No screen reader was used.

**No PDF/UA conformance is claimed for any file.** The bad twins intentionally fail their named condition under the fixture interpretation. All good twins and controls pass veraPDF's machine checks. No human assistive-technology review was performed. The good fixtures carry the structure tree, ParentTree, marked-content references, language, title in XMP, document-title display preference, structure tab order, scoped table headers, list tags, figure alternatives and annotation associations as applicable. XMP `pdfuaid:part=1` is intentionally identical within each pair, including bad files; it advertises the target profile, not successful validation.

The embedded fonts are renamed Latin subsets of locally installed Lato Regular and Bold by Łukasz Dziedzic, distributed under the SIL Open Font License 1.1. The source bytes came from the sandbox’s Debian `fonts-lato` package, not the network. The required font assets and license are bundled as `NoticeLab-*.ttf` and `NoticeLab-OFL.txt`. `make-font-assets.py` records the optional maintainer preprocessing; it requires local fontTools and the original Debian fonts, neither of which is needed to generate or test the fixtures.
