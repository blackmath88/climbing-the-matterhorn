# origins.md — where each check's method comes from

Every check below was designed by first stripping the problem of everything PDF:
what is *seen*, what is *hidden*, and what a mistake costs. Then a distant field
with the same structure was found, and the method that works there in practice
was brought back — the method, not the field's vocabulary. For each check this
file records the field, the method, the assumption the method rests on, and the
piece of code in this folder that carries it.

Fields explicitly ruled out for borrowing (already tried elsewhere): layers in
archaeology, footnote signs in manuscripts, accounting, error-correcting codes.
Nothing below draws on them or on near neighbours of them.

The shared engine that makes these checks possible: `lib/reader.mjs` (PDF
parsing: classic xref, xref streams, hybrid files, object streams,
Flate/ASCIIHex filters), `lib/encodings.mjs` (text decoding), `lib/analyze.mjs`
(pages, runs, graphics, structure elements, MCID index, annotations, XMP),
`lib/langid.mjs` (language classification), `lib/lex.mjs` (all lexical and
geometric predicates).

---

## 01-001 — Artifact is tagged as real content

- **Field:** bioacoustics, bird-song monitoring.
- **Method:** Automatic monitors classify each recording as biological signal
  or abiotic noise by *structure* — periodic song elements versus broadband
  wind rumble — never by trying to interpret the meaning. Structure-based
  separation works on species and habitats the analyser has never seen.
- **Assumption:** Page furniture (folios, running heads, ornaments) has no
  sentence structure: digit-only strings, series labels with a page number,
  repeated identical glyphs. A real sentence (capital letter, full stop, many
  letters) has message structure, whatever document it appears in.
- **Code:** `conditions/artifact-content.mjs`, check `01-001`, using
  `looksLikeOrnament` and `looksLikeFurniture` from `lib/lex.mjs` plus the
  `marginBand` placement test. Elements carrying `/Alt` or `/ActualText` are
  exempt: an explicit alternative means the author asserted content.

## 01-002 — Real content is marked as artifact

- **Field:** bioacoustics, bird-song monitoring (same separation, opposite
  direction).
- **Method:** The noise classifier must also be checked against false
  negatives: a recording with clear song structure classified as noise is a
  lost species record. The structural test is applied to the *rejected* side.
- **Assumption:** Text hidden in an artifact is lost to assistive readers, so
  a full sentence (≥12 letters, sentence-ending punctuation) inside an artifact
  region is a defect unless it is structurally furniture.
- **Code:** `conditions/artifact-content.mjs`, check `01-002`: groups artifact
  runs by marked-content region, then `looksLikeFurniture`/`looksLikeOrnament`
  exemptions, then the `endsSentence` + letter-count test.

## 18-001 — Headers/footers not marked as pagination artifacts

- **Field:** natural-history collection curation.
- **Method:** A specimen label of a known kind (e.g. a determination slip) must
  be filed in its designated drawer; finding one in the wrong drawer is a
  filing error even though the label itself is genuine. Classification by kind
  determines the required location.
- **Assumption:** Text that is structurally page furniture, sitting in a
  margin band, belongs to the conventional category "pagination"; a generator
  that labels such a region with another artifact type misfiles it.
- **Code:** `conditions/artifact-content.mjs`, check `18-001`: the
  `looksLikeFurniture` test, the `marginBand` test, and the
  `artifactType === 'Pagination'` exemption.

## 04-001 — Meaning carried by colour alone

- **Field:** electrical installation colour-code inspection.
- **Method:** Every conductor whose colour carries meaning must also carry the
  decode *at the point of use* (a printed label at the terminal), because the
  colour chart at the distribution panel is not where the electrician is
  working. The inspector walks the terminal, not the panel.
- **Assumption:** If a legend in the document maps colour words to statuses,
  each coloured item must expose that status where the item is — printed in
  the item's own text, or in `/ActualText`//`/Alt` on the item or an ancestor.
  Hue comparison tolerates different colour systems by working with hue
  bands, not exact RGB values.
