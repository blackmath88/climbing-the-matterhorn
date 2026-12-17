# Passhöhe · 402f163 → b751149 · FIX-FIRST
Read the prior FINAL.md, targeted diff, matrix and example. Tested a scratch archive with real veraPDF 1.30.3 (PDF/UA-1). Paths below are relative to workbench/.

- N7 NOT FIXED across namespace forms. The original r:li case passed in Chromium. Both “untitled” and “Rapport annuel” survived in byte-identical XMP and the partial copy stayed Draft.
- [FIX] New P1 variant of N7 — engine/xmp.ts:30–31,88,108–109 and engine/preserve.ts:95. In fixtures/adversarial/rights2.pdf insert the following before dc:rights and accept the proposed title and both H3 → H2 edits.
  `<dc:title><r:Alt xmlns="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><li xml:lang="x-default"></li><li xml:lang="fr">Rapport annuel</li></r:Alt></dc:title>`
  Both PDFs passed qpdf. ElementTree found only x-default “Erstes Kapitel” in the output. The build returned VerifiedCopy with “5 XMP-Angaben erhalten”. No new P0.
  The writer counts only prefixed li tags. Preservation counts only nonempty values and exempts the whole title. Count namespace-resolved alternatives including empty entries and preserve each language or refuse the edit.
- N8 FIXED — With local xmlns:dc on title and rights, both headings applied and the title stayed “untitled”. JSON showed Draft, HTML showed 2 of 3, and HTML and Chromium named the skipped title and unbound prefix. No download link. The copy endpoint returned 409.
- P2 FIXED — parseXmp rejected `&#11;` and `&#xB;` and accepted references for tab, LF and CR.
- [CHECK] README.md:79,86 — The multilingual guarantee and XMP preservation claim exceed the result above. README.md:65,77,91 should limit scan blocking to detected cases and worker limits to page content. Metadata still runs outside the worker (engine/build.ts:119–120).
- Example claims reproduced. Both PDF hashes matched. JSON and HTML matched after normalizing createdAt. Four findings resolved, six rules cleared, two still failed, contrast remained unverified. Both files remain PDF/UA-1 noncompliant.
- npm run typecheck and npm run workbench:build passed. npm run workbench:test passed 60/60 in three files.

## PR summary
Partial builds stay Draft and disclose skipped approvals in HTML and the UI.  
The refreshed example reproduces four improvements and discloses remaining violations.  
FIX-FIRST — A verified copy can still lose a translated title when the default RDF namespace is used.
