# Disputes and undecided cases

The [Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf) governs this checker. The keys are condition-level expectations. The final evidence is a local, offline run of [veraPDF 1.30.4](https://github.com/veraPDF/veraPDF-library/releases/tag/v1.30.4) against the same 806 inputs. Its profile test numbers are not always the same as the Matterhorn's ISO paragraph identifiers. A different-clause rejection does not count as a finding.

| Condition and clause | File(s) | Verdict |
|---|---|---|
| 02-003, UA1:7.1-3 | `pdf-tests-tags/02-003-unused-three-node-cycle-fail.pdf` | Checker and key: fail. veraPDF 1.30.4: accepted. The protocol expressly covers every role-map entry, used or unused. |
| 02-003, UA1:7.1-3 | `pdf-tests-tags/02-003-two-node-cycle-fail.pdf` | All three agree. The live rule description for veraPDF test `7.1-6` explicitly names circular mappings; the apparent discrepancy is a numbering difference, not a different failed condition. |
| 02-004, UA1:7.1-4 | `pdf-tests-tags/02-004-unused-standard-indirect-fail.pdf` | Checker and key: fail. veraPDF 1.30.4: accepted. An unused mapping from a standard role is still a remap. |
| 06-002, UA1 §5 | `pdf-tests-meaning/control-06-xmp-attribute-syntax.pdf` | Checker and key: no missing identifier. Live veraPDF rejected it solely under profile rule `5-3`, the prefix rule. The RDF property is identified by its namespace URI and local name. ISO 14289-1 §5 expressly calls `pdfuaid` the required schema prefix, so veraPDF has a textual basis for its separate serialization finding; it is not evidence that the RDF identifier is absent. |
| 06-002, UA1 §5 | `pdf-tests-meaning/06-001-no-metadata-fail.pdf`, `06-001-unreferenced-xmp-fail.pdf` | Checker and key agree: 06-002 is secondary to 06-001; veraPDF reports only missing XMP. A stream that the Catalog does not reference cannot carry the Catalog identifier. This is a distinction between reporting the prerequisite alone and also reporting the unmet identifier requirement. |
| 06-002, UA1 §5 | 107 regenerated tags PDFs and 145 regenerated fonts PDFs | The checker abstains on invalid UTF-8. Sample XMP begins with raw `FF` where the packet wrapper should have a Unicode marker. This is not a prefix or RDF matching issue. There is no 06-002 key on these files. All affected cases are named in `corpus-results.json`; no claim is made that veraPDF checked their XML encoding. |
| 09-007, UA1:7.2-1 | `pdf-tests-tags/09-007-rt-outside-ruby-fail.pdf`, `09-007-ruby-missing-rb-fail.pdf` | Checker and key: fail; veraPDF accepted both. Neither an isolated RT nor a Ruby assembly with no RB satisfies ISO 32000-1 §14.8.4.4.4, Table 339. |
| 09-008, UA1:7.2-1 | `pdf-tests-tags/09-008-warichu-missing-wp-fail.pdf`, `09-008-wt-outside-warichu-fail.pdf` | Checker and key: fail; veraPDF accepted both. The explicit group needs both WP children, and WT belongs in the assembly (ISO 32000-1 Table 339). |
| 17-002, UA1:7.7-1 | `pdf-tests-meaning/17-002-formula-actualtext-only-fail.pdf` | Checker and key: fail. Live veraPDF accepted this file and rejected the no-alternative negative. `/ActualText` is not `/Alt`; the Formula requirement names `/Alt`. |
| 19-004, UA1:7.9-2 | `pdf-tests-rest/19-004-note-collides-with-sect-id-bad.pdf` | Checker and key: fail; veraPDF accepted. ISO 32000-1 Table 323 makes the byte-string ID unique across all structure elements, not just Note. |
| 28-002, UA1:7.18.1-2 | `pdf-tests-objects/28-002-d.pdf` | Checker and key: no finding; live veraPDF flagged profile rule `7.18.1-1` for direct Annot parentage. Checkpoint 28 expressly exempts Popup. The key's claim that the exemption is in the individual row is inaccurate: it comes from the checkpoint note; the individual row excludes Widget, Link and PrinterMark. |
| 28-007, UA1:7.18.2-2 | `pdf-tests-objects/28-007-b.pdf` | Key: fail; no checker finding; integration review says veraPDF did not report it. The TrapNet has `/F 6`, which sets Hidden. Although the individual row speaks of existence, the protocol's checkpoint note explicitly makes all its rules inapplicable to Hidden annotations. The checker follows the protocol as requested. A literal reading of the standalone ISO prohibition is broader. |
| 28-014, UA1:7.18.6.2-1 | `pdf-tests-objects/28-014-b.pdf` | Checker and key: fail; integration review says veraPDF missed it. A selector rendition still contains a media rendition with an MCD lacking CT. ISO 32000-1 Table 274 ordinarily prohibits CT with a Form XObject; the PDF/UA clause and Matterhorn row state no such exception. The check applies the requested Matterhorn condition, not ordinary-PDF viability. |
| 28-015, UA1:7.18.6.2-1 | `pdf-tests-objects/28-015-b.pdf` | Checker and key: fail; integration review says veraPDF missed it. Nesting inside a selector does not remove a media clip data dictionary's Alt requirement. |
| 28-018, UA1:7.18.8-2 | `pdf-tests-objects/28-018-a.pdf`, `28-018-b.pdf` | Checker and key: fail; integration review says veraPDF missed both. Bare painting and painting tagged as real content are both outside Artifact. |
| 28-018, UA1:7.18.8-2 | `pdf-tests-objects/28-017-a.pdf`, `28-017-b.pdf`, `28-017-c.pdf` | Checker: additional undeclared finding. Each visible PrinterMark has painting outside Artifact. `28-017-c` is correctly keyed as passing 28-017 (it is absent from the logical structure) but is not a clean 28-018 control. The review implies veraPDF accepted this control. |
| 31-003, UA1:7.21.3.1-1 | `31-003-supplement-lower-fail.pdf`, `31-003-xobject-indirect-supplement-fail.pdf`, `31-003-xobject-indirect-supplement-pass.pdf`, `control-31-003-higher-cidfont-supplement.pdf` in fonts | Checker and key: CIDFont Supplement must be greater than or equal to CMap Supplement. veraPDF 1.30.4 applies `<=`, confirmed by its live failure predicate. The corpus README attributes the reversal to ISO 14289-1:2014; the [publicly available 2014 text, §7.21.3.1](https://dap.berkeley.edu/sites/default/files/pdf_iso_standard-14289-1-2014-sponsored.pdf), says “greater than or equal to” and agrees with Matterhorn. VeraPDF also uses this rule ID for Registry and Ordering mismatches (the 31-001 and 31-002 negatives) and unavailable unembedded CMaps (the two 31-006 negatives). Those are not counterexamples to the Supplement inequality. |
| 31-016, UA1:7.21.5-1 | `pdf-tests-fonts/31-016-simple-tt-widths-xobject-fail.pdf` | Checker and key: fail. veraPDF accepted. `/Widths` 518 and `hmtx` 520 differ by 2/1000 in text space; invoking a Form does not exempt the font. |
| 31-016, UA1:7.21.5-1 | `pdf-tests-fonts/control-31-022-agl-euro.pdf` | The file passes its keyed Adobe Glyph List test but has an explicit width for WinAnsi code 127 of 532; its selected bullet glyph measures 580. ISO 32000-1 Annex D describes the WinAnsi bullet fallback. The checker interprets consistent width information as including explicit entries in a font used to render, even when a particular code is not shown. veraPDF accepted. |
| 31-030, UA1:7.21.8-1 | `pdf-tests-fonts/31-030-cidtogidmap-to-zero-fail.pdf` | Checker and key: fail. veraPDF accepted. The nonzero CID in a showing operator selects GID 0 through the binary CIDToGIDMap. |
| All current conditions | `pdf-tests-rest/26-001-rc4-128-missing-p-bad.pdf`, `26-001-rc4-40-missing-p-bad.pdf` | qpdf cannot load either file without recovery; the checker abstains. These negative controls omit a required encryption-dictionary entry and are not positives for these checks. |

## Incidental and unresolved cases

- **06-002 / §5:** Live veraPDF also rejected `01-004-inapplicable-untagged-document.pdf` and `01-007-inapplicable-no-markinfo.pdf` under `5-1`. Both have unparseable XMP; the checker does not infer a missing RDF property from invalid XML. Neither is keyed for 06-002. The metadata cannot establish PDF/UA identification, but the precise missing-property judgment is unavailable without an XML-recovery policy.
- **31-016 / §7.21.5:** In both 31-020 missing-BaseEncoding negatives and the 31-021 MacExpert negative, the actual code-to-glyph mapping changes while the PDF width array stays the same. The independently resolved explicit widths in the index disagree with the program. These are additional defects, not three errors in the keyed mechanism.
- **31-016 / §7.21.5:** VeraPDF reported extra width failures on the indicated 31-017, 31-018, 31-022 and 31-025 files. Its width result depends on a missing or unresolvable mapping: some reports give the `.notdef` width or zero. The checker does not treat the width of a substitute or nonexistent glyph as evidence about the intended glyph. Where the intended mapping is not prescribed, it abstains. The width disagreement is unresolved without agreeing on a glyph-selection policy for those deliberately invalid inputs.
- **31-030 / §7.21.8:** Both 31-018 missing-cmap-entry files select a missing glyph and the key already records the secondary issue. The two 31-022 non-AGL negatives introduce names that have neither a usable cmap mapping nor a post-name fallback, so the checker reports a further `.notdef` issue. The 31-011 out-of-range CID and GID cases co-trigger 31-030 and are declared in the key. On 31-021-standard-encoding, veraPDF reported `.notdef`, but the named non-symbolic TrueType encoding does not define the ISO selection procedure here; the checker abstains rather than assuming a viewer fallback.

Evidence: [committed tags veraPDF report](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/pdf-tests-tags/verapdf-report.json), [rest clause report](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/pdf-tests-rest/verapdf-report.json), [objects integration review](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/pdf-tests-objects/REVIEW.md) and [coverage table](https://github.com/blackmath88/climbing-the-matterhorn/blob/65073ccd25b4837de3efe804aae166894ab3a630/docs/TEST-COVERAGE.md).

<!-- generated case index -->

## Per-file comparison index

Automatically indexed from the final machine results. Includes relevant veraPDF profile-rule disagreements, undeclared checker findings, and keyed misses or abstentions. The curated analysis above gives the reason and interpretation; unrelated veraPDF clauses do not count as finds.

| Matterhorn / ISO clause | File | Pinned key for this rule | Checker | veraPDF 1.30.4 live |
|---|---|---|---|---|
| 02-003 / 7.1-3 | `pdf-tests-tags/02-003-unused-three-node-cycle-fail.pdf` | fail | Circular role mapping: /AlphaRole → /BetaRole → /GammaRole → /AlphaRole | No matching finding |
| 02-004 / 7.1-4 | `pdf-tests-tags/02-004-unused-standard-indirect-fail.pdf` | fail | Standard structure type /Art mapped to /Sect | No matching finding |
| 06-002 / 5 | `pdf-tests-meaning/06-001-no-metadata-fail.pdf` | secondary fail | No Catalog Metadata stream carrying a PDF/UA part 1 identifier | No matching finding |
| 06-002 / 5 | `pdf-tests-meaning/06-001-unreferenced-xmp-fail.pdf` | secondary fail | No Catalog Metadata stream carrying a PDF/UA part 1 identifier | No matching finding |
| 06-002 / 5 | `pdf-tests-meaning/control-06-xmp-attribute-syntax.pdf` | pass | No finding | Flags related prefix rule 5-3 |
| 06-002 / 5 | `pdf-tests-tags/01-004-inapplicable-untagged-document.pdf` | not keyed (01-004) | Abstains: XMP XML encoding unsupported or invalid | Flags 5-1 |
| 06-002 / 5 | `pdf-tests-tags/01-007-inapplicable-no-markinfo.pdf` | not keyed (01-007) | Abstains: XMP XML encoding unsupported or invalid | Flags 5-1 |
| 09-007 / 7.2-1 | `pdf-tests-tags/09-007-rt-outside-ruby-fail.pdf` | fail | /RT is not an immediate child of Ruby | No matching finding |
| 09-007 / 7.2-1 | `pdf-tests-tags/09-007-ruby-missing-rb-fail.pdf` | fail | Ruby requires immediate children RB RT or RB RP RT RP in that order | No matching finding |
| 09-008 / 7.2-1 | `pdf-tests-tags/09-008-warichu-missing-wp-fail.pdf` | fail | An explicit Warichu group requires WP WT WP in that order | No matching finding |
| 09-008 / 7.2-1 | `pdf-tests-tags/09-008-wt-outside-warichu-fail.pdf` | fail | /WT is not an immediate child of Warichu | No matching finding |
| 17-002 / 7.7-1 | `pdf-tests-meaning/17-002-formula-actualtext-only-fail.pdf` | fail | Formula has no /Alt text string on the structure element | No matching finding |
| 19-004 / 7.9-2 | `pdf-tests-rest/19-004-note-collides-with-sect-id-bad.pdf` | fail | Note /ID duplicates another structure element ID | No matching finding |
| 28-002 / 7.18.1-2 | `pdf-tests-objects/28-002-d.pdf` | pass | No finding | Flags 7.18.1-1 |
| 28-007 / 7.18.2-2 | `pdf-tests-objects/28-007-b.pdf` | fail | No finding | No matching finding |
| 28-014 / 7.18.6.2-1 | `pdf-tests-objects/28-014-b.pdf` | fail | Media clip data dictionary has no /CT entry | No matching finding |
| 28-015 / 7.18.6.2-1 | `pdf-tests-objects/28-015-b.pdf` | fail | Media clip data dictionary has no /Alt entry | No matching finding |
| 28-018 / 7.18.8-2 | `pdf-tests-objects/28-017-a.pdf` | not keyed (28-017) | PrinterMark appearance /N paints with S outside Artifact marked content | No matching finding |
| 28-018 / 7.18.8-2 | `pdf-tests-objects/28-017-b.pdf` | not keyed (28-017) | PrinterMark appearance /N paints with S outside Artifact marked content | No matching finding |
| 28-018 / 7.18.8-2 | `pdf-tests-objects/28-017-c.pdf` | not keyed (28-017) | PrinterMark appearance /N paints with S outside Artifact marked content | No matching finding |
| 28-018 / 7.18.8-2 | `pdf-tests-objects/28-018-a.pdf` | fail | PrinterMark appearance /N paints with S outside Artifact marked content | No matching finding |
| 28-018 / 7.18.8-2 | `pdf-tests-objects/28-018-b.pdf` | fail | PrinterMark appearance /N paints with S outside Artifact marked content | No matching finding |
| 31-003 / 7.21.3.1-1 | `pdf-tests-fonts/31-003-supplement-lower-fail.pdf` | fail | CIDFont Supplement 1 is less than CMap Supplement 2 | No matching finding |
| 31-003 / 7.21.3.1-1 | `pdf-tests-fonts/31-003-xobject-indirect-supplement-fail.pdf` | fail | CIDFont Supplement 0 is less than CMap Supplement 3 | No matching finding |
| 31-003 / 7.21.3.1-1 | `pdf-tests-fonts/31-003-xobject-indirect-supplement-pass.pdf` | pass | No finding | Flags 7.21.3.1-1 |
| 31-003 / 7.21.3.1-1 | `pdf-tests-fonts/control-31-003-higher-cidfont-supplement.pdf` | pass | No finding | Flags 7.21.3.1-1 |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-016-simple-tt-widths-xobject-fail.pdf` | fail | code 66 (/B): PDF horizontal advance 518 differs from font advance 520 | No matching finding |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-017-only-symbol-cmap-fail.pdf` | not keyed (31-017) | Abstains: TrueType font lacks a prescribed Unicode or Mac Roman cmap and the glyph name is unavailable | Flags 7.21.5-1 |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-018-missing-in-1-0-cmap-page2-fail.pdf` | not keyed (31-018) | No finding | Flags 7.21.5-1 |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-018-missing-in-3-1-cmap-fail.pdf` | not keyed (31-018) | No finding | Flags 7.21.5-1 |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-020-indirect-missing-baseencoding-fail.pdf` | not keyed (31-020) | code 39 (/quoteright): PDF horizontal advance 204 differs from font advance 213.5 | No matching finding |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-020-inline-missing-baseencoding-page2-fail.pdf` | not keyed (31-020) | code 39 (/quoteright): PDF horizontal advance 204 differs from font advance 213.5 | No matching finding |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-021-baseencoding-macexpert-fail.pdf` | not keyed (31-021) | code 71 (/onequarter): PDF horizontal advance 731 differs from font advance 734; code 72 (/onehalf): PDF horizontal advance 764 differs from font advance 725.5; code 73 (/threequarters): PDF horizontal advance 280 differs from font advance 742 | No matching finding |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-022-non-agl-direct-fail.pdf` | not keyed (31-022) | No finding | Flags 7.21.5-1 |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/31-025-symbolic-missing-cmap-fail.pdf` | not keyed (31-025) | Abstains: Symbolic TrueType mapping not prescribed by PDF 1.7 for these cmap tables | Flags 7.21.5-1 |
| 31-016 / 7.21.5-1 | `pdf-tests-fonts/control-31-022-agl-euro.pdf` | not keyed (31-022) | code 127 (/bullet): PDF horizontal advance 532 differs from font advance 580 | No matching finding |
| 31-030 / 7.21.8-1 | `pdf-tests-fonts/31-018-missing-in-1-0-cmap-page2-fail.pdf` | secondary fail | Shown character <42> selects the .notdef glyph | No matching finding |
| 31-030 / 7.21.8-1 | `pdf-tests-fonts/31-018-missing-in-3-1-cmap-fail.pdf` | secondary fail | Shown character <43> selects the .notdef glyph | No matching finding |
| 31-030 / 7.21.8-1 | `pdf-tests-fonts/31-021-standard-encoding-fail.pdf` | not keyed (31-021) | Abstains: Named non-symbolic TrueType encoding is not prescribed by PDF 1.7 §9.6.6.4 | Flags 7.21.8-1 |
| 31-030 / 7.21.8-1 | `pdf-tests-fonts/31-022-non-agl-direct-fail.pdf` | not keyed (31-022) | Shown character <41> selects the .notdef glyph | No matching finding |
| 31-030 / 7.21.8-1 | `pdf-tests-fonts/31-022-non-agl-xobject-fail.pdf` | not keyed (31-022) | Shown character <42> selects the .notdef glyph | No matching finding |
| 31-030 / 7.21.8-1 | `pdf-tests-fonts/31-030-cidtogidmap-to-zero-fail.pdf` | fail | Shown character <0002> selects the .notdef glyph | No matching finding |

## Changes on 2 January 2027, after the second fresh exam

- **31-016:** width entries of the spare WinAnsi codes (127, 129, 141, 143, 144, 157, 160, 173) are judged only when the code is really shown. This removes the finding on `control-31-022-agl-euro.pdf` described above. We now call it a false alarm.
- **31-016, unused characters:** a width entry of 0 for a character that is never shown counts as a placeholder. In 38 public documents, 12,637 of 12,673 raw messages were of this kind. The protocol text leaves it open. One font now gives one finding, with a count and up to three examples.
- **28-018:** a form drawn by the appearance is fine when everything it paints is marked as Artifact inside.
- **17-002:** an empty or blank `/Alt` counts as missing.
- **31-030, `pdf-tests-fresh2` file `bqnpcap7`:** keyed as a missing glyph for byte 81. PDF 1.7, Annex D, assigns a bullet to unused WinAnsi codes, so the checker reports no missing glyph. Disputed, counted as missed.