- **Code:** `conditions/meaning.mjs`, check `04-001`: `legendColorWords`
  (legend extraction), `hueOf`/`hueMatches` (hue-band comparison), the
  printed-status exemption, and the ancestor `/Alt`//`ActualText` walk.

## 06-004 — Title does not identify the document

- **Field:** rare-book cataloguing.
- **Method:** A "title proper" must identify the item; placeholder titles
  ("Untitled", "Notice") are cataloguing failures because access fails at the
  catalogue, not at the shelf. Cataloguing rules define identification by
  contrast with the item's actual distinguishing words.
- **Assumption:** If the machine-readable title is a placeholder generic, it is
  still acceptable when it repeats the identifying words of the document's
  visible main heading; otherwise it identifies nothing. Requires at least one
  visible heading to compare against, else the check abstains.
- **Code:** `conditions/meaning.mjs`, check `06-004`: `isGenericTitle` and the
  content-word overlap with the largest heading.

## 11-007 — Wrong language declaration

- **Field:** bioacoustics call classification and spam filtering (function-word
  language identification).
- **Method:** Classify a short passage by its function words — the "call" —
  not by attempting to understand it. Language identifiers built on stopword
  frequencies work on unseen topics because topic words are noise and function
  words are the signal.
- **Assumption:** A declared language must agree with the dominant function-word
  signal. To avoid alarms, the detector only votes when the passage is long
  enough (≥15 letters), the top language has ≥3 stopword hits, and it wins by
  ≥2× over the runner-up; otherwise the check abstains.
- **Code:** `conditions/meaning.mjs`, check `11-007`, with
  `lib/langid.mjs` (`detectLanguage`, its margins) and `langPrimary`.

## 09-001 — Tags not in logical reading order

- **Field:** wayfinding research in architecture.
- **Method:** Observational studies of how people read ordered panels: they
  read column by column, and they take printed sequence numbers as ground
  truth about order. Sign systems are audited against these strong
  conventions, not against guesses about intent.
- **Assumption:** Only *strong* evidence counts, because an alarm on a correct
  file costs as much as a missed defect. Two rules survive that bar: printed
  step numbers that go backwards in tagged order, and a right-hand block read
  before a left-hand block that sits beside it at the same height.
- **Code:** `conditions/structure.mjs`, check `09-001`: the numbered-run
  inversion rule and the side-by-side rule with `yOverlap`/page-width tests.

## 09-002 — Nesting does not fit the meaning

- **Field:** skeletal assembly in palaeontology.
- **Method:** Bones found far apart do not belong to the same animal. When
  assembling a specimen, a bone lying far outside the envelope of the other
  bones attributed to one individual is excluded, whatever the field label
  says. Distance is judged relative to body size.
- **Assumption:** A child element far outside the geometric envelope of its
  sibling children (relative to text line height) is not genuinely part of
  that container; the tagging misrepresents the layout.
- **Code:** `conditions/structure.mjs`, check `09-002`: the sibling-union
  envelope via `boxSeparation` with the threshold
  `max(36, 2.2 × median child font size)`.

## 09-003 — Element type does not fit the meaning

- **Field:** cue collation in theatre prompt books.
- **Method:** A stage manager collates standby cues against the script: a cue
  in the margin must pair with the moment it calls, and a scripted moment with
  a missing cue is a misassignment. Both directions of unpairing are defects,
  and a heading that names a cue type ("sound cue") corroborates the pairing.
- **Assumption:** A complete typographic quotation pairs with a quotation
  role; a BlockQuote holding no quotation marks at all, in a document that
  carries a real quotation, shows the roles are swapped. A quotation under a
  heading that names it a citation or extract corroborates the same reading.
- **Code:** `conditions/structure.mjs`, check `09-003`: the quote/BlockQuote
  pair-swap rules and "Rule C" (heading-cue corroboration), using
  `isQuoteWrapped` and `hasQuoteGlyphs`.

## 02-002 — Non-standard type mapped inappropriately

- **Field:** cue collation in theatre prompt books (same pairing logic,
  applied to the cue *vocabulary* instead of the cue placement).
