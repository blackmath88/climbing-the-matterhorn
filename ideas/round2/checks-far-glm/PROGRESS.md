# Progress log

## Done

- `lib/reader.mjs` — tokenizer, indirect objects, classic xref, xref streams
  (/XRef, /XRefStm tolerated), hybrid /XRefStm, object streams, FlateDecode,
  ASCIIHexDecode, encrypted-file rejection with a clear message.
- `lib/encodings.mjs` — ToUnicode CMaps (bfchar/bfrange), WinAnsi, MacRoman,
  Standard, /Differences via an Adobe glyph-name table.
- `lib/analyze.mjs` — page tree with inherited MediaBox/Resources/Rotate,
  content interpretation (TJ arrays, kerning, escapes, q/Q, cm, text matrices,
  colors, path/graphic boxes, images), nested form XObjects, BDC/BMC/EMC
  marked content with MCIDs and /Artifact, structure tree walk (StructElem,
  MCR, OBJR), ParentTree number tree with /Nums and /Kids+/Limits, XMP and
  Info titles, effective /Lang, per-element text/boxes.
- All 141 twins parse with zero errors and full text decoding.
- `make-mine.mjs` — generates 24 self-made stress files (2-4 pages, two
  columns, FlateDecode everywhere; xref streams + object streams on many
  files; classic xref on the rest; number-tree ParentTree with /Kids; nested
  form XObjects; whole page inside a form with form-owned MCIDs; MCR across
  pages; OBJR link and note annotations; inherited resources; embedded
  TrueType Identity-H with ToUnicode; 180-degree rotated page; literal
  strings with escapes and octal; TJ kerning splits mid-word; nested inline
  marked content with inner MCID). All pass `qpdf --check` with zero warnings
  and parse cleanly in the reader. Every file is correctly tagged; most carry
  deliberate lookalike traps for the false-alarm attack: bold lead-in lines,
  ornament artifacts, colour legends with ActualText, decorative link icons,
  bracketed codes without a source entry, equals-sign labels, rotated page
  furniture, footnote read at the very end, multi-paragraph Note, caption
  below a figure, headerless table with a bold data column, inline quotation,
  link Alt equal to the annotation contents, adjacent figures with meaningful
  alts, and a colour legend whose coloured items print their own status.
- `lib/langid.mjs` — de/fr/en/it classification by function words with
  conservative margins (abstain unless ≥15 letters, top ≥3 hits, ≥2×
  runner-up).
- `lib/lex.mjs` — every lexical/geometric predicate used by the checks
  (furniture/ornament tests, margin bands, quote wrapping, caption patterns,
  list markers, heading styles, colour legends and hue bands, shape vs
  decorative descriptions, indicative cues, arithmetic assignments, note
  keys, box separations).
- `conditions/*.mjs` — 27 checks over all twin conditions; each declares its
  evidence and abstains without it (see README.md, origins.md for methods).
- `check.mjs` — CLI printing findings/abstained JSON, exit 3 with a clear
  error on unreadable files.
- `score.mjs` — hash-matched scoring (never by name), fixed-seed half split,
  per-condition find/miss/alarm/abstain for tuning and held halves, plus
  cross-finding report.
- `scrub.mjs` — copies a corpus removing generator traces (readable
  StructElem /ID payloads, /Author and XMP creator, fictional font family)
  with same-length byte replacements so offsets never move; rewrites the key
  with new hashes.
- `selftest.mjs` — the five structural self-tests listed in README.md. All
  pass.

## Final state

- Twins: tuning half 35/37, held half 28/28 → 63/65 defects found, 0 alarms
  on all 141 files (including the 11 tricky correct controls).
- The two deliberate misses are 09-001-footnote-bad and 09-001-table-caption-bad
  (both pairs the key marks ambiguous); every wider rule tried for them
  alarmed on correct files and was removed.
- Scrubbed corpus (no generator traces): identical 63/65, 0 alarms.
- 24 self-made stress files: zero findings, zero qpdf warnings.
- selftest.mjs: PASS (MCID separation, random-name invariance, error handling,
  zero findings, qpdf cleanliness).
