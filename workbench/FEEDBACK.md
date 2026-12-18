# pdf-check · owner feedback

Running log of product-owner feedback on the workbench UI. Agents: read this before changing `workbench/ui/`.
Each round shows the owner's words first, then our reading of them, which is still to be confirmed.

## Round 1 · 18 December 2026 · on PR #11 (product experience 01)

Owner (verbatim, translated where needed):

> I have to say, this is actually looking very good.
> We need to make sure we don't signal a green check for "checked", when it only means checked: it evokes "check positive".
> So the signal language must be really intentional.
> Then maybe a reflection on the flow and the visual navigation, but it's all very good.
> It looks slop-like in the visual rounding.

More notes were announced.

Our reading, still to be confirmed:

1. **Signal language.** A green check means one thing only: a verified good outcome. States that only mean "decided", "accepted" or "checked" need a neutral mark, not green and not a check. That covers "Übernommen", "Bestanden" in the preservation table, the analysis stage list and the result seal. The vocabulary should be defined once in `ui/primitives.ts` (StatusIndicator tones) and the mapping documented here.
2. **Flow and visual navigation.** Review how a person moves from Öffnen through Analyse, Prüfen and Ergebnis to Rückfragen, and how the step control, the document state and "where am I" signals work together.
3. **Rounding.** There are too many pills and large uniform radii (buttons, segmented controls, toolbar, mobile bar, tally). Use fewer, smaller radii and vary them on purpose.

## Round 2 · 18 December 2026 · product experience 02 (response to round 1)

Owner feedback addressed: round 1 above (signal language, flow and navigation, rounding).

### Design decisions

- **One vocabulary, defined once.** `ui/signals.ts` maps every domain state to one of eleven signals. `ui/primitives.ts` draws each signal as its own mark on a 16 px grid. `styles.css` colours a mark only through `--sig`. No component picks a colour or icon by itself.
- **Green is earned.** The green check (`verified`, `--ok`) is reserved for outcomes that an independent re-check confirmed. `var(--ok)` occurs exactly once in the stylesheet, and a test enforces that.
- **"Checked" is not "good".** A finished analysis step, a re-checked copy and an answered question get a neutral `checked` mark (a plain outlined ring in secondary text colour, no check).
- **Decision is not verification.** "Übernommen" is a square with a filled core, in text colour: a decision is recorded and nothing more. The result headline is now "Kopie erstellt und nachgeprüft" instead of "Verifizierte Kopie erstellt". Its seal is the document mark, not a check.
- **Proposals are accent-blue, not green.** This applies to comparison "Vorschlag", proposed heading levels and structure-tree proposals.
- **Rounding by role.** Five radii by role: mark 3 px, inner 5 px, control 7 px, surface 14 px, float 20 px. Circles are 50 %. The only capsule is the floating document toolbar. Where supported, `corner-shape: squircle` applies on panels and sheets. A test rejects any other radius value.
- **Flow.** The step control shows where you are ("Prüfen · 4 offen" on wide screens). Completed steps stay neutral. Nothing implies that every suggestion must be accepted. The counts that used to sit on the filter tabs are gone, so no number appears twice.
- **Decision first.** The inspector reads: issue and status → comparison → "Beim Übernehmen" (what changes, and that only the copy changes) → Sicherheit. After that, "Warum ist das wichtig?", "Mehr zum Vorschlag" and "Prüfgrundlage" are closed disclosures. The decision bar weights one primary action. Reject, defer and "Autorin oder Autor fragen" sit in a quiet row that is present in every state.
- **Materials and type.** The background is near-neutral with one tonal shift. Glass is restrained, with a top-left hairline and opaque fallbacks for reduced transparency, missing `backdrop-filter` and the "solid" preference. Weights are 400/500/600 only. Numbers are tabular with a slashed zero. Spacing follows the scale `--s1`…`--s8`.
- **Motion.** Hover takes 120 ms, selection 180 ms, sheets 260 ms. A `linear()` spring is used where supported. The segmented and step thumbs travel between positions. All motion is off under `prefers-reduced-motion`.
- **Brand mark.** A document sheet with a folded corner and text rules. It shares no shape with the status marks.

### Final signal vocabulary

| Signal | Mark | Colour | Used for |
|---|---|---|---|
| `verified` | filled circle, check | green `--ok` (only use) | Finding resolved in the re-checked copy; preservation check passed |
| `checked` | plain ring | secondary text | Analysis step done; copy re-checked (document state, result seal); author question answered; a result group that was checked and is empty |
| `accepted` | square with filled core | text | Suggestion accepted by a person (decision only) |
| `open` | ring with centre dot | accent | Decision still open |
| `deferred` | pause bars | secondary text | Open, set aside for later (stays open, counts as open) |
| `rejected` | dash | secondary text | Suggestion rejected; analysis step skipped |
| `manual` | diamond | purple | Advisory or source-only fix (contrast, fonts, PDF/UA identifier) |
| `warning` | triangle | amber | Barrier persists in the copy; document is a draft |
| `failed` | filled triangle | red | New problem in the copy; failed step or preservation check; blocked document |
| `unverified` | dashed circle | secondary text | Could not be checked or compared |
| `info` | ring with "i" | secondary text | Original unchanged; neutral notes |

