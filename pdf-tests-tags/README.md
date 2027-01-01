# pdf-tests-tags

107 deterministic PDF test fixtures (40 pass/fail pairs, 16 hard controls, and 11 inapplicable boundary files) covering 20 of the 21 Matterhorn Protocol 1.1 conditions in the tags, role maps, nesting, OCR scans, and flicker/sound/timing group, plus an explicit refusal in `not-testable.md` for `03-001`.

All notices, municipalities, names, and numbers are invented. No PDF/UA conformance is claimed for any file. All 141 existing PDFs in `../twins/` remain untouched and byte-identical.

## Run offline

From the repository root (containing `twins/` and `pdf-tests-tags/`):

```sh
node pdf-tests-tags/generate.mjs out-tags
node --test pdf-tests-tags/tests/verify.test.mjs
```

The generator uses only Node.js built-ins, imports `../twins/pdf.mjs` and the bundled NoticeLab Lato subsets (`../twins/NoticeLab-*.ttf`, SIL Open Font License 1.1 in `../twins/NoticeLab-OFL.txt`), and makes no network calls. Verified on Node 20.20.2 (compatible with Node 24).

## Coverage of the 21 conditions

| Condition | Pass | Fail | Hard controls | Inapplicable | Notes |
|---|---:|---:|---:|---:|---|
| 01-003 | 2 | 2 | 1 | 1 | Direct nested Artifact BDC; Artifact inside invoked Form XObject on page 2 |
| 01-004 | 2 | 2 | 1 | 1 | Direct nested MCID inside Artifact; Form XObject with `/StructParents` + MCR `/Stm` invoked inside Artifact |
| 01-005 | 2 | 2 | 1 | 1 | Unmarked top-level text; unmarked vector path inside invoked Form XObject |
| 01-007 | 2 | 2 | 1 | 1 | Only one PDF mechanism exists (`/MarkInfo /Suspects true`); varied by direct vs indirect `/MarkInfo` |
| 02-001 | 2 | 2 | 1 | 1 | Two-hop dead end; unmapped `/H7` with indirect `/RoleMap` |
| 02-003 | 2 | 2 | 1 | 0 | Used 2-node cycle; unused 3-node cycle in indirect `/RoleMap` (also triggers `02-001`) |
| 02-004 | 2 | 2 | 1 | 1 | Inline `/P -> /Span`; unused `/Art -> /Sect` in indirect `/RoleMap` |
| 09-004 | 2 | 2 | 1 | 1 | `TD` directly inside `Table`; role-mapped `/RowItem -> /TR` outside `Table` |
| 09-005 | 2 | 2 | 1 | 0 | `P` directly inside `L`; role-mapped `/BulletItem -> /LI` outside `L` |
| 09-006 | 2 | 2 | 1 | 0 | `TOCI` outside `TOC`; role-mapped `/TocPara -> /P` directly inside `TOC` |
| 09-007 | 2 | 2 | 1 | 0 | `Ruby` missing `RB`; role-mapped `/GlossText -> /RT` outside `Ruby` |
| 09-008 | 2 | 2 | 0 | 1 | `Warichu` missing closing `WP`; role-mapped `/InlineComment -> /WT` outside `Warichu` |
| 08-001 | 2 | 2 | 1 | 0 | Programmatically drawn scan bitmaps with invisible `3 Tr` OCR digit/word corruption |
| 08-002 | 2 | 2 | 0 | 1 | Unmarked `3 Tr` OCR text (also triggers `01-005`); OCR text buried inside Artifact (also triggers `01-002`) |
| 03-001 | 0 | 0 | 0 | 0 | Documented in `not-testable.md` (non-JS actions have no clock) |
| 03-002 | 2 | 2 | 0 | 0 | Embedded 5 Hz B/W strobe GIF and 4.17 Hz red/white flash GIF in Screen/Rendition clips |
| 03-003 | 2 | 2 | 1 | 0 | `OpenAction` 100 ms `fillColor` strobe; Widget `/AA /Fo` 120 ms visibility blink |
| 05-001 | 2 | 2 | 1 | 0 | `Screen` annotation with embedded `audio/wav` clip without vs with transcript |
| 05-002 | 2 | 2 | 0 | 1 | `Sound` annotation (8 kHz unsigned PCM; 11.025 kHz signed PCM on page 2) without vs with transcript |
| 05-003 | 2 | 2 | 1 | 0 | Widget `/AA /V` and Catalog `/OpenAction` calling `app.beep(0)` alone vs with text notification |
| 29-001 | 2 | 2 | 1 | 1 | Widget `/AA /K` 300 ms inter-keystroke timeout; 2000 ms `app.setTimeOut` lockout |

