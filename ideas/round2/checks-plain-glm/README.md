# checks — finding wrong tags without false alarms

Node 24, no dependencies (only Node built-ins plus optional `qpdf`/`pdftoppm`,
which the checks do not currently need). One PDF in, one JSON answer out.

```sh
node check.mjs FILE.pdf        # {"findings":[{"condition","object","page","why"}],
                               #  "abstained":[{"condition","why"}]}
node score.mjs DIR KEY.json    # finds / alarms / abstentions per condition
node selftest.mjs              # MCID isolation, random-name copy, unreadable files
node make-own.mjs OUTDIR       # (via own-corpus.mjs) 20 self-made test PDFs
node adversarial.mjs OUTDIR    # 12 correct files that look wrong
node scrub.mjs SRC DEST        # copies with generator traces removed
```

The reader (`reader.mjs` + `docmodel.mjs`) handles classic xref and xref
streams with PNG predictors, object streams, Flate/ASCIIHex/ASCII85, literal
strings with escapes, hex strings, multi-page documents with inherited
resources, content arrays, TJ arrays, nested form XObjects, marked content
with MCIDs that restart per page, `/MCR` (with `/Stm`) and `/OBJR` kids,
RoleMaps, ParentTree number trees with `/Kids`, annotations, XMP and Info.
It never reads a file name, an answer key, metadata fingerprints or a
neighbouring file; encrypted or unreadable files produce a clear error, never
a silent pass. Text is recovered through ToUnicode CMaps, WinAnsi, Encoding
Differences and a glyph-name table, with an unknown-glyph budget.

Scores for the twin corpus (61 of 65 defects, zero alarms on all 76 correct
files, on the self-made corpus and on adversarial files) are in `REPORT.md`.

## Every check, one sentence each

- **01-001 (promoted artifact):** a paragraph whose entire text is ornament
  characters, or page-number-like text in a margin band, is decoration that
  belongs in an artifact, not in the content order.
- **01-002 (demoted content):** an artifact carrying a sentence-ended run of
  five or more words in the middle of the page (and not painted in
  decoration-strength colour) is real content wrongly hidden from the tag
  tree.
- **01-006 (list attributes):** a list whose printed Lbl markers are numbers
  while `/ListNumbering` says Disc, or bullets while it says Decimal, has an
  attribute that contradicts the visible markers.
- **02-002 (custom-type mapping):** a custom structure type whose name says
  quotation (quote/zitat/excerpt/extract/extrait/cite…) mapping to a
  non-quotation standard type loses the quotation semantics its own name
  declares.
- **04-001 (colour status):** when the page carries a colour legend
  ("Green: open. Burgundy: closed.") and a short label is set in a legend
  colour, the legend's status words must appear in the label's text, Alt or
  ActualText, or the status is conveyed by colour alone.
- **06-004 (document title):** an XMP dc:title built only from generic
  vocabulary (untitled/document/mitteilung/notice/…) does not identify the
  document the printed title names.
- **09-001 (reading order):** consecutive numbered markers ("1. …", "2. …")
  that run backwards in structure order show the tags follow the printed
  sequence in reverse.
- **09-002 (nesting):** a labelled instruction nested inside a Note whose own
  text starts with a "(number)" marker, or inside a BlockQuote that otherwise
  holds verbatim quoted text, sits in the wrong container.
- **09-003 (element type after mapping):** a quoted passage that maps to a
  plain P/Span, or an unquoted BlockQuote in a document whose BlockQuotes are
  otherwise marked with quotation characters, has a type that does not fit.
- **11-007 (language):** a passage with an explicit /Lang whose function
  words (closed-class lists for English, German, French) strongly contradict
  the declaration is tagged in the wrong language.
- **13-001 (figure role):** an element outside any Figure that paints only
  vector graphics or images over a meaningful area is a drawing tagged as
  text structure.
- **13-002 (link background):** a link whose alternative shares almost none
  of the content words of the described graphic behind it conveys only the
  destination, not the background cue's meaning.
- **13-003 (caption):** a short "Figure N: …"-style line next to a Figure
  that is not tagged Caption is a caption with the wrong role.
- **13-005 (Alt vs ActualText):** a Figure with no Alt but a four-plus-word
  ActualText offers a description as literal replacement text, the wrong
  mechanism for a spatial graphic.
- **13-006 (figure grouping):** two sibling Figures whose alternatives
  describe bare shape fragments ("horizontal line", "open angle") and whose
  boxes nearly touch are one graphic split into meaningless pieces.
