# pdf-tests-long5: 10 more long documents, each in a correct and a flawed version

This was the fourth secret exam of 2 January 2027, then called `pdf-exam-long5`. It is public since the tools were examined with it, so it proves nothing new about tools that have seen it. Results: [docs/TEST-COVERAGE.md](../docs/TEST-COVERAGE.md).

A self-contained PDF/UA-1 accessibility benchmark with 10 long, realistic, multi-page documents (6 to 7 pages each, 20 PDFs total: 10 fully valid PDF/UA-1 files and 10 pixel-identical flawed twins) in German (`de-CH`), French (`fr-CH`), Italian (`it-CH`), and English (`en-GB`).

All people, municipalities, clubs, clinics, addresses, phone numbers, URLs, and notices are entirely invented. Free system fonts (Caladea and Liberation Sans / Mono) are bundled in `fonts/` with their original license texts.

## Usage

Requires Node 20 or Node 24 (zero npm dependencies, no network access):

```bash
node generate.mjs OUTDIR
```

This deterministically generates all 20 PDFs (using random-looking ID filenames with no answer hints) and `key.json` into `OUTDIR`. The answer key is also stored here as `key.json`.

To run the full automated verification suite (requires `qpdf`, `pdftoppm`, `pdftotext`, and `verapdf` 1.28+):

```bash
node test/verify.mjs
```

To inspect the logical structure tree of any generated PDF:

```bash
node test/dump-tree.mjs OUTDIR/<id>.pdf
```

## Summary Metrics

- **Documents:** 10 pairs (20 PDFs), 6–7 pages each (64 unique pages, 128 total).
- **Total mistakes:** 70 (7 per flawed document, at most 1 per condition per document).
- **Distinct Matterhorn Protocol 1.1 conditions:** 55 (exceeds the 42 minimum).
- **Evidence split:** 33 `file` / 37 `picture and tags`.
- **Correct versions:** All 10 pass `veraPDF 1.30.4 -f ua1`, `qpdf --check`, and contain no forbidden hint words in unpacked form.
- **Pixel equality:** Every correct/flawed pair is byte-for-byte identical when rendered to PNG via `pdftoppm`.
- **Determinism:** Two independent runs of `generate.mjs` produce byte-for-byte identical PDFs and `key.json`.

## Document Inventory

| ID | Topic | Language | Pages | Correct File | Flawed File | PDF Writing Habits (Both Versions) |
|---|---|---|---|---|---|---|
| `doc01` | Pet registration guide (Gemeinde Bergtal) | `de-CH` | 6 | `m4k8q2v9.pdf` | `t6n3w7r5.pdf` | Compressed `/ObjStm`, `/MCR` dicts, bullets in same `BT..ET`, unused `/ParentTree` key trap |
| `doc02` | Concert season brochure (Orchestre de Chambre de Valclair) | `fr-CH` | 7 | `c9p4x1h7.pdf` | `w2f6b8z3.pdf` | Multi-stream pages, split text pieces, custom `/RoleMap`, decoration-between-lines trap |
| `doc03` | Pension fund letter & statement (Pensionskasse Tannbach) | `de-CH` | 6 | `h5d9j3k2.pdf` | `q8m1z4c7.pdf` | Inherited `/Resources`, `/ParentTree` with `/Kids`, nested Form XObjects, bold-non-heading trap |
| `doc04` | Ski school price list (Scuola Sci Monte Corvo) | `it-CH` | 6 | `b3r7n6p1.pdf` | `v9t2k5s8.pdf` | Multi-stream pages, `/MCR` dicts, custom `/RoleMap`, table-without-row-headers trap |
| `doc05` | River flood warning plan (Rivière Dorine) | `fr-CH` | 7 | `f7g2m9d4.pdf` | `p1x8r4n6.pdf` | Compressed `/ObjStm`, nested Form XObjects, `/ParentTree` with `/Kids`, unused `/ParentTree` key trap |
| `doc06` | School timetable & holiday calendar (Westbrook Valley Academy) | `en-GB` | 6 | `n8w5c2y6.pdf` | `j4s9l1v3.pdf` | Split text pieces, inherited `/Resources`, bullets in same `BT..ET`, table-without-row-headers trap |
| `doc07` | Sports club constitution (Sportverein Kammhöhe) | `de-CH` | 7 | `d2k9v5m1.pdf` | `s7p3h8n4.pdf` | Compressed `/ObjStm`, `/ParentTree` with `/Kids`, `/MCR` dicts |
| `doc08` | Allotment garden rule book (Associazione Prato Verde) | `it-CH` | 6 | `g6v1b4t8.pdf` | `k3n9m2r7.pdf` | Multi-stream pages, nested Form XObjects, custom `/RoleMap`, split text pieces, decoration-between-lines trap |
| `doc09` | Vaccination info sheet & consent form (Northmere Community Health) | `en-GB` | 6 | `r5c8w2j4.pdf` | `x9m4t1q6.pdf` | Compressed `/ObjStm`, inherited `/Resources`, `/MCR` dicts, bullets in same `BT..ET`, bold-non-heading trap |
| `doc10` | Wood heating comparison with charts (Energieberatung Oberfeld) | `de-CH` | 7 | `y2h6q9f3.pdf` | `e8c1w5k9.pdf` | Multi-stream pages, nested Form XObjects, `/ParentTree` with `/Kids`, custom `/RoleMap`, split text pieces |