## qpdf 12.3.2 and veraPDF 1.30.4 results

Full per-file results are recorded in `verapdf-report.json`.

- **qpdf 12.3.2 (`--check`)**: **107 / 107 PASS** (zero syntax or structural errors).
- **veraPDF 1.30.4 (`-f ua1`)**:
  - **56 / 56** `expected: "pass"` files (all 40 pass twins and all 16 hard controls) **PASS**.
  - **9 / 11** `expected: "inapplicable"` files **PASS**; the 2 that fail (`01-004-inapplicable-untagged-document`, `01-007-inapplicable-no-markinfo`) are intentionally untagged boundary fixtures that do not aim at PDF/UA-1.
  - **19 / 40** `expected: "fail"` files **FAIL** veraPDF.
  - **21 / 40** `expected: "fail"` files **PASS** veraPDF, falling into two distinct groups:

### Machine-check disagreements with veraPDF 1.30.4 (6 files — key preserved)
1. **`02-003-unused-three-node-cycle-fail` and `02-004-unused-standard-indirect-fail`**: veraPDF 1.30.4 passes both because it only inspects `/RoleMap` entries referenced by instantiated `StructElem` nodes. Matterhorn Protocol 1.1 Checkpoint 02 explicitly states that all Checkpoint 02 failure conditions apply to entries in `/RoleMap` *regardless of whether a given tag is used in the structure tree*. Our key follows the protocol.
2. **`09-007-ruby-missing-rb-fail`, `09-007-rt-outside-ruby-fail`, `09-008-warichu-missing-wp-fail`, `09-008-wt-outside-warichu-fail`**: Matterhorn Protocol 1.1 designates `09-007` and `09-008` as machine-checkable against ISO 32000-1 Table 338/339, but veraPDF 1.30.4's `ua1` profile does not implement Ruby/Warichu child-sequence or parent rules (those rules exist only in veraPDF's PDF/UA-2 / WTPDF 1.0 profiles). Our key follows the protocol.

### Human-judgement conditions passing veraPDF (15 files — expected)
`08-001` (2), `08-002-ocr-wrapped-as-artifact-fail` (1), `03-002` (2), `03-003` (2), `05-001` (2), `05-002` (2), `05-003` (2), and `29-001` (2) are all designated Human (`H`) by the protocol, so clean veraPDF reports confirm there are no accidental machine-checkable defects masking them.

## Five weakest tests and why they are weak

After replacing the initial near-duplicate second pairs in `03-002` (upgraded to a 4.17 Hz saturated red/white flash), `05-001`, and `05-002` (upgraded to 11.025 kHz signed PCM), the five weakest remaining tests are:

1. **`03-002-strobe-gif-screen-fail` / `03-002-page2-strobe-gif-fail`**: Although the embedded `GIF89a` streams carry provable 5 Hz and 4.17 Hz flashing palettes and frame delays, modern PDF viewers rarely play `image/gif` inside `Screen`/`Rendition` annotations natively without legacy plugins, and the 2x2 pixel frame is tiny compared to a full-screen video clip.
2. **`05-001-screen-audio-no-transcript-fail` / `05-001-page2-screen-audio-fail`**: The embedded `audio/wav` payload is a synthetic 440 Hz sine chime rather than real recorded human speech, so the pair tests structural absence of a transcript rather than semantic fidelity between spoken words and a transcript.
3. **`05-002-sound-annot-no-transcript-fail` / `05-002-page2-sound-annot-fail`**: Same limitation as `05-001` — the `/Sound` stream contains synthetic PCM tones rather than actual voice recordings, and `samePixels` is necessarily `false` because adding a visible transcript changes page pixels.
4. **`08-001-ocr-digit-corruption-fail` / `08-001-ocr-page2-dropped-date-fail`**: The drawn scan bitmaps use a crisp synthetic 5x7 uppercase pixel font rather than photographed paper with skew, shadows, or serif typography, making OCR-vs-image comparison easier for vision models than real municipal scans.
5. **`01-007-direct-markinfo-fail` / `01-007-indirect-markinfo-fail`**: Because PDF only defines one boolean `/Suspects` key in `/MarkInfo`, the two pairs vary only syntactic indirection (inline vs indirect dictionary) rather than two genuinely distinct failure mechanisms.