### Implemented changes

- `ui/signals.ts` (new): typed mapping functions `reviewSignal`, `findingSignal`, `stageSignal`, `preservationSignal`, `documentSignal`, `answerSignal`.
- `ui/primitives.ts`: `Mark`, `BrandMark`, `StatusIndicator` and `FindingRow` now carry a signal. Unused icons removed. `SegmentedControl` exposes its position for thumb travel.
- `ui/main.ts`: findings list with a quiet summary line instead of four tiles; inspector reordered; result blocks by signal ("Nachweislich behoben", "Weiterhin offen", "Verschlechterungen", "Nicht geprüft", "Offene Entscheidungen", "Manuell in der Quelle beheben"); no duplicate barrier between "Weiterhin offen" and the source-only fixes.
- `ui/styles.css`: rewritten on the token system above.
- `ui/review-model.ts`: shorter "Beim Übernehmen" sentences.
- Tests: `tests/signals.test.ts` checks that accepted ≠ verified, a completed stage ≠ positive, an answered question ≠ verified, remaining barriers stay visible, only evidence-backed outcomes are green, and proposals are never green. `tests/style-tokens.test.ts` covers the radius roles, the single capsule and font weights. The journey adds defer by keyboard (focus stays on the control and the defer is reversible), a desktop → phone → desktop resize that keeps the selection and all decisions, and a result page without a success seal.
- Evidence: `evidence/screens/product-experience-02/before/` and `after/{light,dark,journey}/`.

### Open questions for the owner

1. Should "Übernommen" stay a square with a filled core in text colour, or do you prefer a quieter outline?
2. A deferred finding still counts as open, so it blocks nothing but stays in the "offen" count. Is that right, or should deferred findings get their own counter in the step control?
3. The step count ("Prüfen · 4 offen") is hidden below 1200 px for space. Should it be shown on tablets?
4. The contrast hint is purple ("manuell"), like other source-only fixes. Should advisories get their own colour?

### Independent review (Codex gpt-6.3-astra, read-only, three rounds)

The reviewer inspected the running app with Playwright at desktop and phone sizes, in light, dark and forced colours, and compared the source diff and the before/after screenshots.

**Round 1: FIX-FIRST.** It judged the redesign better than the baseline: intentional, document-centred, coherent radii, no unnecessary capsules, and no lost functionality (only the per-filter counts were removed, on purpose). Findings:
- P0: editing the heading to H4 and accepting only that produced "Nachweislich behoben 0" with a green check and a "Verbesserte Kopie" download.
- P1: a stale build still marked rows "in der Kopie behoben".
- P1: deferred findings gave contradictory counts, and N promised a copy that could not be built.
- P1: on the phone, focus disappeared under the sticky decision bar.
- P1: dark reject button contrast was 2.52:1.
- P1: the file input had no visible focus, and in forced colours focus looked the same as selection.
- P2: mobile step buttons did not fill their cells.

**Fixes:**
- An empty result group gets the neutral `checked` mark and is never green or red.
- The download says "Nachgeprüfte Kopie" when nothing was resolved.
- A stale build hides row verdicts and shows a note. Its result page is labelled "Frühere Prüfung" / "Frühere Kopie, nachgeprüft", carries a warning, and has no green marks.
- Deferred findings are excluded from "offen", from the header count and from the "Offen" filter, and are named in the screen-reader text.
- N tells the truth and reveals the build button before focusing it.
- The sheet's scroll padding equals the decision-bar height.
- The danger button uses `--on-accent`.
- The upload labels mirror their input's focus.
- In forced colours, focus is a dashed CanvasText outline and selection stays solid Highlight.
- Step buttons are full width.
- Step navigation scrolls to the top, and shortcuts are off while settings are open.
- Each fix has a journey check (40 checks in total).

**Round 2: FIX-FIRST.** P0 fixed. Partial: stale result page, deferred counts in the screen-reader text, N focus with a hidden list, and focus on the version upload. All fixed afterwards.

**Round 3: SHIP.** No P0 or P1 left. A stale result has no green marks, and all preservation rows are neutral. A fresh result shows green only for the four evidenced fixes and the eight passed checks. The result heading clears the sticky navigation at 1440 and 390 px. Deferred items are labelled. N is ignored inside settings.

Not asserted by the automated suite (checked manually by the reviewer): colour contrast in dark mode, forced-colours rendering, focus on the upload labels, and step-button widths.
