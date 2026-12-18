# pdf-check · Product Experience 02 · report

PR #11 (draft, branch `feat/pdf-check-product-experience`). Commit `fa23141`.
Baseline is PX01 (`36f72c6`). All documents in these screenshots are synthetic.

## In one paragraph

PX02 answers round 1 of the owner feedback: the green check signalled "checked" as if it meant "good", the signal language was not intentional, the flow and navigation needed thought, and the rounding looked like slop. Now one typed vocabulary of signals drives every status. Green appears only for outcomes confirmed by an independent re-check. Corners follow five fixed radii by role. The inspector puts the decision first. The step bar shows where you are. An independent Codex review (three rounds) found one P0 and six P1s. All are fixed, and the final verdict is **SHIP**.

## Signal vocabulary

| Signal | Mark | Colour | Meaning |
|---|---|---|---|
| verified | filled circle, check | green (only use) | Finding resolved in the re-checked copy; preservation check passed |
| checked | plain ring | grey | Step done, copy re-checked, question answered, group checked and empty |
| accepted | square, filled core | text | A person accepted the suggestion. It is a decision, not proof |
| open | ring with dot | blue | Decision still open |
| deferred | pause bars | grey | Open, set aside |
| rejected | dash | grey | Rejected or skipped |
| manual | diamond | purple | Fix only in the source (contrast, fonts, PDF/UA identifier) |
| warning | triangle | amber | Barrier persists; draft |
| failed | filled triangle | red | New problem, failed check, blocked |
| unverified | dashed ring | grey | Could not be checked |
| info | ring with "i" | grey | Neutral note |

## Before / after

### Review workspace, desktop 1440

| Before | After |
|---|---|
| ![](before/1440x1000-review-light.png) | ![](after/light/1440x1000-review-light.png) |

The four count tiles became one quiet line. Accepted items no longer show green. The step bar reads "Prüfen · 4 offen". Pills are gone except for the document toolbar.

### Heading review, dark

| Before | After |
|---|---|
| ![](before/1440x1000-heading-dark.png) | ![](after/dark/1440x1000-heading-dark.png) |

### Alt text and contrast advisory

| Before | After |
|---|---|
| ![](before/journey-c-finding-abbildung-ohne-alternativtext.png) | ![](after/journey/c-finding-abbildung-ohne-alternativtext.png) |
| ![](before/journey-c-finding-geringer-kontrast-3-0-1.png) | ![](after/journey/c-finding-geringer-kontrast-3-0-1.png) |

The contrast finding is a "manual" advisory, shown in purple. pdf-check never recolours anything.

### Analysis

| Before | After |
|---|---|
| ![](before/journey-b-analyse-desktop.png) | ![](after/journey/b-analyse-desktop.png) |

Finished steps are a neutral ring, not a green check.

### Result: verified copy with remaining barriers

| Before | After |
|---|---|
| ![](before/journey-d-result-desktop.png) | ![](after/journey/d-result-desktop.png) |

The heading reads "Kopie erstellt und nachgeprüft" instead of "Verifizierte Kopie erstellt". The seal is the document mark, not a check. Green appears only on "Nachweislich behoben" (provably fixed).

### Blocked document, structure view, author feedback

| Before | After |
|---|---|
| ![](before/journey-b-blocked-desktop.png) | ![](after/journey/b-blocked-desktop.png) |
| ![](before/journey-c-structure-desktop.png) | ![](after/journey/c-structure-desktop.png) |
| ![](before/journey-e-iterate-desktop.png) | ![](after/journey/e-iterate-desktop.png) |

### Mobile inspector, 390

| Before | After |
|---|---|
| ![](before/journey-c-review-mobile-decide.png) | ![](after/journey/c-review-mobile-decide.png) |
| ![](before/journey-c-review-mobile-accepted.png) | ![](after/journey/c-review-mobile-accepted.png) |

### New states (no before)

| Deferred | Result with no improvement |
|---|---|
| ![](after/journey/c-review-deferred-desktop.png) | ![](after/journey/d-result-no-improvement.png) |

The no-improvement result was the P0. It now shows a neutral empty group and the download is labelled "Nachgeprüfte Kopie", not "Verbesserte Kopie".

### Small screens, 320, light and dark

| Light | Dark |
|---|---|
| ![](after/light/320x700-review-light.png) | ![](after/dark/320x700-review-dark.png) |

