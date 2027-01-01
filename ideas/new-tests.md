# New Test Cases Suggested by the Problem Shapes (Missing From Current Twins)

The current `twins/` corpus covers 27 of the 48 human-judged Matterhorn 1.1 conditions using single-page, born-digital, static municipal notices. Mapping all 48 conditions into 7 problem shapes exposes 21 untouched human-judged conditions and several blind spots inside covered conditions (including adversarial cases that would break our own Experiments 1–3).

All 12 test pairs below use invented municipalities and notices (no real people, organizations, or private documents). Each pair preserves identical rendered pixels between good and bad twins unless noted for dynamic/media fixtures.

## 1. `08-001-scanned-fee-ocr-digit-swap` (Shape 5 — Condition `08-001`)
- **Defect:** A scanned parking-permit notice for the invented municipality of *Kiesbach* shows "CHF 45" in the page image, while the invisible OCR text layer (`Tr 3`) reads "CHF 15" and drops two words in the deadline line.
- **Why today's checkers miss it:** Machine checkers only verify that invisible text is tagged and Unicode-mapped (`10-001`, `31-027`); they never compare the invisible text stream against the rendered scan pixels.
- **Correct counterpart:** Identical raster scan pixels; the invisible OCR text layer accurately reads "CHF 45" and matches every visible word.

## 2. `08-002-untagged-ocr-layer-notice` (Shape 3 — Condition `08-002`)
- **Defect:** A scanned garbage-collection schedule for *Lindenhofen* contains an accurate invisible OCR text layer, but the OCR text is painted outside any marked-content sequence or marked as an `Artifact` while only a whole-page `<Figure>` with generic `/Alt` is tagged.
- **Why today's checkers miss it:** If the OCR layer is marked `Artifact` and the page image is wrapped in `<Figure>` with `/Alt`, `01-005` (untagged content) and `13-004` (missing alt) both pass cleanly.
- **Correct counterpart:** Identical page raster; the OCR text lines are tagged as `<H1>`, `<P>`, and `<L>` inside `StructTreeRoot` while the background scan image is marked `Artifact`.

## 3. `15-005-multi-tier-budget-table-ambiguous-header` (Shape 4 — Condition `15-005`)
- **Defect:** A two-tier municipal hall-rental fee table for *Buchenau* has spanning top headers ("Weekdays", "Weekends") over sub-headers ("Half-day", "Full-day") and row headers ("Residents", "Non-residents"), all tagged `<TH>` with `/Scope /Column` or `/Scope /Row` but without `/ID` and `/Headers` arrays—leaving a cell's governing multi-tier headers ambiguous.
- **Why today's checkers miss it:** `15-003` passes because every `<TH>` has a `/Scope`, and grid-regularity checks pass because `ColSpan` sums match; checkers do not verify whether `/Scope` alone unambiguously resolves multi-level header ownership.
- **Correct counterpart:** Identical pixels; each `<TH>` has a unique `/ID` and each `<TD>` explicitly lists its governing `/Headers` array.

## 4. `15-001-all-td-table-no-sibling-th` (Shape 3 — Condition `15-001` / `15-002`, Adversarial to Our Experiments 1 & 3)
- **Defect:** A 4x3 library opening-hours table for *Steinmatt* has bold shaded column headers in row 0 and bold row headers in column 0, but EVERY cell in the entire table is tagged `<TD>` (zero `<TH>` cells anywhere).
- **Why today's checkers miss it:** Standard PDF/UA-1 machine rules (`09-004`, `15-003`) only require `/Scope` on `<TH>` cells that exist; a table with zero `<TH>` cells passes veraPDF—and also defeats our Experiment 1's `row0TH >= 1` symmetry rule!
- **Correct counterpart:** Identical pixels; row 0 uses `<TH>` with `/Scope /Column` and column 0 (rows 1–3) uses `<TH>` with `/Scope /Row`.

## 5. `16-001-ordered-list-missing-listnumbering` (Shape 3 — Condition `16-001`)
- **Defect:** A three-step dog-registration procedure for *Waldbrücke* is properly tagged `<L><LI><Lbl><LBody>` with labels `1.`, `2.`, `3.`, but the `<L>` element omits the `/A << /O /List /ListNumbering /Decimal >>` attribute entirely.
- **Why today's checkers miss it:** `09-005` only checks `<L>/<LI>/<Lbl>/<LBody>` syntax; omitting `/ListNumbering` is valid for unordered lists, so machine checkers cannot tell that `1.`, `2.`, `3.` is an ordered list without inspecting `<Lbl>` glyphs.
- **Correct counterpart:** Identical pixels and list tags, with `/A << /O /List /ListNumbering /Decimal >>` on `<L>`.

