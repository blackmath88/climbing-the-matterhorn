# PDF eyes: locked-answer score

Benchmark: [pinned twin key](https://github.com/blackmath88/climbing-the-matterhorn/blob/b008822ff6b574c1ac0ba1092ab066441b158540/twins/key.json). The key is condition-level; “correct” below means expected pass for the named condition, not that every feature of the PDF is independently correct.

Verified pre-key SHA-256: `5d2bc733010bbe31280a579fd0e3eb5744d95a45bf629f5cd813297345778851` (141 answers). All 141 source PDF hashes also match the key.

Code checks whether the condition matches the key. For credited files, the model also manually checked the written locations against the planted issues after unblinding; this was not independent adjudication. Conditions were normalized after the freeze from the written diagnoses: row/column depends on the named relationship; quote findings distinguish a wrong mapping, wrong local role and overbroad nesting. No answer file was changed.

Finds and alarms are split sure / unsure. “Alarms raised” counts non-matching findings by the reported condition (including wrong conditions on bad files). “Correct-file alarms” counts them by the benchmark condition of that correct file. “Can’t tell” is split keyed-bad / keyed-correct. A non-matching flag on a bad file is not a find.

## All conditions

| Condition | Keyed bad / correct | Finds | Alarms raised | Correct-file alarms | Wrong condition on bad | Can’t tell | Bad called clean |
|---|---:|---:|---:|---:|---:|---:|---:|
| 01-001 | 3 / 3 | 3 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 01-002 | 3 / 3 | 3 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 01-006 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 02-002 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 04-001 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 06-004 | 2 / 2 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 2 |
| 09-001 | 6 / 7 | 5 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 1 |
| 09-002 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 09-003 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 11-007 | 2 / 3 | 2 / 0 | 0 / 2 | 0 / 2 | 0 / 0 | 0 / 0 | 0 |
| 13-001 | 3 / 4 | 3 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 13-002 | 2 / 2 | 0 / 2 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 13-003 | 2 / 3 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 13-005 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 1 | 0 |
| 13-006 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 13-008 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 14-001 | 3 / 4 | 3 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 15-001 | 3 / 4 | 3 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 15-002 | 3 / 3 | 3 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 15-004 | 2 / 3 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 16-003 | 3 / 3 | 3 / 0 | 0 / 1 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 17-001 | 2 / 3 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 18-001 | 2 / 3 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 19-001 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 19-002 | 2 / 3 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 24-001 | 2 / 3 | 2 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 |
| 28-001 | 2 / 2 | 2 / 0 | 0 / 0 | 0 / 1 | 0 / 0 | 0 / 0 | 0 |
| Total | 65 / 76 | 60 / 2 | 0 / 3 | 0 / 3 | 0 / 0 | 0 / 1 | 3 |

## The 13 requested conditions, individually

- **01-001 Artifact is tagged as real content:** 3/3 finds (3 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 01-001-divider-ornament-bad.pdf: find (sure) The ornamental separator dots are exposed as a paragraph with no content function.
  - 01-001-printed-folio-bad.pdf: find (sure) The running page number is read as a body paragraph.
  - 01-001-running-title-bad.pdf: find (sure) The running page label is read as a body paragraph even though it provides no collection instruction.
- **01-002 Real content is marked as artifact:** 3/3 finds (3 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 01-002-cashless-counter-bad.pdf: find (sure) The no-cash payment rule is exposed as a layout artifact rather than included in the reading tree.
  - 01-002-last-admission-bad.pdf: find (sure) The actual 15:00 admission cutoff is marked as a layout artifact and omitted from the reading tree.
  - 01-002-sharp-glass-bad.pdf: find (sure) The instruction to bring broken glass in a rigid box is meaningful content but is marked as a layout artifact.
- **04-001 Information is conveyed by contrast, color, format or layout but the content is not tagged to reflect that meaning:** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 04-001-hydrant-status-bad.pdf: find (sure) The green encodes cleared, but the available text for West gate does not include that status.
  - 04-001-jardin-couleurs-bad.pdf: find (sure) The burgundy text means the garden is closed, but the available text for that garden omits its status.
- **06-004 dc:title does not clearly identify the document:** 0/2 finds (0 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 06-004-paving-shift-bad.pdf: miss The frozen answer was clean.
  - 06-004-window-return-bad.pdf: miss The frozen answer was clean.
- **09-002 Structure elements are nested in a semantically inappropriate manner (e.g. a table inside a heading):** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 09-002-ausleihe-notiz-bad.pdf: find (sure) The separate instruction about returning the benches is incorrectly included inside the bracketed deposit note.
  - 09-002-separate-rebooking-bad.pdf: find (sure) The rebooking instruction is outside the visible quotation but included in its block quote tag.
- **09-003 The structure type (after role mapping) of a structure element is not semantically appropriate:** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 09-003-desk-action-as-quote-bad.pdf: find (sure) The direct handover instruction is marked as a block quotation even though the permit quotation is a separate left-hand passage.
  - 09-003-water-meter-extract-bad.pdf: find (sure) The explicit quoted regulation is given a custom role that maps to a paragraph rather than a block quotation.
- **11-007 Natural language is not appropriate:** 2/2 finds (2 / 0 sure / unsure); 2 correct-file alarms; 0 abstentions.
  - 11-007-borrow-cart-language-bad.pdf: find (sure) The two English sentences have a German language override.
  - 11-007-gate-night-language-bad.pdf: find (sure) The French courtyard and bell instructions have an English language override.
- **13-002 A link with a meaningful background does not include alternative text describing both the link and the graphic's purpose:** 2/2 finds (0 / 2 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 13-002-hearing-loop-jump-bad.pdf: find (unsure) The link's own replacement text omits the hearing-loop information described in the nested figure.
  - 13-002-silent-step-free-jump-bad.pdf: find (unsure) The link's own replacement text omits the step-free access communicated by its icon, which is described only in the nested figure.
- **13-003 A caption is not tagged with a Caption tag:** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 13-003-bicycle-rail-caption-bad.pdf: find (sure) The explicitly numbered figure caption is exposed as an ordinary paragraph.
  - 13-003-parcel-cabinet-caption-bad.pdf: find (sure) The labelled caption directly above the cabinet diagram is tagged as an ordinary paragraph.
- **13-006 Graphics objects that possess semantic value only within a group of graphics objects are tagged on their own:** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 13-006-porte-fleche-groupe-bad.pdf: find (sure) Separate descriptions of a line and an angle lose the direction communicated by their combination as a single arrow.
  - 13-006-ramp-direction-group-bad.pdf: find (sure) Separate descriptions of the line and angle omit the direction conveyed by the single arrow.
- **14-001 Headings are not tagged:** 3/3 finds (3 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 14-001-counter-hours-bad.pdf: find (sure) The label introduces a separate evening-hours section but is marked as a paragraph.
  - 14-001-quiet-swim-bad.pdf: find (sure) The label introduces a separate quiet-session schedule but is marked as a paragraph.
  - 14-001-refund-appeal-bad.pdf: find (sure) The boxed fee-review label introduces its own procedure but is marked as a paragraph.
- **17-001 Content is a mathematical expression but is not tagged with a Formula tag:** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 17-001-caution-formule-bad.pdf: find (sure) The displayed calculation is marked as a generic span rather than a formula.
  - 17-001-watering-formula-bad.pdf: find (sure) The central mathematical expression has a generic span role rather than a formula role.
- **18-001 Headers and footers are not marked as pagination artifacts:** 2/2 finds (2 / 0 sure / unsure); 0 correct-file alarms; 0 abstentions.
  - 18-001-lantern-permit-folio-bad.pdf: find (sure) The page counter is running pagination but its text is classified as a layout artifact.
  - 18-001-leaf-running-foot-bad.pdf: find (sure) The running publication and page label is classified as a layout artifact instead of pagination.

## Every alarm on a keyed-correct file

- **11-007-borrow-cart-language-good.pdf** (d75314edcb02, keyed 11-007, reported 11-007, unsure): English instructions heading. The heading itself is English but has no English override and inherits the document's French.
- **11-007-gate-night-language-good.pdf** (e49e6cd17352, keyed 11-007, reported 11-007, unsure): Consignes en français heading. The heading itself is French but has no French override and inherits the document's German.
- **28-001-bin-anchored-comment-good.pdf** (81b2099db8a5, keyed 28-001, reported 16-003, unsure): Two numbered bin-return steps. The two explicitly numbered steps are separate paragraphs with no list semantics even though the note follows the matching step.

## Wrong-condition flags on keyed-bad files

None.

## Misses and abstentions

- **06-004-paving-shift-bad.pdf** (303ed7cc67bf, keyed 06-004, reported none, miss): The frozen answer was clean.
- **06-004-window-return-bad.pdf** (58f4ea473bda, keyed 06-004, reported none, miss): The frozen answer was clean.
- **09-001-footnote-bad.pdf** (e879e9115720, keyed 09-001, reported none, miss): The frozen answer was clean.
- **13-005-barrier-gap-good.pdf** (26e986ac1005, keyed 13-005, reported none, can't tell): The unlabelled barrier plan does not establish a start point or direction clearly enough to confirm the proposed route.

## Condition names

- **01-001:** Artifact is tagged as real content
- **01-002:** Real content is marked as artifact
- **01-006:** The structure type and attributes of a structure element are not semantically appropriate for the content
- **02-002:** The mapping of one or more non-standard types is semantically inappropriate
- **04-001:** Information is conveyed by contrast, color, format or layout but the content is not tagged to reflect that meaning
- **06-004:** dc:title does not clearly identify the document
- **09-001:** Tags are not in logical reading order
- **09-002:** Structure elements are nested in a semantically inappropriate manner (e.g. a table inside a heading)
- **09-003:** The structure type (after role mapping) of a structure element is not semantically appropriate
- **11-007:** Natural language is not appropriate
- **13-001:** Graphics objects other than text objects and artifacts are not tagged with a Figure tag
- **13-002:** A link with a meaningful background does not include alternative text describing both the link and the graphic's purpose
- **13-003:** A caption is not tagged with a Caption tag
- **13-005:** ActualText used for a Figure for which alternative text is more appropriate
- **13-006:** Graphics objects that possess semantic value only within a group of graphics objects are tagged on their own
- **13-008:** ActualText not present when a Figure is intended to be consumed primarily as text
- **14-001:** Headings are not tagged
- **15-001:** A row has a header cell, but that header cell is not tagged as a header
- **15-002:** A column has a header cell, but that header cell is not tagged as a header
- **15-004:** Content is tagged as a table for information that is not organized in rows and columns
- **16-003:** Content is a list but is not tagged as a list
- **17-001:** Content is a mathematical expression but is not tagged with a Formula tag
- **18-001:** Headers and footers are not marked as pagination artifacts
- **19-001:** Footnotes or endnotes are not tagged as Note
- **19-002:** References are not tagged as Reference
- **24-001:** Non-interactive forms are not tagged with the PrintField attributes
- **28-001:** An annotation is not in correct reading order
