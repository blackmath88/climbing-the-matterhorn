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