- **Method:** A house that renames its cue shorthand must still map each
  renamed cue to the right moment; the collation test is run on the mapped
  name, and it is the mapping that is judged.
- **Assumption:** A custom type that maps to a non-quote role while holding a
  complete quotation is a wrong mapping; a custom type mapped to BlockQuote
  while holding plainly unquoted text (when a genuine quotation exists
  elsewhere) is wrong in the other direction. Requires a RoleMap and a real
  quotation to test against, else the check abstains.
- **Code:** `conditions/structure.mjs`, check `02-002`: `doc.roleMap` target
  versus `isQuoteWrapped`/`hasQuoteGlyphs` content tests.

## 14-001 — Heading not tagged as a heading

- **Field:** map-label hierarchy in cartography.
- **Method:** Cartographic generalisation assigns every label to a class
  (town, village, hamlet) by its typographic class — size, weight, colour —
  because map readers use those classes to read importance. A label set in the
  town class that is not a town is a classification failure, and the failure is
  visible *by class*, without knowing the place.
- **Assumption:** The document's own tagged headings define its heading style
  clusters (bold + size bucket + colour); a short, non-sentence paragraph in
  full heading style followed by body text is a heading that was not tagged as
  one. Abstains when there is no tagged heading to learn the style from.
- **Code:** `conditions/structure.mjs`, check `14-001`: `elementStyle`
  clustering, the sentence/scope exemptions, and the followed-by-body test.

## 15-001 — Row header not tagged as TH

- **Field:** index-term verification in lexicography.
- **Method:** In a printed dictionary, the headword of an entry is set in bold
  to mark its function, and proofreading verifies that the bold face is used
  for headwords only. Function is verified against *typographic convention
  plus structural position*, since content varies endlessly.
- **Assumption:** A leading cell set in bold against regular data cells in the
  same row is a row header; boldness is a real property of the text, not a
  generator trace. To avoid alarms the check requires corroboration (another
  row leading with a TH, or a second demoted bold row), and abstains on
  headerless tables (a bold first column may just be data emphasis).
- **Code:** `conditions/tables-lists.mjs`, check `15-001`: the bold-lead-cell
  test with the `anyTh`/`anyThInTable` corroboration gates.

## 15-002 — Column header not tagged as TH

- **Field:** index-term verification in lexicography (same convention,
  transposed direction).
- **Method:** The bold-face function test is applied inside a *known* header
  row: if the dictionary sets some headwords in the entry column bold and
  others not, the unbolded ones in the same functional position are checked
  individually against the convention.
- **Assumption:** Within a table's first row that already contains TH cells, a
  remaining TD cell set in bold, with regular data below it in the same
  column, is a demoted header cell. Row-scope rows are exempt (they are row
  headers, not column headers).
- **Code:** `conditions/tables-lists.mjs`, check `15-002`: the header-row
  bold-TD test with the `rowHasRowScope` exemption and below-column
  corroboration.

## 16-003 — Content is a list but not tagged as one

- **Field:** street-numbering ordnance surveying.
- **Method:** Consecutive house numbers imply a street: surveyors accept a
  street with no nameplate if the numbering runs, because numbering is the
  structural evidence of the street's existence. The evidence is the *run* of
  consecutive numbers, not any single panel.
- **Assumption:** Three or more sibling paragraphs carrying consecutive
  decimal markers (or three or more contiguous identical bullets), printed in
  one column with a steady vertical rhythm, are a printed list. The rhythm and
  alignment guards keep prose that merely mentions numbers (dates, amounts)
  from raising alarms; anything already under an L/LI is exempt.
- **Code:** `conditions/tables-lists.mjs`, check `16-003`: `listMarker` run
  detection with the x-spread and y-rhythm guards and the list-ancestor /
  list-descendant exemptions.

## 01-006 — List numbering attribute contradicts the markers

- **Field:** metrology.
- **Method:** An instrument's declared unit must match the scale it is read
  against; an instrument calibrated in millimetres but sold as inches is
  defective regardless of what it measures. The check is a unit *consistency*
  check, independent of content.