## 6. `16-002-ordered-list-roman-marked-none` (Shape 3 — Condition `16-002`)
- **Defect:** A municipal bylaw outline for *Eichenried* uses Roman numerals `I.`, `II.`, `III.` in `<Lbl>`, while `<L>` sets `/ListNumbering /None`.
- **Why today's checkers miss it:** `/None` is a syntactically legal PDF `ListNumbering` value, so schema validators accept it without checking whether the visible labels are ordered Roman numerals.
- **Correct counterpart:** Identical pixels; `<L>` sets `/ListNumbering /UpperRoman`.

## 7. `18-002-running-header-missing-subtype` (Shape 1 — Condition `18-002`)
- **Defect:** A two-page water-shutoff notice for *Mühlbach* marks its running header ("Mühlbach Water Works") and running footer ("Page 1 of 2") as `/Artifact << /Type /Pagination >>` but omits `/Subtype /Header` and `/Subtype /Footer`.
- **Why today's checkers miss it:** Machine checks verify `/Artifact` wrapper syntax (`01-003`, `01-004`), not whether a `Pagination` artifact declares its `Header` or `Footer` subtype.
- **Correct counterpart:** Identical pixels; the top pagination artifact carries `/Subtype /Header` and the bottom carries `/Subtype /Footer`.

## 8. `12-001-stretched-bracket-glyph-split` (Shape 5 — Condition `12-001`)
- **Defect:** A fee-calculation formula in a *Talblick* notice draws a tall left curly brace by stacking three separate glyph fragments (top hook, vertical extender, bottom hook) in the content stream without wrapping them in a single `<Span>` carrying `/ActualText ({)`.
- **Why today's checkers miss it:** Each glyph fragment maps to a valid Unicode code point (`10-001` passes), so machine validators see three valid characters rather than a broken stretched delimiter.
- **Correct counterpart:** Identical pixels; the three stacked glyph fragments are grouped inside a `<Span>` with `/ActualText ({)`.

## 9. `14-004-roman-numeral-custom-heading` (Shape 3 — Condition `14-004`)
- **Defect:** A council regulation for *Riedberg* uses custom structure types `/SectionI` and `/SectionII` mapped via `/RoleMap` to `/H` (generic) or `/Div` instead of Arabic-numeral standard heading types `/H1` and `/H2`.
- **Why today's checkers miss it:** `/RoleMap` terminates in standard types (`02-001` passes) and has no cycles (`02-003` passes); machine validators do not know that `/SectionII` represents a numbered level-2 heading.
- **Correct counterpart:** Identical pixels; `/RoleMap` maps `/SectionI -> /H1` and `/SectionII -> /H2`.

## 10. `14-005-deep-level-seven-heading-flattened` (Shape 3 — Condition `14-005`)
- **Defect:** A deeply nested zoning code excerpt for *Kaltbrunnen* has a 7th-level subsection heading visually styled as level 7, but tagged as `<H6>` (repeating level 6) or `<P>` instead of `<H7>` (role-mapped to `<H6>` or `<P>` per PDF/UA-1).
- **Why today's checkers miss it:** Heading-skip checks (`14-003`) pass because `H6 -> H6` or `H6 -> P` skips no levels; only visual/outline semantics show that it is a 7th-level heading.
- **Correct counterpart:** Identical pixels; the 7th-level heading uses `<H7>` with `/RoleMap << /H7 /H6 >>`.

## 11. `22-001-article-thread-reversed-columns` (Shape 2 — Condition `22-001`)
- **Defect:** A two-column newsletter for *Sonnental* has a completely correct `StructTreeRoot` reading order (left column then right column), but its PDF `/Threads` article beads traverse the right column first and the left column second.
- **Why today's checkers miss it:** Validators check that `/Threads` dictionaries are syntactically valid, never comparing bead rectangles against logical reading order or `StructTreeRoot` sequence.
- **Correct counterpart:** Identical pixels and tag tree; `/Threads` beads follow left column then right column.

## 12. `29-001-keystroke-timeout-permit-form` & `05-003-unpaired-beep-alert` (Shape 6 — Conditions `29-001`, `05-003`)
- **Defect:** An interactive permit-application form for *Bergwies* attaches a PDF JavaScript `/K` (Keystroke) action that rejects input if the gap between consecutive keystrokes exceeds 1.5 seconds (`29-001`), and an `/V` (Validate) action that calls `app.beep(0)` without updating any visible text field or `app.alert()` (`05-003`).
- **Why today's checkers miss it:** Standard validators do not parse PDF JavaScript ASTs for timing dependencies or unpaired `app.beep()` calls; they only emit generic manual-review notices.
- **Correct counterpart:** Identical visual form layout; the Keystroke script validates character format without any timestamp/timer check, and the Validate script pairs `app.beep(0)` with a visible error message / `app.alert()`.
