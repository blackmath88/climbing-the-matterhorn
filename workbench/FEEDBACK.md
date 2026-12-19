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

## Round 3 · 18 December 2026 · PX02b, response to two outside design critiques

Two external critiques of the PX02 screenshots came in, along with a proposed icon catalogue (42 icons on a 24 px grid). Each point was checked against the code and the screenshots before anything changed.

### Adopted

- **Sheets animate only when they open.** The "see-through sheet" in the phone screenshots was not caused by glass opacity. The entry fade replayed on every re-render, so the sheet flashed after each decision. The settings dialog had the same problem.
- **A scroll cue above the decision bar.** Content fades into the bar instead of stopping mid-sentence. Padding and focus scroll margin keep the last line and the last focus outline clear of the fade.
- **No coloured left-edge cards.** The blocked card now has a hairline border and a lock icon. The structure section for the selected finding says "Betrifft diesen Befund" in words, and gets a Highlight outline in forced colours.
- **Floating note and phone bar** use the 14 px surface radius. The document toolbar remains the only capsule.
- **Analysis steps:** finished steps show a quiet number instead of six identical grey rings. Only failed and skipped steps carry a mark.
- **Result:** one column. The most common verifier is named once under "Nachweislich behoben", not on every card.
- **"Sicherheit":** the label is a small badge on its own line.
- **Step bar:** the open count stays on every screen size as a number. A deferred count appears when it is above zero; it is read by screen readers at 320 px but not shown there.
- **Visible keyboard hints** on desktop buttons (fine pointer, at least 1000 px, shortcuts on).
- **A decision "settle":** the changed mark scales in once over 200 ms. This is the one motion that confirms an action. It is off under reduced motion.
- **Recent cases:** the three latest, with "Alle anzeigen (n)". The server lists cases by their latest version and no longer cuts the list at eight.
- **Icons:** from the catalogue, `report`, `json`, `no-account` and `lock` were redrawn on our 20 px grid. Prüfbericht and Original no longer share an icon, and "Ohne Konto" no longer uses the "Autorin fragen" person.
- **Screenshot scripts** wait for finite animations to finish, so captures never show a frame mid-transition.

### Declined, and why

- **The catalogue's signal marks.** Deferred and rejected become circles as well, so 7 of 11 marks would be circles, which is harder to tell apart at 16 px than today. The rule stays: **a check mark appears only on `verified`**. That keeps "Übernommen" as the square with a filled core.
- **The catalogue's structure icon** (an "E" with a dot) is not legible. We keep ours.
- **Higher sheet opacity.** It would hide the replay bug instead of fixing it.
- **A count that "ticks over".** Motion on a number people read is decoration.
- **A bundled font.** On Linux the fallback has only regular and bold, so 500 and 600 collapse. That is a real weakness, but bundling a font adds an asset and needs the owner's decision.

### Independent review

- A Claude reviewer (diff, read-only) found 8 P2s. All are fixed.
- Codex gpt-6.3-astra (running app, adversarial) first returned FIX-FIRST with 3 P1s and 2 P2s:
  - deferred count clipped at 320 px;
  - the recent list capped at eight by the server;
  - the current structure section invisible in forced colours;
  - a delayed response animating the wrong inspector;
  - the fade dimming the last focus outline.
- All are fixed and covered by journey checks (45 checks).
- Codex judged the numbered steps and the keyboard hints to be improvements.

## Round 4 · PX03, document first (2026-12-18)

### Owner feedback

> very clean, but now a touch too grey and silent … all looks the same. I like the structure, but imagine UX: you don't want to work like in Photoshop where there is a learning curve. Open, scan, then understand at one glance what's what and what you need to do, without telling the user he is dumb. Give the centre view of the document even more space, with an overlay of what's wrong and what to fix. We already have that, but because it starts with metadata the overlay is not the first thing you see. All data in layered levels; think of people using this three times a month. Maybe a nice glassy transparent overlay.

### Diagnosis

Findings were ordered by category, with "Dokumentangaben" first. Those findings have no place on a page, so the first screen showed a finding with nothing to point at, and the page looked passive. The PX02 colour rules are correct (green only for verified), but nothing else drew the eye.