- **Assumption:** A declared `/ListNumbering` kind (Decimal, Disc, …) read
  against printed labels of a different kind is a mislabelled unit. Requires an
  L element that declares the attribute and printed labels to compare, else
  the check abstains.
- **Code:** `conditions/tables-lists.mjs`, check `01-006`: the
  `attrKind`/`printedKind` consistency comparison.

## 24-001 — Form field without PrintField attributes

- **Field:** customs declarations.
- **Method:** Every item on a declaration form must state its role and
  description; an undeclared item is rejected at the border whatever its
  content, because the officer processes the declared role, not the goods.
- **Assumption:** A Form element in a PDF that represents a paper form field
  must carry its PrintField declaration (`/O /PrintField` with `/Role` and
  `/Desc`); absence means the field's role is not declared to the reader.
- **Code:** `conditions/tables-lists.mjs`, check `24-001`: the
  `printFieldRole`/`printFieldDesc` absence test.

## 17-001 — Formula not tagged as a Formula

- **Field:** mathematics typesetting conventions.
- **Method:** Mathematical typesetting classifies displayed equations by
  *form*, not subject: an equals sign set as its own line between short
  operands is displayed mathematics by the conventions of the trade, whatever
  the field the equation belongs to.
- **Assumption:** An element whose entire text matches an arithmetic
  assignment pattern (short operand, equals sign, short operand) is displayed
  mathematics and should carry a Formula role. The pattern is deliberately
  narrow to avoid alarming prose that merely contains an equals sign.
- **Code:** `conditions/tables-lists.mjs`, check `17-001`:
  `isArithmeticAssignment` from `lib/lex.mjs`.

## 13-001 — Meaningful graphic not tagged as a Figure

- **Field:** forensic image triage.
- **Method:** Triage classifies an image by the *amount of distinct structure*
  it contains, not by what it depicts: many strokes of different kinds make a
  picture worth describing; a single filled band is background. This works on
  images whose subject the examiner has never seen.
- **Assumption:** A graphic of several parts, or one part of substantial area,
  that the author marked with an explicit alternative but left in a plain text
  role, is a picture the tagging failed to name. Abstains when there are no
  graphics at all.
- **Code:** `conditions/figures.mjs`, check `13-001`: the part-count and
  area tests over `allGraphics` gated on the presence of `/Alt`//`ActualText`.

## 13-002 — Link alternative omits the icon's statement

- **Field:** exhibit handling in court evidence chains.
- **Method:** When a compound exhibit is admitted, the summary must carry every
  component's meaning; a summary that repeats only the label drops the
  component's asserted statement from the record, and opposing counsel objects
  to the gap, not to the label.
- **Assumption:** A link alternative that fails to carry the indicative content
  of a nested, non-decorative figure's description drops the icon's statement.
  Coverage is measured by indicative-cue words (shape and identity words), so
  decorative descriptions ("double line") never raise alarms.
- **Code:** `conditions/figures.mjs`, check `13-002`: `isDecorativeAlt` gate,
  `indicativeCue` extraction, and the ≥50% coverage threshold.

## 13-003 — Caption not tagged as a Caption

- **Field:** museum inventory practice.
- **Method:** An item labelled "Fig. 3" is a caption in the catalogue wherever
  it physically sits — on the wall, below, or beside the object. The label
  convention, verified against the inventory, assigns the category.
- **Assumption:** A line following the "Figure N" caption convention and
  adjoining a Figure element is a caption whatever it is tagged as. Adjoining
  is measured (distance ≤45 pt with horizontal overlap) to avoid pairing
  captions with far-off text.
- **Code:** `conditions/figures.mjs`, check `13-003`: `captionPattern` plus
  the `boxSeparation`/`xOverlap` adjacency test.

## 13-005 — ActualText where Alt is appropriate

- **Field:** diplomatics (charter examination).
- **Method:** A seal impression is *described*, while the engraved legend text
  on it is *transcribed*; substituting one for the other misrepresents the
  artefact. Examiners test which treatment each element of a document received.
