# checks/ — PDF tagging checks that find wrong tags, not just missing tags

Node, no dependencies. `qpdf` and `pdftoppm` may be called by the tooling
(selftest.mjs uses `qpdf --check`; the checks themselves call nothing).

## Running

    node check.mjs FILE.pdf
    → {"findings":[{"condition","object","page","why"}],
        "abstained":[{"condition","why"}]}
    node score.mjs DIR KEY.json     # twins: finds/alarms/abstentions per condition
    node score.mjs DIR              # plain per-file summary
    node selftest.mjs               # structural self-tests (see below)
    node scrub.mjs SRC KEY.json DST # copy corpus with generator traces removed

Rules of the road, kept by construction: no check reads a file name, a
metadata hint, a neighbouring file, or any key. Every check declares the
evidence it needs and abstains when it is missing; the abstention appears in
`abstained` with a reason. An unreadable file gives a clear error message and
exit code 3, never a silent pass. No AI, no network, nothing external inside
the checks. Where methods are borrowed from other fields, `origins.md`
records the field, the method, the assumption, and the code that carries it.

## The 27 checks, one sentence each

- **01-001** Artifact tagged as content: an element whose whole text is a
  repeated ornament glyph sequence or digit-only page furniture inside a
  margin band is decoration and must not be real content.
- **01-002** Content tagged as artifact: an artifact region hiding text with
  sentence structure and at least twelve letters is real content gone missing.
- **01-006** List unit mismatch: an L element whose `/ListNumbering` kind
  (decimal vs disc) contradicts its own printed markers mislabels its unit.
- **02-002** Bad role mapping: a custom type mapped by RoleMap to a non-quote
  role while holding a complete quotation (or mapped to BlockQuote while
  holding plainly unquoted text, when a real quotation exists) is a wrong
  mapping.
- **04-001** Meaning by colour alone: when a legend maps colour words to
  statuses, a coloured item that neither prints its status nor carries it in
  Alt/ActualText depends on the legend alone.
- **06-004** Placeholder title: a machine title that is a placeholder generic,
  sharing none of the identifying words of the visible main heading, does not
  identify the document.
- **09-001** Reading order: printed step numbers that run backwards in tag
  order, or a right-hand block read before the left-hand block beside it, are
  against strong evidence.
- **09-002** Nesting misfit: a child element sitting far outside the geometric
  envelope of its siblings inside a BlockQuote/Note container is not genuinely
  part of it.
- **09-003** Type misfit: a complete quotation tagged as something else while
  a BlockQuote holds unquoted text (or while a heading names it a citation or
  extract) is a role swap.
- **11-007** Wrong language: an element whose declared `/Lang` disagrees with
  the function-word language of its own text misdeclares its language.
- **13-001** Untagged figure: a graphic of several parts or substantial area,
  carrying an explicit alternative but sitting in a plain text role, is a
  picture missing its Figure tag.
- **13-002** Link alternative gap: a link alternative that drops the
  indicative content of a nested non-decorative figure's description omits the
  icon's statement.
- **13-003** Untagged caption: a line following the "Figure N" convention and
  adjoining a Figure is a caption whatever tag it carries.
- **13-005** ActualText misuse: a spatial Figure offering only ActualText with
  no Alt consumes a description as literal replacement text.
- **13-006** Split figure: two touching figures whose alternatives describe
  only their own parts describe the pieces of one shape and should be one
  grouped Figure.
- **13-008** Lettering without verbatim text: a figure alternative that says
  it reproduces lettering needs ActualText with the verbatim text, not only a
  description of the carrier.
- **14-001** Untagged heading: a short non-sentence paragraph in the
  document's own heading style, followed by body text, is a heading that was
  not tagged as one.
- **15-001** Row header demoted: a leading cell in bold against regular data
  cells, corroborated by another TH in the table (or a second demoted row),
  is a row header tagged as plain TD.
- **15-002** Column header demoted: inside a header row that already contains
  TH cells, a bold TD with regular data below it is a demoted header cell.
- **15-004** Prose in a table: a Table whose rows each hold one cell of full
  prose sentences carries no counterpart column, so the tabular model does
  not fit the content.
- **16-003** Untagged list: three or more sibling paragraphs with consecutive
  decimal markers or identical bullets, in one column with a steady rhythm
  and no L/LI anywhere near, are a printed list without list structure.