## Independent review (Codex gpt-6.3-astra, read-only)

| Round | Verdict | Main points |
|---|---|---|
| 1 | FIX-FIRST | Better than the baseline, intentional, document-centred, no functionality lost. **P0:** green check and "Verbesserte Kopie" with zero fixes. **P1s:** stale results still claimed fixes; contradictory deferred counts; mobile focus hidden under the decision bar; dark reject button at 2.52:1; upload focus invisible; focus looked like selection in forced colours |
| 2 | FIX-FIRST | P0 fixed. Partial: stale result page, deferred screen-reader text and filter, N focus with a hidden list, version-upload focus |
| 3 | **SHIP** | No P0 or P1. A stale result has no green at all. A fresh result shows green only for the 4 evidenced fixes and 8 passed checks |

## Tests

- Typecheck passes. Root tests 8/8, workbench tests 77/77.
- End-to-end journey 40/40, with axe (automated accessibility check) clean on every screen.
- New unit tests:
  - accepted ≠ verified;
  - a completed step is not a positive result;
  - an answered question is not verified;
  - remaining barriers stay visible;
  - only evidence-backed outcomes are green;
  - proposals are never green;
  - radius roles, a single capsule, and only weights 400/500/600.
- New journey checks:
  - focus stays put after an inspector update;
  - review state survives desktop → phone → desktop;
  - stale and empty results show no green;
  - deferred counts and N navigation agree;
  - mobile focus stays clear of the decision bar.

## Preserved on purpose

The PDF engine, verification rules, the binding of approvals to a specific change, security boundaries and the data model are unchanged. Every action, shortcut, the search, filters, structure view, downloads, author questions and version comparison remain. The only removal is the per-filter counts, so no number appears twice.

## Remaining weaknesses and open questions

- Not automated yet, checked manually by the reviewer: contrast in dark mode, forced colours, upload focus and step widths.
- The summary line wraps on desktop once there are four or more kinds of status.
- Questions for the owner:
  - Should deferred findings get their own counter in the step bar?
  - Should "Übernommen" use a quieter outline?
  - Should the step count also show below 1200 px?
  - Should advisories get their own colour?

Full log: `workbench/FEEDBACK.md` (round 2). Every screenshot: `before/`, `after/light`, `after/dark`, `after/journey`.

---

## PX02b · polish round after two outside design critiques

Two external critiques and an icon catalogue came in after PX02. Every point was checked against the code before any change. The full reasoning, including what was declined and why, is in `workbench/FEEDBACK.md` (round 3). New screenshots: `after-02b/{light,dark,journey}`.

| PX02 | PX02b |
|---|---|
| ![](after/journey/c-review-mobile-accepted.png) | ![](after-02b/journey/c-review-mobile-accepted.png) |
| ![](after/journey/b-analyse-desktop.png) | ![](after-02b/journey/b-analyse-desktop.png) |
| ![](after/journey/b-blocked-desktop.png) | ![](after-02b/journey/b-blocked-desktop.png) |
| ![](after/journey/d-result-desktop.png) | ![](after-02b/journey/d-result-desktop.png) |
| ![](after/journey/c-structure-desktop.png) | ![](after-02b/journey/c-structure-desktop.png) |

- **Mobile sheet:** the see-through text was the entry fade replaying on every re-render. Glass opacity was not the cause. The sheet now animates only when it opens.
- **Analysis:** finished steps show quiet numbers instead of six grey rings.
- **Blocked card and structure section:** a hairline border with a lock icon or words ("Betrifft diesen Befund"); no coloured left edge.
- **Result page:** one column, with the verifier named once.
- **Inspector:**
  - a fade above the decision bar;
  - the certainty shown as a badge;
  - keyboard hints on desktop.
- **Step bar:** the open count shows at every size; a deferred count appears when above zero.
- **Icons:** four adopted from the catalogue (report, json, no-account, lock), redrawn on the 20 px grid.
- **Declined:** the catalogue's signal marks, which would make 7 of 11 marks circles.

**Review:**
- A Claude reviewer found 8 P2s, all fixed.
- Codex (adversarial, on the running app) returned FIX-FIRST twice: first 3 P1s and 2 P2s, then one P1 left, the server capping the case list.
- All are fixed. The full list now matches the number of stored cases: 124 = 124.
- Journey 45/45, workbench tests 77/77, root tests 8/8, typecheck passes.