- **13-008 (wordmark):** a Figure whose alternative describes lettering
  (stencil wording, letter counts) without an ActualText does not provide
  the word it depicts as literal text.
- **14-001 (heading):** a short, period-free paragraph set exactly like the
  document's own headings (bold, size, colour) and followed by body text is
  a heading missing from heading navigation.
- **15-001 (row headers):** a bold TD in the first column of a table whose
  other first-column cells are THs (total-style labels excepted) loses its
  row-header association.
- **15-002 (column headers):** a bold TD among THs in a table's header row
  loses its column-header association.
- **15-004 (false table):** a Table whose every row holds exactly one cell
  of running prose is narrative exposed as a single-column table.
- **16-003 (flattened list):** a paragraph containing a bare list marker and
  the item text as two marked-content runs on one baseline is a collapsed
  list item.
- **17-001 (formula):** a short arithmetic expression over single-letter
  variables and numbers (an "=", at least one operator, all operands ≤ 3
  characters) that is not tagged Formula loses formula semantics.
- **18-001 (pagination):** page-number-like artifact text in a top or bottom
  margin band whose artifact is not typed /Pagination is a header or footer
  with the wrong classification.
- **19-001 (notes):** text starting with a "(number)" footnote marker that
  has no Note ancestor is a keyed note not identifiable as one.
- **19-002 (references):** a standalone "[A]" or "(1)" marker that is not a
  Reference while a source entry starting with the same marker exists is a
  citation with the wrong role.
- **24-001 (print fields):** a Form element without a PrintField attribute
  set is a paper form field without its field semantics.
- **28-001 (annotation order):** a comment annotation attached in structure
  order right after content it does not overlap, while it does overlap
  earlier content, appears later than its anchor.

## The three weakest

1. **09-001 reading order** (2 of 6 pairs). Only numbered-sequence
   inversions are detected; the sidebar, caption-position, footnote and
   mid-page paragraph swaps need semantic judgements ("does the payment
   instruction depend on the note?") that no deterministic tag-and-geometry
   rule I trust could make without alarming on correct files (the twins' own
   geometry baseline history shows the same failure mode).
2. **15-001 row headers.** Bold-in-first-column among THs is the only
   signal; total rows are excluded by their labels, but a legitimate
   emphasis row in the first column of a table with row headers would be
   flagged. This is the check most likely to alarm on a real correct file.
3. **06-004 document title.** Only generic-vocabulary XMP titles are
   caught; a wrong but specific title that shares no word with the printed
   title is deliberately not flagged, because genuinely different-but-valid
   titles exist on real files.

## What I tried that failed

- **Column-geometry reading order** (cluster text by x-band, read down each
  column, compare with structure order): found the sidebar and mid-page
  swaps but alarmed on the correct numbered refund slip and the card grid,
  exactly as the twins' own historical geometry baseline did — removed.
- **Caption-after-table as 09-001:** the twins' key itself marks the
  caption pair ambiguous, and trailing captions are an accepted convention
  on real files — removed rather than risk alarms.
- **Footnote dependency ordering** (note should precede the instruction
  that uses its total): no text or geometry signal separates "the payment
  relies on the note" from an ordinary delayed footnote — dropped.
- **Language by character statistics** (accent frequency, bigram entropy):
  unstable on short passages; function-word counting is what works.
- **Link-alt prefix matching** (link alt should start with the visible link
  text): the correct French twin's alt does not contain its label; word
  overlap between the link alt and the figure alt is the reliable signal.
- **Every text-bearing artifact as 01-002:** alarmed on sentence-like
  watermarks and running headers; narrowed to mid-page, sentence-ended text
  that is not painted decoration-light.
- **Unmarked BlockQuote as 09-003 on its own:** real documents use block
  quotes without quotation marks; it only fires when the same document mixes
  marked and unmarked BlockQuotes, proving internal inconsistency.
- **13-008 by pixel-grid analysis of the drawing** (detecting letter shapes
  in the path operators): overfitted to one drawing style; the alt-text
  semantic route survives trace removal.

## Scope notes

Encrypted files are rejected with a clear message. Unsupported stream filters
(LZW and friends) leave that stream unreadable and every depending check
abstains. `qpdf` and `pdftoppm` are permitted by the brief but unused: every
check is deterministic tag/geometry/text analysis in pure Node. The tuning/
holdout split is fixed by seed 6221057; see REPORT.md for the honest caveat
about how it was used.