- **17-001** Untagged formula: an element whose entire text is an equation of
  the form operand = operand between short operands is displayed mathematics
  and belongs in a Formula tag.
- **18-001** Furniture misfiled: page furniture in a margin band marked as an
  artifact of some type other than Pagination is filed in the wrong category.
- **19-001** Untagged note: an element beginning with a parenthesised key that
  matches a Reference marker elsewhere is a note body, not a paragraph.
- **19-002** Untagged reference: an element that is only a bracketed key, with
  a matching source entry elsewhere, is a reference marker and should be
  tagged Reference.
- **24-001** Undeclared form field: a Form element without a PrintField
  dictionary declares no role or description to the reader.
- **28-001** Annotation out of order: a comment annotation read after a
  content block that sits clearly below its icon, in its horizontal region,
  is anchored out of reading order.

## The three weakest

1. **09-001 (reading order).** Only two strong-evidence rules survived:
   backwards step numbers and inverted side-by-side blocks. Two planted
   defects (a footnote and a table caption read after the content above)
   stay unfound, because correct documents order such furniture in both
   directions. Every additional rule I tried raised alarms on correct files,
   so the check keeps missing these until stronger evidence exists.
2. **13-008 (outlined lettering).** Fires only when the alternative names the
   lettering's carrier (stencil, wordmark, letter counts), so the same defect
   worded plainly goes free. A wider rule about "text drawn as artwork" is not
   reliably separable from legitimate decorative descriptions, so this stays
   a narrow cue.
3. **16-003 (untagged list).** Depends on markers being consecutive decimal
   numbers or identical bullets with a steady vertical rhythm. Irregularly
   spaced lists, lettered sequences, or two-column lists pass by unnoticed —
   but every relaxation of the rhythm guard that caught those also caught
   numbered prose in correct files.

## What was tried and failed

- **09-001 same-column vertical inversion** (content below read before
  content above in one column): caught the footnote and caption misses, but
  correct documents legitimately read a heading-like label after the block it
  labels, and short blocks above captions are ordered both ways in correct
  twins. Removed; the alarm cost more than the misses.
- **13-002 plain word-overlap** between figure alternative and link
  alternative: alarmed on correct files whose link text repeated decorative
  words ("double line"). Replaced with indicative-cue coverage — only shape
  and identity words count, decorative descriptions never do.
- **14-001 style alone, without TH corroboration**: a bold short line in a
  headerless table (bold first data column, no TH anywhere) matched the
  heading-style rule. Replaced with corroboration gates: another TH must exist
  in the table, or the paragraph must sit outside any table-like structure
  with a second demoted case; headerless tables are left alone.
- **19-001 broad key pairing**: pairing any bracketed key with any other
  occurrence alarmed on years "(2024)" and one-off parenthetical remarks in
  correct files. Restricted to parenthesised keys that a Reference marker also
  uses.
- **Reader, earlier:** ancestor elements inherited descendant text, so a
  Document element looked like a quotation (quote rules fired everywhere);
  fixed by separating `ownText` from `allText` everywhere a check tests
  content.

## Self-tests (selftest.mjs)

1. Two pages reusing the same MCIDs keep distinct elements (mine-02, MCID 0
   on page 0 and page 1 resolves to two different elements).
2. A file copied under a random name, alone in an empty folder, returns the
   identical JSON answer (no file-name or neighbour leakage).
3. Truncated, garbage, and empty PDFs produce a clear error message, and
   check.mjs exits with code 3 on them.
4. All self-made stress files return zero findings.
5. All self-made stress files pass `qpdf --check` without warnings.

## Results on the twin corpus (65 defect pairs, 141 files)

- Tuning half (seeded split): 35/37 planted defects found, 0 alarms.
- Held-out half: 28/28 found, 0 alarms.
- Both deliberate misses are 09-001 cases the corpus itself marks as
  arguable; see "the three weakest".
- On the trace-scrubbed copy of the corpus (generator IDs, author and font
  names neutralised via `scrub.mjs`), the per-condition results are identical:
  63/65 found, 0 alarms.
- On the 24 self-made stress files with deliberate lookalike traps: zero
  findings, all qpdf-clean.
