# Score cues: audit a printed sequence without guessing the entire order

```sh
node ideas/experiments/run.mjs score-cues
```

Run at the [pinned repository root](https://github.com/blackmath88/climbing-the-matterhorn/tree/b008822ff6b574c1ac0ba1092ab066441b158540) with Node 20 and Bubblewrap. The rule finds consecutive printed lead-in numbers from 1, grouped by tag parent, sibling role and text size. It compares only the numbered siblings’ relative order. No image model, language classifier or geometry-only fallback is used. It neither proposes a complete traversal nor edits the PDF.

| Split | Planted defects flagged | Correct-file alarms | Abstained on defects | Abstained on correct files |
|---|---:|---:|---:|---:|
| Tuning | 0 / 32 | 0 / 32 | 30 | 30 |
| Untouched | 2 / 33 | 0 / 44, including 11 controls | 30 | 40 |

Within `09-001`, it flagged 0/3 tuning and 2/3 untouched defects. For the six bad reading-order cases overall the two positives show the reversed numbered steps or prompts, one wrong order was still consistent with the cue subset, and three yielded abstention. The rule accepts the correct deliberately non-geometric numbered hard control. The underlying mistake in the otherwise cue-consistent case is among unnumbered blocks, which this method does not grade.

I reran the [pinned geometry baseline and scorer](https://github.com/blackmath88/climbing-the-matterhorn/tree/b008822ff6b574c1ac0ba1092ab066441b158540/twins) with `node twins/baseline.mjs twins/boxes.json | node twins/score.mjs /dev/stdin twins/key.json`. Geometry recovered all planted inversions for the columns, table caption and middle heading. The ordinal rule detected the columns and refund slip; geometry accepted the bad slip and rejected the good slip. The two signals therefore cover four distinct planted swaps retrospectively, not five. Neither signal found the sidebar or footnote swap. This is a comparison of evidence on the six known cases, not a measured ensemble or a claim that one method replaces the other.

There is a stronger failure outside the twins: the [challenge test](../challenge.test.mjs) renders correctly traversed independent pickup options and the rule generates a false alarm because it mistakes option labels for a sequence constraint. Keep this as a cue witness for review, not an alarm a product should send on every document and not a repair trigger. Next test an independently annotated distinction between procedural steps, ranked or numbered options, and page or chapter numbering. All per-file witnesses and condition counts are in `evidence/results.json`.
