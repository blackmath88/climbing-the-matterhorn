# PDF eyes

Two PDFs can look exactly the same and say different things to someone using a screen reader. In this trial, I looked at each page first and wrote down what it communicated. Only then did I read its hidden tags: the instructions that tell software which text is a heading, what a figure means, and what order to read things in.

## What looking found

**I found 62 of 65 planted errors: 60 sure and two unsure.** Looking helped me spot a visible section title that never became a heading, arrows described as separate lines and angles, and a no-cash warning that the tags told software to ignore. I also caught the reverse: ornamental dots and running page labels promoted to readable paragraphs. Both versions of each pair looked identical; the useful evidence was the conflict between the page and its tags, not an odd-looking page on its own.

## Where it failed

I missed two misleading document titles because the stored title was deliberately withheld from the reviewer, and I missed one footnote-order error because I treated two reading sequences as plausible. I raised three unsure alarms on benchmark-correct files: two short headings appeared to inherit the wrong language, and two numbered instructions were not marked as a list in a file keyed for annotation order. Those observations may be worth reviewing, but they do not earn credit here. I abstained on one correct file because I could not verify the route described for an unlabelled diagram.

## What a person still decides

Someone who understands the document and its readers should decide which details matter, whether more than one reading order is reasonable, and whether a link, note, or form actually works with assistive technology. A model can point to the exact place to check; it should not silently rewrite the tags or declare a document accessible. This was **one trial by one model that was not independent of its instructions**, on fictional one-page notices. It is not a conformance claim, a real-world detection rate, or evidence that the model can reliably catch any plausible but wrong picture description.

---

## Evidence and how to rerun it

- **[SCORE.md](SCORE.md)**: All 27 conditions, separate sure and unsure counts, all three alarms by original filename and reason, misses and abstention, and one result for each requested condition. The 13 requested conditions account for 27 finds in 29 planted examples: 25 sure and two unsure.
- **[PROTOCOL.md](PROTOCOL.md)**: Blind procedure, pilot change, confidence meanings and contamination record. See [the pinned benchmark README](https://github.com/blackmath88/climbing-the-matterhorn/blob/b008822ff6b574c1ac0ba1092ab066441b158540/twins/README.md) for what the published rule run checks. This trial did not rerun that rule engine or estimate vision-only lift against an equivalent tags-only model.
- **[TOOLS.md](TOOLS.md)**: Five small review questions and the code boundary for each. The executable prototype asks whether a visible line introduces a section.
- **Frozen records**: There are 76 page descriptions under `look/` and 141 judgments under `answers/`. `blind/pictures/` contains the 76 unique full 120 dpi rasters, `blind/render/` contains one per file, `blind/tags/` contains the 141 tag dumps, and `checkpoints/` preserves the cumulative answer hashes. The tag dumps and pictures are identified only by opaque names.

### Run the built tool or check the answer hash

From the unzipped directory, with Node.js 20.20.2 or newer:

```sh
node heading-check.mjs
node --test heading-check.test.mjs
node review.mjs hash
```

The checker reads `heading-review.json` and the saved tag dumps, and writes `heading-results.json`. The answer hash must match `answers.sha256.json`: `5d2bc733010bbe31280a579fd0e3eb5744d95a45bf629f5cd813297345778851`. It hashes a sorted, UTF-8 manifest of each answer's byte-level SHA-256 and filename; it does not depend on file times or archive order.

### Regenerate the score from the pinned source

The archive does not ship the original PDFs, opaque-to-original mapping, or benchmark key. For an evaluator who already has a local checkout at the pinned commit, use the same seed and regenerate in a fresh directory. Preparation requires Poppler's `pdftoppm` and Python with Pillow and pypdf 7.4.2 (the font decoder uses the version's internal interface). The pinned generator itself uses only Node built-ins and bundled fonts, per [its README](https://github.com/blackmath88/climbing-the-matterhorn/blob/b008822ff6b574c1ac0ba1092ab066441b158540/twins/README.md).

```sh
node prepare.mjs /path/to/pinned-checkout recreated locked-b008-visual-20270101
node score.mjs /path/to/pinned-checkout/twins/key.json recreated/sealed/mapping.json
```

The scorer checks the frozen answer hash and verifies regenerated PDF bytes against the key. It joins them using the sealed mapping in code, rather than asking the reviewer to transcribe that mapping. Its `SCORE.json` output has all file-level outcomes and is no longer blind.