## Visual and Tag-Tree Review Log (What We Fixed)

Every page of all 10 documents (64 unique pages) was rendered to PNG with `pdftoppm` and visually inspected, and every correct version's tag tree was audited via `test/dump-tree.mjs` and `verapdf -f ua1`. Issues caught and fixed during review:

1. **Footnote separator spacing (`lib/layout.mjs`, `doc01` p.4, `doc02` p.4):** Initial renders showed the thin horizontal footnote rule grazing the top of the first footnote line. Added a 6 pt vertical offset inside `drawFootnote` so every footnote separator sits cleanly above the text.
2. **Table header width and footnote page alignment (`doc01` p.4):** `"Erstmelde-gebühr"` touched the left border of its right-aligned column and footnote 1 sat on page 5 while its reference was on page 4. Adjusted column widths, shortened headers to `"Erstmeldung"` / `"Ersatzmarke"`, and placed footnote 1 at the bottom of page 4.
3. **Cascading heading-skip side effect (`doc02` RoleMap):** Initially mapping `/SeasonSection` to `/P` for `02-002` caused `verapdf` to also report a `14-003` heading-skip error because `H3` followed `H1`. Changed the `02-002` flaw to map `/ProgramNote` (prose paragraphs) to `/Code`, isolating `02-002` cleanly.
4. **Place-name hygiene (`doc02` p.3):** Replaced a draft reference to `"Lugano fictif"` with the purely invented `"Montclair"`.
5. **Letterhead seal overlap and newline handling (`doc03` p.1, `lib/layout.mjs`):** The nested Form XObject seal in the top-right overlapped `"2027"` in the H1 title, and explicit `\n` breaks in the recipient address and sign-off were collapsed by `wrapText`. Updated `wrapText` to preserve `\n` line breaks and repositioned the seal clear of the heading.
6. **Chart target-line label overlap (`doc06` p.5):** The third green bar (`Summer 2026`, `96.8 %`) overlapped the `"Target: 95.0 %"` label on the right. Shifted the bars slightly left so the target label sits cleanly in whitespace.
7. **Pixel parity on `01-003` hairline rule (`doc08` p.3, `lib/layout.mjs`):** Aligned the hairline stroke width, y-offset, and length between `decoBetweenLines` (correct version) and `artifactInsideTag` (flawed version) so page 3 is pixel-identical.

## Five Weakest Mistakes and Why

1. **`doc05` — `04-001` (Red `"N4"` badge missing `/ActualText`):** Because `"N4"` is immediately followed by prose describing the evacuation threshold, a lenient human reviewer might argue that part of the meaning is inferable from the adjacent sentence. It remains valid because the red fill and `"N4"` shorthand visually convey the severity grade `"Niveau 4 — Danger fort"`, which is missing from the flawed tag.
2. **`doc08` — `01-003` (Hairline `/Artifact` nested inside `/P` `BDC`):** The misplaced artifact is a subtle decorative hairline between two lines of a paragraph. While it is a clean, unambiguous `01-003` file-level violation caught by veraPDF, its practical impact on screen-reader users is smaller than a reading-order or table-header error.
3. **`doc09` — `30-002` (Reused `/ClinicCross` Form XObject containing an MCID):** The reused Form XObject draws a small decorative cross icon rather than body text. It tests the Matterhorn `30-002` rule accurately with zero pixel difference, but the reader harm is modest compared to reusing a Form XObject that carries prose.
4. **`doc07` — `01-007` (`/MarkInfo /Suspects true`):** A single boolean entry in the Catalog dictionary. Although setting `/Suspects true` causes compliant assistive technology to distrust the entire structure tree, it is trivial for both checkers and repair tools to detect and fix.
5. **`doc02` — `02-002` (`/ProgramNote` role-mapped to `/Code`):** Because `/ProgramNote` is used across all prose paragraphs in the brochure, one RoleMap edit repairs the entire document at once. A checker that evaluates resolved element types without attributing the root cause to `/RoleMap` may report `01-006` instead (which is therefore listed in `acceptAlso`).
