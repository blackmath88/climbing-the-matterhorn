# PDF tag checks

This is a high-precision experiment, not a PDF/UA validator. The frozen detector found **11/32 tuning defects and 3/33 held-out defects**. It raised **zero alarms on 104 known-correct original files**: 65 good twins, 11 hard controls and 28 independent files. There were no alarms on the 76 correct trace-stripped copies either. The three held-out detections were 04-001, 13-006, and 14-001. Seven other conditions yielded tuning-only detections. See [the full scorecard](results/README.md) before treating a rule as transferable.

## Run offline

Requires Node 24 and qpdf with JSON v2 support. Tested with Node 24.24.0, qpdf 12.3.2 and Poppler 26.01.0. No npm dependencies, model, credentials or network calls. Poppler's `pdftoppm` is optional and used only to verify the trace-stripped corpus. Run from the repository root at `b008822ff6b574c1ac0ba1092ab066441b158540` with this directory unpacked beside `twins/`:

```sh
node checks/check.mjs path/to/file.pdf
node twins/generate.mjs /tmp/matterhorn-twins
node checks/fixtures.mjs /tmp/matterhorn-own
node checks/fixtures.mjs /tmp/matterhorn-own --challenge
MATTERHORN_TWINS=/tmp/matterhorn-twins node --test checks/*.test.mjs
node checks/score.mjs /tmp/matterhorn-twins /tmp/matterhorn-twins/key.json --correct-dir /tmp/matterhorn-own
node checks/scrub.mjs /tmp/matterhorn-twins /tmp/matterhorn-twins/key.json /tmp/matterhorn-scrubbed --verify-pixels
node checks/score.mjs /tmp/matterhorn-scrubbed /tmp/matterhorn-scrubbed/key.json
```

`check.mjs` prints one JSON object. A finding identifies a condition, the 1-based page, the PDF object number (structure object when resolved, otherwise the painting stream) and the evidence. An abstention says what prevented a high-confidence finding, not that the file passed. An unreadable PDF exits 2 with a diagnostic on stderr and no success-shaped JSON. A file with some unreadable pages produces explicit abstentions with affected page numbers. Only `score.mjs`, the trace scrubber, and evaluator-side tests read a key; the checker receives one PDF and does not consult its basename, neighboring files, document info or XMP. It reads substantive tags such as `/Lang`, `/Alt` and `/ActualText` as evidence, not provenance or corpus hints.

## Checks and evidence

