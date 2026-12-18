# Passhöhe · Gates 1 + 2 retest · REJECT
Reviewed e18e2bb → efe7964 and the D11–D14 decisions in an isolated archive. All seven adversarial PDFs matched the original repros byte for byte. No repository edits. Both servers stopped.
Typecheck passed after restoring three omitted JSON inputs to the scratch archive. Vitest passed 49/49, production build passed, Chromium journey passed 17/17. All 13 regenerated fixtures matched. qpdf and pdftotext checks passed for the example.

## Original P0
1. FIXED — [dup.pdf](Reviewer-Arbeitsordner, nicht versioniert) produced distinct IDs for objects 9 and 11. One acceptance changed only 9.
2. FIXED — Two clients displayed the original alt text. After B saved “Andere Beschreibung”, A’s Accept returned 409 and the edit stayed Proposed. Stale SHA and approval sets produced no copy. See N3.
3. PARTIAL — [rights2.pdf](Reviewer-Arbeitsordner, nicht versioniert) retained “Copyright Example” and [weak.pdf](Reviewer-Arbeitsordner, nicht versioniert) kept literal $& and $1. A locally scoped namespace produces invalid XMP. See N2.
4. PARTIAL — The original aborted double yielded Draft and NotComparable. A second exit-2 double reporting two failed jobs, zero successful jobs and zero checks still yielded VerifiedCopy. [FIX] [engine/verapdf.ts:35](workbench/engine/verapdf.ts:35) — reconcile batch validation counts and process status with the requested jobs.
5. FIXED — With a no-op writer, the cross-check rejected both missing DisplayDocTitle and the unchanged H3 despite an H2 elsewhere. [engine/build.ts:126–127](workbench/engine/build.ts:126) also checks the mapped figure and heading via qpdf.
6. PARTIAL — [tiled.pdf](Reviewer-Arbeitsordner, nicht versioniert) was blocked as scan with no suggestions. A larger single-image scan now bypasses the gate. See N1.
7. FIXED — [sig.pdf](Reviewer-Arbeitsordner, nicht versioniert) was blocked as signed with zero proposals. The field walk handles Kids, inheritance and cycles.
8. FIXED — Comparing [dup.pdf](Reviewer-Arbeitsordner, nicht versioniert) with [two.pdf](Reviewer-Arbeitsordner, nicht versioniert) now fails content-streams as well as text and render.
9. FIXED — Local 307 and 308 tests each stopped at /model with zero requests to /sink. The editor named the external host and the types of text sent. No remote call was made.
10. FIXED — Foreign Host GETs for case list and original returned 403. Both local controls returned 200.

## Original P1
11. FIXED — [single.pdf](Reviewer-Arbeitsordner, nicht versioniert) yielded four headings, two 7.4.2-1 violations and no uncovered failed rules.
12. PARTIAL — [two.pdf](Reviewer-Arbeitsordner, nicht versioniert) correctly returned two Unverified findings at 2 → 1. On [shift.pdf](Reviewer-Arbeitsordner, nicht versioniert), H1,H3,H4,H3 became H1,H2,H4,H3. veraPDF moved the violation from K[1] to K[2]. VerifiedCopy called the old jump Persisting and omitted the new one. [FIX] [engine/build.ts:141](workbench/engine/build.ts:141) — compare outline positions and veraPDF check contexts even when totals stay equal.
13. PARTIAL — Heavy jobs are serialized and Poppler is capped at 900 px. [FIX] [engine/content.ts:45–49](workbench/engine/content.ts:45) — the deadline runs only between pages. Loading and a single page can overrun, and no aggregate memory limit exists. Enforce both in a terminable worker.
14. FIXED — Aborted validation showed “Nicht vergleichbar” under regressions and blocked the copy download with 409.
15. FIXED — No Bearbeiten control for SetDisplayDocTitle before or after approval.
16. FIXED — Save focused Accept, Accept focused Reopen and mobile selection focused the decision heading. At 320 px the expanded evidence stayed within 320 px. Keyboard file focus was visible.
17. FIXED — Reopened Analyse displayed all six saved stages and the review action after a build.

## Original P2
18. FIXED — Fixture 08 emitted six stages once each. Only validation and recommendations were skipped.
19. FIXED — The success journey requires a verified result, four improvements and a working PDF download. I exercised the failure path separately.

## New P0 and P1 findings
- N1 P0 [FIX] [engine/content.ts:45](workbench/engine/content.ts:45) and [engine/analyse.ts:80](workbench/engine/analyse.ts:80) — [large-scan.pdf](Reviewer-Arbeitsordner, nicht versioniert) contains one 6400 × 6400 1-bit image. e18e2bb blocked it. The 40 MP cap silently drops the image, reports “0 Zeichen Text · 0 Bilder” and permits a language-only VerifiedCopy. Reject images above budget before decoding or fail closed on omitted images.
- N2 P0 [FIX] [engine/xmp.ts:27–28](workbench/engine/xmp.ts:27) — Move xmlns:dc from Description to dc:rights and set a title. The sibling dc:title has an unbound prefix. [scoped.pdf](Reviewer-Arbeitsordner, nicht versioniert) parsed after the old edit and failed after the new one. [localdc-copy.pdf](Reviewer-Arbeitsordner, nicht versioniert) passed preservation and received VerifiedCopy. Bind namespaces at insertion and reparse the packet before release.
- N3 P1 [FIX] [ui/main.ts:344](workbench/ui/main.ts:344), [ui/main.ts:516](workbench/ui/main.ts:516) and [server.ts:272](workbench/server.ts:272) — Stale Accept silently refreshes the proposal without an alert. Changing approvals in B then building in A returns HTTP 200 with an error event and shows “Noch kein Ergebnis” without the conflict. Render the error on both screens and send 409 before opening the stream.

Evidence includes [engine probes](Reviewer-Arbeitsordner, nicht versioniert), [validator contexts](Reviewer-Arbeitsordner, nicht versioniert), [inconsistent validator](Reviewer-Arbeitsordner, nicht versioniert), [XML comparison](Reviewer-Arbeitsordner, nicht versioniert), [two clients](Reviewer-Arbeitsordner, nicht versioniert), [mobile checks](Reviewer-Arbeitsordner, nicht versioniert) and [journey](Reviewer-Arbeitsordner, nicht versioniert).
