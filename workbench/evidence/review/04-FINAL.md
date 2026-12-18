# Passhöhe · Retest 3 · FIX-FIRST
Reviewed 1946d13 → 402f163, RETEST2, the capability matrix and the four example artifacts in a scratch archive. Paths below are relative to workbench/.
Typecheck and production build passed. Vitest passed 58/58 across three files. Both servers stopped. The checkout stayed clean.
Chromium passed 20/20 on rerun without competing uploads. The first run timed out after 60 s waiting for “Befunde prüfen” on the revised PDF during overlapping case analyses.

## Original reproductions
- N4 FIXED — The previous 6400 × 6400 inline scan matches the committed fixture byte for byte. qpdf passed, pdfimages confirmed inline storage, and analysis returned Blocked above 40 MP with zero suggestions. Tiled and large-scan also blocked.
- N5 FIXED — On rights2, Chromium and a direct decisions POST both returned 400 for “Bericht” + U+000B + “Kosten”. The visible alert read “Der Text enthält unzulässige Steuerzeichen”. Zero history entries or builds. Direct build returned Original with no copy.
- N6 FIXED — The earlier exit-0 double omitted passedRules and passedChecks on both jobs. The dup build returned Draft with “fehlenden oder ungültigen Zählern” and five NotComparable findings.

## New findings
Both cases below used qpdf-valid variants of fixtures/adversarial/rights2.pdf, all three proposed edits (title and both H3 → H2), and real veraPDF 1.30.3.
- [FIX] N7 P1 engine/xmp.ts:28,100 and engine/preserve.ts:95 — Add dc:title with r:Alt entries x-default “untitled” and fr “Rapport annuel”. ElementTree found only x-default “Erstes Kapitel” after the build. VerifiedCopy reported “6 XMP-Angaben erhalten”. The writer replaces the whole title and preservation ignores every language. Update only x-default and compare the others by language, or refuse multilingual edits.
- [FIX] N8 P1 engine/build.ts:91 and engine/report.ts:20–22 — Give dc:title (x-default “untitled”) and dc:rights each their own xmlns:dc declaration instead of declaring it on r:Description. The writer safely skipped the title, leaving “untitled”. JSON recorded one skip and two applied edits, yet VerifiedCopy tells the HTML reader “Die gewählten Änderungen wurden geschrieben” and lists only two as chosen. Keep partial builds Draft and show each skipped edit and reason in HTML and UI.

## Claims and P2
- The example hashes matched. Both journeys reproduced the identical copy, four resolved findings, six cleared rules, two persistent rules and one unverified contrast finding. Both PDFs remain noncompliant. The stored heading evidence predates the position check. Refresh it with the current output.
- [CHECK] README.md:65,76,78,85 — Limit scan and XMP claims to tested cases. The scan fallback uses fewer than five characters across the document (engine/analyse.ts:99–102). Preservation checks selected annotation fields and top-level form names/types (engine/preserve.ts:39–49). Describe those limits in the report.
- [CHECK] engine/xmp.ts:72 — parseXmp accepts the numeric reference &#11; that ElementTree rejects. Use strict XML validation. This was a parser test, separate from the fixed UI input.
- [CHECK] engine/build.ts:117 — The metadata read still runs outside the bounded PDF.js worker. No resource exhaustion was demonstrated.

## PR summary
N4–N6 passed independent retesting at 402f163.  
The example is reproducible, with four confirmed fixes and remaining PDF/UA violations.  
FIX-FIRST — Preserve translated titles and disclose skipped approvals before releasing a verified copy.