The condition meanings below are paraphrased from the [PDF Association's Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf). Each rule covers only the specific witness described, not everything prohibited by the condition.

| Condition | Failure in plain words | Rule |
|---|---|---|
| 01-001 | Non-content decoration or page furniture is exposed as real content. | Flag tagged folios only if a spelled-out marginal folio agrees with the physical sequence or adjoining pages independently corroborate a bare number as pagination. |
| 01-002 | Meaningful content is treated as an artifact and left out of the accessible content. | Always abstain because visible procedural text can be a redundant paraphrase, not missing information. |
| 04-001 | Tags lose a meaning given through contrast, color, styling or layout. | Flag the missing readback when a visible two-color legend and a successfully read-back peer jointly establish a missing textual status for the other label. |
| 06-004 | The XMP title does not clearly identify the document. | Always abstain rather than read XMP or mistake the visible heading for the title under test. |
| 09-002 | A tag sits under a parent that misrepresents its semantic relationship. | Flag unmistakable block children of a heading or a separately labeled instruction visibly outside a sourced quotation but nested within it. |
| 09-003 | The element's effective tag type, including role mapping, misstates its meaning. | Flag a fully delimited, source-labeled inset quotation represented only as a generic paragraph, division, or span. |
| 11-007 | The declared language does not match the natural language of the content. | Flag a uniform declaration contradicted by a decisive English, French or German function-word profile, with a matching language heading required for shorter passages. |
| 13-002 | A link over a meaningful graphic lacks a link alternative describing both functions. | Flag when the link alternative merely repeats the label and an annotated, visually enclosing panel contains a graphic describing a distinct accessibility or wayfinding function. |
| 13-003 | A caption is represented as something other than Caption. | Flag a separate, numbered caption line adjacent to its Figure sibling and without a Caption wrapper. |
| 13-006 | A graphic fragment that only makes sense as part of a group is tagged separately. | Flag separately tagged shaft and arrowhead strokes when their geometry forms a single arrow in a shared panel and nearby instructions explicitly refer to that arrow. |
| 14-001 | A real heading lacks a heading tag. | Flag a paragraph that matches a nearby tagged heading in typography and in the rhythm of the following subordinate body text. |
| 17-001 | A mathematical expression lacks a Formula tag. | Flag an isolated symbolic equation with arithmetic and explicit nearby mathematical context when it is tagged with a generic role. |
| 18-001 | A header or footer lacks pagination artifact treatment. | Flag an explicit, isolated marginal folio that agrees with the actual page sequence but has the wrong artifact type. |

## What did not work

- **01-001, weakest active rule:** Position plus the digit “1” cannot distinguish an unlabeled folio from a meaningful identifier. No corpus defects found; the narrow corroborated-folio rule stays available, but not ornament detection.
- **01-002, removed after a counterexample:** An imperative inside body flow caught 1/1 tuning cases before being removed, but it fired on all five pages of a correct paraphrased callout fixture. Exact duplicate suppression was not enough.
- **06-004, untestable under this input policy:** The decisive title value was in XMP, which is not an allowed checker signal. Guessing from the visible headline would not distinguish the twins.
- **Other unproductive shortcuts:** A literal language-panel label without text agreement can describe content other than the nearest passage; a bold line without matching subordinate text can be emphasis; and a nearby pair of strokes without arrow geometry and an explicit callout need not be a single symbol. These are rejected candidate shortcuts, not separate measured ablation runs. The 09-002, 09-003, 11-007, 13-002, 13-003, 17-001 and 18-001 rules did not transfer to their respective held-out example; no thresholds were changed after reading the holdout scores.

## Reader coverage and limits

- **Ownership:** Page and Form XObject identities scope MCIDs; nested marked-content groups keep their paint events; `/MCR` and `/OBJR` are linked to structure objects, and a `/Kids` number tree provides ParentTree backlinks. Form transforms compose with caller transforms, and resource inheritance works through page ancestors and nested forms. qpdf handles object streams and stream decompression.
- **Text:** A byte tokenizer handles literal strings, escapes, hex strings, dictionaries and `TJ` arrays. Text evidence uses embedded ToUnicode mappings or a deliberately small printable ASCII fallback for recognized simple fonts with supported encodings. It does not OCR images, reconstruct arbitrary text runs or infer exact glyph widths; multiple show operators without repositioning can lose a usable anchor. TJ word spacing is approximate.
- **Geometry:** Rules use baselines, approximate path envelopes, colors explicitly set by supported operators, and limited form/image transforms. They abstain on uncertain pages (for example explicit clipping, optional content, some extended graphics state, rotated pages, or ambiguous duplicate MCIDs). Path envelopes include Bézier control points; this is not a full renderer or visibility proof. Inline images, some stream filters or CMaps, extreme sizes, and malformed streams can prevent evidence extraction. Geometry heuristics are not universal semantics.
- **Tests:** 20 independent files cover two to five pages, two columns, compressed objects, nested forms, inherited resources, collisions between page and form MCID 0, TJ and escaped strings, and OBJR backlinks. Eight extra correct challenge files cover typography, equations, color legends, cross-reference-like labels, a separately declared French span, and the paraphrase counterexample. Every independent PDF was qpdf-checked and rendered. The CLI test copies a detected PDF to a random name in an otherwise empty directory and compares exact output, and it verifies a clear failure for non-PDF input.

The seed, score definitions and trace-removal procedure are in the [scorecard](results/README.md). [Origins](origins.md) documents which methods came from other fields, their assumptions and the code that implements them.
