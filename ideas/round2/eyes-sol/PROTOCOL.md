# Blind review protocol

Source: [climbing-the-matterhorn, pinned commit](https://github.com/blackmath88/climbing-the-matterhorn/tree/b008822ff6b574c1ac0ba1092ab066441b158540). The generator ran in the cloud sandbox with its output suppressed. A temporary generation directory was removed on exit; the filename mapping stays out of blind checkpoints. The model was not allowed to inspect the answer key or benchmark case sources before the final answer hash.

## What changed in the pilot

The pilot was exactly ten files from six picture groups. The first tag dump used the wrong glyph decoder; the page-only notes were already written, and no verdict was written until the pilot tags were re-extracted through embedded font mappings. The first ten verdicts were then saved and shared blind. That checkpoint ended at the frozen assessment, not at unblinded scoring. Scoring early would have let benchmark answers influence later batches.

For later viewings, trim white margins of the same 120 dpi render for presentation only. Do not remove marks belonging to the page. Store the full render unchanged. Distinguish an emphasized sentence from a section title, and for layout write down what determines sequence. Use colour or position as evidence only when the page gives them a communicative function.

## Judgment and confidence

1. For each batch see page pixels only, then freeze all its page notes before opening its tag dumps. Review each tag dump against its own page notes, not against a presumed sibling verdict. The model sees the blind picture cross-reference at tag review and cannot be made to forget earlier examples.
2. Clean: no demonstrated mismatch in the reviewed representation, not a guarantee of accessibility. Wrong: one primary mismatch, named by condition and place, with a one-sentence reason. Sure means the page and tags show a clear conflict; unsure means that evidence points toward a conflict but a competing reading remains plausible. Can't tell is an abstention when material evidence is missing or inconclusive.
3. Freeze each batch with a cumulative SHA-256. Conditions are recorded in plain semantic labels before the key and mapped to benchmark conditions after the final freeze. Do not alter the files under answers/ after writing.

## Limits

This is one trial by one model that is not independent of its instructions. There is no independent assessor, no parallel model, and no control run on rules in this session. The pilot and later batches share one model and trial, and pilot procedure changes are documented rather than treated as independent replication.

The comparison representation contains tag-tree order and roles; decoded painted text; alternate and replacement text; language and attributes; role mappings; and selected, non-author annotation properties and artifact summaries. It does not expose XMP or the document information dictionary, raw object identifiers, most path geometry, or the reading and pronunciation behavior of any assistive technology. Both XMP-title examples therefore had indistinguishable evidence under the protocol, although the visible titles were recorded.

## Blinding record

No answer key, benchmark case source, benchmark boxes file, benchmark README, or descriptive generated filename was shown to the model before the complete answer hash. In preparing the corpus, the generator used its normal imports and the blinding script processed generated names in code. The only lines inspected in the generator before the freeze were its argument-count and output-directory handling. During the pilot the model saw the tag roles, alternative text and a faulty text rendering, then reread those same ten tag records after the decoder fix, before saving any pilot answer. No key exposure is known; no file is affected by an accidental key read.

The two unsure link findings are especially weak evidence for independent visual identification: the page-only notes saw the icons but did not identify their full access meanings; the nested figure alternatives helped during tag review. The ambiguous hall-hire footnote was credited as a miss, not reclassified after reading the key. Three correct-file alarms are reported even where the observation is outside the keyed condition or may be a genuine issue outside the planted edit.
