# Skeptical review, wave by wave

Each finished wave is criticised here as a hostile tester would read it. Findings that
survive the reply are candidates for the "five weakest tests" section of the README,
which is filled in at the end.

## Wave 1: 28-002, 28-004, 28-016

### Doubts raised and how they were answered

1. **28-002-a (OBJR under P)**: is a Text annotation under a `P` element really a
   28-002 failure? The 1.1 wording requires nesting in an `Annot` element for anything
   that is not Widget/Popup/Link. A `P` wrapper is not `Annot`, so yes. The fail file
   keeps `/Contents` so it cannot be re-explained as a 28-004 failure. OK.
2. **28-002-d (untagged Popup control)**: relies on 1.1 listing Popup as exempt; an
   earlier draft exempted PrinterMark instead. Resolved: README documents the divergence;
   the corpus asserts nothing about PrinterMark under 28-002 (it is owned by 28-017).
3. **28-004-b (empty Contents)**: the condition's letter fires only when the Contents key
   is absent; an empty string is a key. Answer: kept as a fail by intent (an empty string
   is not a description in PDF/UA-1 7.18.1), but marked `ambiguous: true` with the
   letter-vs-intent reason, so consumers can weight it accordingly.
4. **28-004-e (rect outside crop box)**: this control depends on the crop-box clause
   doing real work; with equal probability a checker could argue that a garbage off-page
   annotation is just sloppy authoring. Reply: the condition's applicability clause is
   explicit ("rectangle is not outside the crop-box"), so the file is a correct control
   for sloppy checkers that skip the applicability test. Kept.
5. **28-016-d (F and UF differ)**: a checker might flag the name mismatch itself; the
   rule requires both keys, not equality. Reply: this is precisely why the file is a
   control. Kept.
6. **28-002-b (unreferenced annotation)**: could be argued to also violate 28-001
   (reading order). Reply: 28-001 is about annotations that ARE in the tree but in the
   wrong place; a missing reference has no order. Not declared in `alsoTriggers`.
   Documented here instead.

### Verification evidence for wave 1

- 13 files, byte-identical across runs, every file accepted by the strict reader.
- qpdf 12.3.2 `--check`: 13/13 clean.
- pdftoppm 50dpi rasters: all 6 pairs pixel-identical (`raster-verified.json`).
- Pair object diffs reduced to the declared delta set (test 4).

### Running candidate list for the five weakest tests

1. `28-004-b` — letter-vs-intent on empty Contents; defended, marked ambiguous.
   (Placeholder until more waves exist; at least five candidates required at the end.)

## Integration review, 1 January 2027

Waves 1 to 3 cover 15 conditions with 65 files. The run ended at its time limit, so 23 assigned conditions have no files yet. The README above still describes wave 1.

Every file passed the suite, yet almost every correct file failed veraPDF 1.30.4. Repaired in shared code:

1. Pages with annotations had no `/Tabs /S` (PDF/UA-1 7.18.3).
2. `CIDSystemInfo` held names where strings are required.
3. Media clip `/Alt` held one text instead of a language and text pair.
4. The correct twin of 28-010-b nested two fields in one `Form` element.
5. Rendition actions had `/OP` without `/AN`.

After the repair veraPDF accepts 34 of the 35 files that are not meant to fail. The exception is 28-002-d, an untagged Popup.
It reports 21 of the 30 defective files. Not reported: 28-003 (2), 28-007-b, 28-013 (2), 28-014-b, 28-015-b and 28-018 (2).
