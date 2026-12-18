# Passhöhe · Retest 2 · REJECT
Reviewed a3541fd → 1946d13, the decision log, regression tests and prior repros in a scratch archive. The three new fixtures match the prior originals byte for byte.
Typecheck and production build passed. [Vitest](Reviewer-Arbeitsordner, nicht versioniert) passed 55/55 and [Chromium journey](Reviewer-Arbeitsordner, nicht versioniert) passed 20/20. Both servers stopped. Checkout clean.

## Requested retests
- #3 PARTIAL — ElementTree confirmed “Copyright Example” survived and the title retained literal $& and $1 on rights2 and weak. A title containing U+000B still breaks the packet. See N5.
- #4 PARTIAL — Both earlier doubles produced Draft and NotComparable. Exit 0 with failed jobs or explicit zero checks was also rejected. Missing counts still pass. See N6.
- #6 PARTIAL — tiled was blocked as a scan with no suggestions. The same oversized scan stored inline passed. See N4.
- #12 FIXED — two (2 → 1) yielded Unverified and Persisting. On shift (1 → 1), the old jump became Unverified, H2 → H4 at position 4 was New and the copy stayed Draft. [extra.log](Reviewer-Arbeitsordner, nicht versioniert)
- #13 FIXED for PDF.js page reading — Deadlines of 1 and 100 ms rejected in 10 and 103 ms. A following read finished in 673 ms. Worker termination and the 1536 MB old-generation limit are configured at [engine/content.ts:140](workbench/engine/content.ts:140). [more.log](Reviewer-Arbeitsordner, nicht versioniert)
- N1 FIXED for the original image XObject — large-scan was blocked above 40 MP with zero suggestions. Inline coverage remains open under N4.
- N2 FIXED — Both localdc and scoped copies parsed independently with one title and the original rights value. [xml.log](Reviewer-Arbeitsordner, nicht versioniert)
- N3 FIXED — In two Chromium contexts, B edited the alt text and A’s stale Accept returned 409 with a visible alert. The edit stayed Proposed. After B changed approvals, A’s build returned 409 with a visible result alert and zero builds. [ui.log](Reviewer-Arbeitsordner, nicht versioniert)

## New release blockers
- [FIX] N4 P0 [engine/analyse.ts:68](workbench/engine/analyse.ts:68) and [engine/analyse.ts:92](workbench/engine/analyse.ts:92) — Store the 6400 × 6400 1-bit scan inline instead of as an XObject. qpdf passed, pdfimages listed the inline image and the 400 px renders were identical. Analysis reported “0 Zeichen Text · 0 Bilder” and SetLanguage alone yielded VerifiedCopy. Include inline images in preflight or block textless pages when image coverage cannot be established. [src/inline.pdf](Reviewer-Arbeitsordner, nicht versioniert) · [inline.log](Reviewer-Arbeitsordner, nicht versioniert)
- [FIX] N5 P0 [engine/xmp.ts:5](workbench/engine/xmp.ts:5) and [engine/xmp.ts:69](workbench/engine/xmp.ts:69) — In rights2, edit the title to “Bericht” + U+000B + “Kosten”, accept and build. Chromium downloaded VerifiedCopy (200), preservation passed, and ElementTree returned “not well-formed (invalid token)” at line 7, column 184. Reject XML-forbidden characters before writing either new or existing XMP and validate the final packet with a strict XML parser. [src/title-ui.mjs](Reviewer-Arbeitsordner, nicht versioniert) · [title-ui.log](Reviewer-Arbeitsordner, nicht versioniert)
- [FIX] N6 P1 [engine/verapdf.ts:57](workbench/engine/verapdf.ts:57) — An exit-0 double reported two successful jobs, zero failures and empty rule lists but omitted passedRules and passedChecks. Both sums became NaN, so dup received VerifiedCopy with both files marked compliant. Require all four counts to be nonnegative safe integers and both totals positive. Observed with a test double only. [src/missing](Reviewer-Arbeitsordner, nicht versioniert) · [more.log](Reviewer-Arbeitsordner, nicht versioniert)

## Remaining P2 limits
The worker cap excludes external buffers and aggregate process memory. Preservation starts two readers, and [engine/build.ts:117](workbench/engine/build.ts:117) reopens the PDF on the main thread for metadata and preferences. qpdf, veraPDF and Poppler have timeouts but no shared memory budget. No resource exhaustion was demonstrated.
