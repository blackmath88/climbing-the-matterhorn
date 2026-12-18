# pdf-check · Product Experience 03: document first

Synthetic example only ("Jahresbericht 2026", generated fixture). The screenshots come from `node workbench/tests/screens.mjs`, in light and dark at 1440 × 1000, 1280 × 800, 768 × 1024, 390 × 844 and 320 × 700. No horizontal overflow at any size.

## What changed for the first look

| | PX02b | PX03 |
|---|---|---|
| After the scan | Analysis steps, then "Befunde prüfen" | Straight to the document |
| First finding | "Dokumentangaben" (no place on the page) | The first place on page 1, highlighted |
| What to do | List with filters and counts | One sentence over the page |
| Places on the page | Only the selected one | All of them, numbered and clickable |
| Overlay | Highlight ring | Highlight plus a one-line glass label with the proposal |
| List | Always open on desktop | Closed by default, "Alle Stellen (n)" |
| List grouping | By category | By place: Seite 1, Seite 2, Ganzes Dokument |
| Build | Only in the list footer | Also in the summary once everything is decided |

## Desktop, 1440

| PX02b | PX03 |
|---|---|
| ![](../product-experience-02/after-02b/light/1440x1000-review-light.png) | ![](light/1440x1000-review-light.png) |

With the list opened ("Alle Stellen"), grouped by place:

![](light/1440x1000-heading-light.png)

## Dark, 1280

![](dark/1280x800-review-dark.png)

## Phone, 390 and 320

| 390 review | 390 list | 320 review |
|---|---|---|
| ![](light/390x844-review-light.png) | ![](light/390x844-list-light.png) | ![](light/320x700-review-light.png) |

## Accessibility

- **Screen readers:** focus moves to the summary sentence after the scan. The announcement stays short ("Analyse beendet.") so the sentence isn't read twice.
- **Markers** are real buttons ("Stelle 2: Geringer Kontrast 3.0 : 1, Hinweis · manuell prüfen").
- **The glass label** is a visual aid only (`aria-hidden`); the same information is in the marker, the inspector and the mobile bar.
- **Focus always lands on a control that exists:**
  - J and K without the list go to the inspector's step buttons;
  - a marker re-opens a hidden inspector;
  - on the phone the inspector sheet returns focus to the current-place bar.
- **Forced colours:** markers, label and summary use system colours. **Reduced transparency and solid surfaces:** the label and the summary become opaque. **Reduced motion:** no entrance animation.

## Tests

- `npm run typecheck`: passes.
- Root tests: 8/8. Workbench tests: 79/79, including the by-place order and the summary sentence.
- Journey: 58/58, axe clean. It adds 13 checks:
  - first look is the document with the list closed;
  - the sentence;
  - focus on the summary;
  - the first place is highlighted;
  - markers are present;
  - axe on the first look;
  - a marker selects its place;
  - marker with the inspector hidden;
  - J without the list;
  - K onto the first place keeps focus;
  - "Alle Stellen" focuses the search;
  - grouping by place;
  - the summary offers the build once everything is decided.

## Independent review

- **Claude reviewer:** 4 P1s and 5 P2s, all fixed.
- **Codex gpt-6.3-astra:**
  - Round 1, FIX-FIRST: 2 P1s and 2 P2s, all fixed.
  - Round 2, FIX-FIRST: 2 focus edge cases, fixed and covered by a journey check plus a direct 320 px check.
  - Codex did not re-run after that last fix.
- Details are in `workbench/FEEDBACK.md`, round 4.
