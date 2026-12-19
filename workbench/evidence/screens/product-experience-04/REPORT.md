# pdf-check · Product Experience 04: editorial photographic workspace

- **Branch:** `feat/pdf-check-px04`, based on the PX03 baseline `75ad8db`.
- **Fixtures:** only the synthetic fixtures (`workbench/fixtures`).
- **Screenshots:** `node workbench/tests/screens.mjs`, at 1440 × 1000, 1280 × 800, 768 × 1024, 390 × 844 and 320 × 700, in light and dark. No horizontal overflow at any size.

## Opening, before and after

| PX03 (`baseline/`) | PX04 (`after/`) |
|---|---|
| ![](baseline/light/1440x1000-open-light.png) | ![](after/light/1440x1000-open-light.png) |

## Review

| PX03 | PX04 |
|---|---|
| ![](baseline/light/1440x1000-review-light.png) | ![](after/light/1440x1000-review-light.png) |
| ![](baseline/dark/1440x1000-review-dark.png) | ![](after/dark/1440x1000-review-dark.png) |

## Completion

![](../d-result-desktop.png)

## Phone and tablet

| 390 opening | 390 review | 320 review | 768 review |
|---|---|---|---|
| ![](after/light/390x844-open-light.png) | ![](after/light/390x844-review-light.png) | ![](after/light/320x700-review-light.png) | ![](after/light/768x1024-review-light.png) |

## Three visual studies and the selection

The studies were lightweight style layers on the real app with real content, each captured as opening, review and completion at 1440 (light and dark) and 390. The captures are in `studies/`; the study code was removed after the selection.

| Study | Idea | Astra (composition / clarity / brief / legibility / mobile) |
|---|---|---|
| A · photographic alpine workspace | full-bleed photo behind glass, blurred in review | 5 / 7 / 5 / 6 / 6 |
| B · restrained translucent desktop app | warm paper, framed photo band, flat desktop panels | 7 / 9 / 7 / 10 / 9 |
| **C · editorial, floating modules** | large tight headline, framed photo plate, floating review modules | **9 / 9 / 9 / 9 / 7** |

**Astra's reasoning, abridged:**
- `c-1440-light-1-open` pairs a decisive headline with striking photography and an obvious action.
- `c-1440-dark-3-result` gives completion its own identity.
- The floating review panels keep the document in focus.
- B has the best mobile proportions. A showed grey glass on black, and its 390 result overlapped the header.

**Applied from the verdict:**
- B's shallow mobile crop;
- a smaller result headline;
- unresolved barriers above confirmed fixes;
- no decorative serial caption;
- softer shadows;
- opaque document and inspector.

The references are blackmath88/foldkit-ui-agent Glass 06/07 (`f5afa3c`). Lichtbild and Glaswerk were built and rendered locally. What we took from them: tightly tracked large type, warm paper, framed photographs with crisp edges, mono numerals and fine rules. No code was copied. The photographs are the Glass 06 local copies, under the Unsplash License; see `workbench/ui/photos/PHOTOS.md`.

## What changed

- **Opening:** a big headline, one sentence of copy, select/drop/example in one module, local processing and no account in three lines, and the summit plate. On phones the plate is a shallow band.
- **Analysis:** unchanged. The real stages appear as they complete, and blocked files say why and what to do next.
- **Review:**
  - Page rail with thumbnails and the number of open places per page. It selects the page's first place, so page, selection and inspector move together.
  - Markers appear only once their page is drawn.
  - The selected label steps aside under the pointer, and moves into the page margin when the container has room (≥1240 px).
  - The photo stays behind as a veiled, blurred trace.
- **Inspector:** what needs attention (title and status), what would change (comparison plus one line on the effect), and the decision. Certainty, rationale and the rule basis sit in disclosures.
  - Headings are explained in plain words: "Nach einer Überschrift der Ebene 1 folgt … direkt auf Ebene 3. Ebene 2 fehlt dazwischen."
  - An empty alt-text proposal says what to do instead of "unverändert".
- **Manual places** (contrast, fonts, the PDF/UA marker) can be judged with "In Ordnung" or "Bleibt offen". The judgement is a local note, like "Zurückstellen": it is never a verification, never green, and can be undone.
- **Next steps:**
  - With only deferred places left, the summary offers "Zurückgestellte ansehen".
  - With nothing writable, it offers "Rückfragen an die Quelle", and N no longer tells the user to accept a proposal that doesn't exist.