- **Assumption:** A spatial graphic is consumed as a description (`/Alt`);
  `/ActualText` is literal replacement text. A Figure carrying only
  `/ActualText` for a spatial graphic offers a transcription where a
  description belongs.
- **Code:** `conditions/figures.mjs`, check `13-005`: the
  `actualText != null && alt == null` test with graphic-area gates.

## 13-006 — Grouped graphic tagged as separate figures

- **Field:** forensic image triage (same evidence discipline, composition
  test).
- **Method:** Parts that only make sense as one shape — an arrow shaft plus its
  head — are reassembled as one exhibit; entering them as two exhibits
  misrepresents the object under examination.
- **Assumption:** Two touching figures (within 12 pt) whose alternatives each
  describe only their own part describe the pieces of one shape; they should
  be one grouped Figure. Abstains for figures whose alternatives describe
  things rather than shapes (two meaningful emblems side by side are fine).
- **Code:** `conditions/figures.mjs`, check `13-006`: `isShapeDescription`
  on both alternatives plus the `boxSeparation` proximity test.

## 13-008 — Outlined lettering without verbatim text

- **Field:** diplomatics (charter examination), transposition direction.
- **Method:** Where lettering is the artefact — the engraved legend — the
  examination requires a verbatim transcription; describing the engraving's
  carrier ("a bronze plaque, three lines of capitals") without transcribing
  the legend is an incomplete record.
- **Assumption:** A figure whose alternative says it reproduces lettering
  (stencil, wordmark, letter counts) is lettering-as-artwork: it needs
  `/ActualText` with the verbatim text, not just a description of the
  lettering's carrier.
- **Code:** `conditions/figures.mjs`, check `13-008`: the stencil/letter-count
  cues in the alternative, gated on no `/ActualText` and no text runs.

## 19-001 — Note not tagged as Note

- **Field:** plate-number verification in museum inventories.
- **Method:** A caption key in the text ("see plate 4") must match the
  numbered exhibit it points to, and that exhibit must be registered under the
  right category; the inventory check walks each key to its target and checks
  the registration.
- **Assumption:** A parenthesised key that matches a key on a Reference marker
  elsewhere is a note body and belongs under a Note. Keys are restricted to
  parentheses and to keys actually used by Reference markers, so dates,
  amounts and bracket codes in prose never pair spuriously.
- **Code:** `conditions/notes.mjs`, check `19-001`: the paren-key `refKeys`
  set built from Reference markers and the matching leading-key test.

## 19-002 — Reference not tagged as Reference

- **Field:** plate-number verification in museum inventories (same walk, other
  direction).
- **Method:** The inventory walk also checks that a plate pointer in the text
  is registered as a pointer: an entry that is *only* a key must have a target
  somewhere, and having the target is what makes it a pointer rather than
  stray text.
- **Assumption:** An element whose entire text is one bracketed or
  parenthesised key, with a second occurrence elsewhere in the document (the
  source entry it points to), is a reference marker and should be tagged
  Reference. The second-occurrence requirement prevents lone brackets from
  raising alarms.
- **Code:** `conditions/notes.mjs`, check `19-002`: `isOnlyKey` plus the
  `entryKeys` ≥2 pairing requirement.

## 28-001 — Annotation out of reading order

- **Field:** chain-of-custody timestamps in forensic logging.
- **Method:** A log entry must be recorded at the moment of its anchor event;
  a timestamp that falls after a later event shows the record was inserted out
  of sequence. Auditors compare each entry's position against the position of
  the events it refers to.
- **Assumption:** A comment annotation is anchored where its icon sits; if a
  content block clearly below the icon (within its horizontal region) is read
  *earlier* in the tag order, the annotation was placed out of order. The
  ±120 pt horizontal gate and the 30 pt vertical gate keep unrelated far-away
  blocks from pairing with the icon.
- **Code:** `conditions/notes.mjs`, check `28-001`: the icon-rect versus
  earlier-order-block comparison with region gates.