### Adopted

- **The scan lands on the document.** When the analysis finishes, the review opens directly. The analysis steps stay one click away under "Analyse". Focus goes to the summary sentence.
- **One sentence over the page**, on glass: "4 Vorschläge warten auf Ihre Entscheidung. 3 Stellen prüfen Sie selbst." It comes with a small meter of decided proposals and "Alle Stellen (n)". Once nothing is open or deferred, it offers "Kopie erstellen". The copy is factual, never "Sie haben vergessen".
- **Order by place.** Places on a page come first, by page and then top to bottom and left to right. Whole-document items (title, language, PDF/UA marker, fonts) follow, by category. The list is grouped "Seite 1, Seite 2, Ganzes Dokument".
- **Every place on the page is marked.** The selected place keeps the highlight. The others are numbered marker buttons that select their place. The outline style follows the kind: solid for images, dashed for structure, dotted for appearance. Open places are coloured; decided places become quiet grey, so the page itself shows progress.
- **A one-line glass label** sits on the selected place: number, what's wrong, the proposal ("→ H2") and status. Details stay in the inspector. A first attempt used a full glass card, which covered too much of the page and was dropped.
- **More room for the page.** The findings list is closed by default on desktop and opens with "Alle Stellen" or the sidebar button. The preference key moved to v2: theme, surfaces, shortcuts and inspector carry over, and only the list default resets.
- **Less grey:** a faint accent light behind the page, accent markers and the meter. Colour still never means "verified" except for the one green.
- **Layers:**
  - layer 1 is the sentence plus the markers;
  - layer 2 is the inspector card (what, proposal, decide);
  - layer 3 is "Warum?", Prüfgrundlage and certainty, behind disclosures.

### Not changed

The four steps, the decision rules, the approval binding, the engine, the verification and the data model.

### Independent review

- **Claude reviewer** (diff, read-only): 4 P1s and 5 P2s, all fixed.
  - Focus targets that no longer existed with the list closed: J/K and markers with the inspector hidden.
  - Questions to the source were counted as decidable proposals.
  - "Alle Vorschläge sind entschieden" appeared when there were none.
  - Build offered while items were deferred.
  - The sentence was read twice after the scan.
  - Dead code.
  - Preferences reset by the key change.
- **Codex gpt-6.3-astra** (running app, adversarial), round 1, FIX-FIRST:
  - P1: the first place on page 2 left page 1 showing;
  - P1: marker Enter with the inspector hidden lost focus;
  - P2: the proposal squeezed the label title to zero at 320 px;
  - P2: preference reset.
  - All fixed.
- **Codex round 2**, FIX-FIRST: J/K onto the first or last place focused a disabled button, and J in the phone list sheet lost focus. Fixed:
  - focus goes to the explanation heading at the edges, or to the list row inside the list sheet;
  - checked by a new journey check and a direct 320 px check.
  - Codex did not re-run after this last fix.
- **Journey:** 58 checks, axe clean.

## Round 5 · PX04, editorial photographic workspace (2026-12-19)

**Mission (owner):** a visually distinctive app that ordinary Swiss administration staff can use without training. Three visual studies, an independent judge (Astra, GPT-6.3) picks the winner, then implement only the winner. Photography is prominent when opening, subtle in review and deliberate at completion. Dark purple accent, Swiss German, system sans.

**Adopted:** study C (editorial, floating modules), plus the points from the baseline review:
- next steps without proposals;
- manual judgement as a local note;
- the all-deferred way back;
- plain-language headings;
- the empty alt-text hint;
- markers waiting for their page;
- the page rail;
- the label stepping aside;
- unresolved items first in the result.

**Declined:**
- **Shipping several themes:** only C ships.
- **Glass over photography for text surfaces:** the document, inspector and lists stay opaque.
- **Photography during review beyond a veiled trace:** it would compete with the document.

**Details:** `evidence/screens/product-experience-04/REPORT.md` and `CHECKPOINTS.md`.
