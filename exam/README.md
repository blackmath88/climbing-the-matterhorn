# The secret exam: how to measure without fooling yourself

A tool that was built while looking at a test set says little about new documents. On known sets our repair rose from 44 to 68 of 72. On new ones it stayed near two thirds. So any new claim about the checker or the repair needs a new secret exam. All exams in this repository are public and therefore used up.

## Check our numbers

```sh
node exam/score.mjs long5
node exam/score.mjs long4
```

This recomputes the result from the answer key and the stored first answers in `results/`: every answer of the four readers, what the rules found, and the outcome of each repair. The two older long exams are described in [TEST-COVERAGE.md](../docs/TEST-COVERAGE.md), their raw answers were not kept here.

## Run a new one

1. **Let another lab write it.** [writer-brief.md](writer-brief.md) is the brief we used last. The writer must not open the tools or the old test sets. Change the kinds of documents each time. Better still, let a person write or review some of them.
2. **Freeze the code first.** Commit, note the commit, then open the exam. Nothing changes until the first result is written down.
3. **Check the exam itself.** Two builds are identical, `qpdf --check` is clean, veraPDF accepts every correct version, both versions look the same pixel for pixel, no giveaway words inside the files.
4. **Run the rules:** `node pdf-guide/guide.mjs FILE.pdf --out OUT/NAME --provider files --verapdf`. Without these options veraPDF is not part of the result. The page packages for the readers are in `OUT/NAME/pakete/`.
5. **Let fresh readers look.** Give each reader a folder with neutral names and [reader-instructions.md](reader-instructions.md). The two versions of a document go to two different readers. We used four fresh Claude agents that could see only their folder. Take a hash of every answer file before you open the key, and check in the logs what was opened.
6. **Run the repair:** `node pdf-repair/long-test.mjs --long EXAM --out RESULT --set long`. It is given the place of each mistake and the words a person would type, so it measures the repair alone.
7. **Write down everything,** also refusals, wrong repairs and mistakes in the exam. Count a right place with a neighbouring condition as missed. Then publish the exam.