- **Completion:** regressions, open barriers and manual work come first, then confirmed fixes, unchecked items and open decisions. Groups that were checked and are empty move to the end; a failed comparison never counts as empty. The lake plate sits beside the result.
- **Tokens:**
  - dark purple accent (`#5326a8`, and `#b99cff` in dark mode);
  - the manual signal moves to teal so it never reads as the accent;
  - warm paper `#f5f4f0`, and `#100e14` in dark mode.
- **Fallbacks:** solid surfaces, reduced transparency and forced colours all hide the photography.

## Trust boundaries (unchanged)

- The original stays unchanged.
- Approval stays bound to the exact operation, and editing revokes it.
- Only approved operations are written.
- veraPDF verification after the copy stays independent.
- Contrast stays advisory.
- CSP is unchanged (`img-src 'self'`); the photos are local build assets.
- The only server change is the `.webp` MIME type.

## Tests

- `npm run typecheck` passes.
- Journey: 88/88 on the final commit, axe clean. Checks added during PX04: manual note (no green, focus, undo), page rail moves document and selection, all-deferred way back, no impossible instruction without proposals (fixtures 03 and 07), touch widths 320/401/412/430/600 (layout width, navigation, toolbar), list and explanation taking turns at 820/1024 px, and the toolbar inside the page area at 1100/1200/1440 px with both panels, and a resize across breakpoints (390 → 1440 → 820 → 1440).
- Unit tests 79/79 (workbench), typecheck clean. Screens light and dark at five widths, no horizontal overflow.

## Independent review (Astra, GPT-6.3)

- **Baseline (PX03):** 76/100, no P0. Three P1s: an impossible instruction without proposals, no way to record a manual judgement, and XMP preservation blind spots. Astra independently confirmed the PX03 focus fixes and confirmed that the XMP retest-3 items are implemented.
- **Visual selection:** C. Details above.
- **Implementation reviews:** 84 → 87 → 87 → 86 → 88 → accepted at 92, each REJECT for responsive P1s (phone toolbar widths, narrow tablet panels), all fixed and re-tested; details and verified fixes in `CHECKPOINTS.md`. Trust boundaries held in every round: original hashes matched, stale or mismatched approvals and empty builds return 409, no external requests, no false green.
- **Final acceptance (re-review 5 on `1dd7e1d`): ACCEPT, 92/100, no P0/P1** (Visual 18, Clarity 19, Workflow 19, A11y 13, Correctness 15, Responsive 8). Astra re-ran journey 88/88, unit 79/79 and typecheck itself.

## Remaining limitations

- **XMP residual risk (engine, not changed here):** the custom parser loses the link between language and value, ignores metadata attached under a title during comparison, and misses an unbound Unicode prefix. Preservation is incomplete; see Astra's baseline report.
- **Manual notes are local** (localStorage, like "Zurückstellen"). They are not in the case history and not in the report.
- **At 320 px the fitted page is 256 px wide** (Astra P2). Readable with pinch-zoom; navigation stays usable.
- **Below 1100 px only one side panel at a time.** List and explanation take turns; with a narrow page area the zoom buttons give way to the +/− keys.
- **The margin lane appears only from 1240 px of document width.** Below that, the label sits above the place and steps aside under the pointer.
- **Browsers:** Chromium only (Playwright). No screen-reader run with real assistive technology.
- **The fallback font on Linux** still collapses weights 500 and 600. Bundling a font needs the owner's decision.

## Effect UI portability notes

- **Pure review rules:** `ui/review-model.ts` holds ordering by place, places, the summary sentence, status, filters and next-open. It has no DOM and ports as is.
- **State changes:** they are explicit, in `decide`, `select`, `step`, `goNextOpen`, `note` and `unnote`, and the event switch maps each `data-act` to one of them. In Effect UI each becomes a message with an update; `render()` becomes the view.
- **Separable components:** summary bar, page rail, marker, label, inspector, decision bar and result block are pure functions of state that return markup.
- **Tokens:** plain CSS custom properties (colour, radius roles, materials, motion) that move unchanged.
- **Kept local on purpose:** the photography and the backdrop are presentation only and hold no state. The local notes and deferred marks are browser-local preferences, not case state. If they should become shared, they belong in the domain model as events.
