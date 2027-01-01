# Matterhorn PDF checks

A dependency-free Node 24 checker for a narrow subset of PDF tagging errors. It reports specific contradictions and abstains otherwise. The frozen implementation found 28/33 tuning defects and **3/32 held-out defects**, with **0 alarms on 108 correct files** in the original run. The trace-stripped twins produced the same decisions. This is a conservative evidence prototype with low held-out recall, not a PDF/UA validator or evidence of zero false alarms on future files.

The inputs and scoring labels come from [Climbing the Matterhorn](https://github.com/blackmath88/climbing-the-matterhorn) at commit `b008822ff6b574c1ac0ba1092ab066441b158540`. Condition numbers and meanings follow the PDF Association's [Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf); rule descriptions below are narrower than the protocol conditions and are paraphrased.

## Run and interpret

```sh
node --version                     # tested with v24.24.0
qpdf --version                     # tested with 12.3.2
node checks/check.mjs FILE.pdf
node checks/score.mjs DIR KEY.json
node --test checks/*.test.mjs      # needs qpdf and pdftoppm
```

- **Checker**: Opens only the supplied PDF, via local qpdf. It does not read the basename as evidence, neighbors, corpus files, the key, or producer metadata. XMP `dc:title` is read solely because it is the subject of 06-004, not as a hint about the expected outcome. There are no package dependencies, model calls, network calls, or online services.
- **Finding**: `condition`, `object`, `page`, and `why`; the object is normally an indirect PDF reference or a content-stream reference plus a one-based marked-content ordinal. `page` is one-based, or `null` for document-level findings such as XMP title. Multiple findings for a condition can occur; the scorer counts the document once for that condition.
- **Abstention**: No decisive evidence for that condition, not a pass. Well-formed PDFs the reader cannot interpret completely may get document-wide abstentions. If the file cannot be read safely, the CLI prints valid JSON with explicit abstentions, writes a diagnostic to stderr, and exits 1. Invalid usage exits 2.
- **Reader**: qpdf resolves cross-reference and object streams. The reader indexes marked content by page, content owner (page or Form XObject), and MCID, and cross-checks structure ownership against nested ParentTree number trees when present. It follows `/MCR` and `/OBJR`, inherits page resources, traverses nested forms, and interprets content operands, text matrices, `TJ`, escaped strings and common ToUnicode mappings.
- **Reader limits**: Inline images, optional content, unsupported extended graphics state and unsupported text decoding can force abstention. qpdf warnings are treated as unsafe reads. This is not a renderer: path boxes, text advances and clipping evidence are approximate, Type 3/complex encodings and full CMap inheritance are not implemented, and precise glyph contours, writing direction and arbitrary color spaces are not inferred. Layout rules generally require straight, reliably decoded text and specific independent cues.

## What each check requires

| Condition | Finding rule or abstention boundary |
|---|---|
| 01-001 | Flags a paragraph made only of ornamental dots when two marked decorative strokes visibly form a single centered divider with the dots. |
| 01-002 | Flags a body-layout artifact with an explicit admission cutoff or prohibition when the tagged text does not repeat the instruction or an equivalent admission time. |
| 01-006 | Flags a list attribute declaring bullet numbering when at least three tagged item labels form a consecutive decimal sequence. |
| 02-002 | Flags a custom role mapped to Code when the content is a quoted natural-language legal or administrative extract under an explicit extract heading. |
| 04-001 | Flags a color-coded item missing its accessible status when a written two-color key and an adjacent counterpart make both classifications explicit. |
| 06-004 | Flags a placeholder Dublin Core title when a unique, specific first-page heading independently identifies the document. |
| 09-001 | Flags a tag-order inversion among at least three items in a complete, explicitly introduced, printed numeric sequence. |
| 09-002 | Flags a structurally identified table inside a heading, or a separately styled office instruction wrongly enclosed inside an explicitly bounded quotation. |
| 09-003 | Flags a plainly styled action under an action heading that uses the same block-quotation role as a separately identified, visibly quoted extract. |
| 11-007 | Flags a substantial decoded English, French or German passage when its function words strongly contradict its effective declaration, using an explicit language heading to corroborate weaker signals. |
| 13-001 | Flags a vector drawing tagged as a paragraph when surrounding instructions explicitly point to the drawn route and a key explains its arrow and cross. |
| 13-002 | Flags a link alternative that names its action but omits the step-free-access cue described by its meaningful background Figure. |
| 13-003 | Flags a numbered figure or table caption exposed as a paragraph directly beside its graphical or tabular sibling. |
| 13-005 | Flags a path-only Figure that uses ActualText for prose describing spatial relationships instead of using Alt for that description. |
| 13-006 | Flags separate Figure tags for a geometrically aligned arrow shaft and head when the prose refers to that direction arrow as one symbol. |
| 13-008 | Flags a painted lettering Figure lacking ActualText when the document explicitly asks readers to copy its exact text. |
| 14-001 | Abstains because matching a known heading's style and spacing did not distinguish a heading from a correctly tagged conclusion. |
| 15-001 | Flags a first-column row label typed as TD when it matches at least two scoped row-header peers and introduces a row of numeric data. |
| 15-002 | Flags a data-cell tag in the explicit table header when it matches peer column labels and introduces a column of numeric data. |
| 15-004 | Flags a single-cell-per-row Table when its first two supposed rows are side-by-side sentences linked by an explicit prose continuation. |
| 16-003 | Flags at least three consecutive paragraph items with separately painted list markers under an explicit checklist or steps introduction. |
| 17-001 | Flags an isolated equation that uses variables defined in nearby prose and has no Formula ancestor. |
| 18-001 | Flags explicit page-of-total folios matching physical page positions and counts in a margin, requiring recurrence or an existing Layout artifact on a one-page file. |
| 19-001 | Flags bottom-of-page note text without Note markup when one tagged raised Reference and a visible note separator corroborate the match. |
| 19-002 | Flags a raised citation Span when it has a unique matching source or note below and no Reference ancestor. |
| 24-001 | Flags a noninteractive Form with a printed field outline and a nearby label but no resolved PrintField attribute. |
| 28-001 | Flags a text comment after the wrong step when its own wording and its on-page anchor both identify the preceding step. |

## Three weakest checks and failed approaches

- **14-001, headings**: The candidate matched type, spacing, a panel and an already tagged peer. Two independently generated PDFs still exposed a correctly tagged conclusion that met all those requirements. The detector was deleted before the holdout; this condition is abstain-only.
- **09-001, reading order**: The numeric-sequence rule found one of six planted cases and none of three held-out cases. Visual sorting cannot choose reliably between semantic order, column order and numbered cards; the project [twins documentation](https://github.com/blackmath88/climbing-the-matterhorn) describes a refund-slip reversal for the geometric baseline. This checker does not use a coordinate-sort fallback.
- **13-001, figure role**: The explicit reference-and-legend rule found one of three cases and neither held-out case. Path complexity, position or a stranded Alt entry on a paragraph cannot independently distinguish an informative graphic from decoration; the rule intentionally does not use them alone.

The adversarial run also rejected literal-string warning deduplication (15:00 and 3 p.m. can convey the same restriction) and structure-only language inheritance (a nested marked-content language can override its parent). The finalized reader propagates the nearest marked-content language to each text event, and the finalized admission rule suppresses a finding when equivalent normalized clock evidence accompanies an accessible admission statement. A raw uppercase or size-based heading rule, margin-only decoration test, object-ID prefix, and misplaced paragraph description were not retained as evidence.

## Reproduce the benchmark

From the pinned checkout, place this archive's `checks/` directory beside `twins/`. The scoring command expects all key entries to exist in the given directory, and treats extra PDFs there as an independent correct group; do not put unrelated PDFs in that directory. The scrubbing command uses the key only to enumerate specimens, never to decide what to remove.

```sh
node twins/generate.mjs /tmp/mh-original
node checks/scrub.mjs /tmp/mh-original /tmp/mh-stripped --verify-pixels
node checks/fixtures.mjs /tmp/mh-independent
cp /tmp/mh-independent/*.pdf /tmp/mh-original/
cp /tmp/mh-independent/*.pdf /tmp/mh-stripped/
node checks/score.mjs /tmp/mh-original /tmp/mh-original/key.json
node checks/score.mjs /tmp/mh-stripped /tmp/mh-stripped/key.json
MATTERHORN_POSITIVE_PDF=/tmp/mh-original/04-001-jardin-couleurs-bad.pdf node --test checks/*.test.mjs
```

See `results/RESULTS.md` for per-condition results and `results/original.json` and `results/trace-stripped.json` for the machine-readable score. The archive intentionally does not contain the twin PDFs or their answer key; the pinned generator reproduces them, and `fixtures.mjs` generates the independent PDFs.
