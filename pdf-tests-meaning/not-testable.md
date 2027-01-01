# Conditions not testable in a static file

All 24 Matterhorn Protocol 1.1 failure conditions assigned to this suite (`06-001`..`06-003`, `07-001`..`07-002`, `11-001`..`11-006`, `13-004`, `17-002`, `14-002`..`14-007`, `15-003`, `15-005`, `16-001`..`16-002`, `18-002`) can be demonstrated honestly in static PDF 1.7 files without faking evidence. Accordingly, no condition had to be refused.

## Scope boundaries and human-judgement conditions

Eight of the 24 conditions are designated human-judgement (`H`) in Matterhorn Protocol 1.1 (`14-004`, `14-005`, `15-005`, `16-001`, `16-002`, `18-002` — plus `11-007` which is outside this set). In static files, these conditions are testable only because each fixture pairs an unambiguous visual/semantic intent (for example, numbered step labels `1.`, `2.`, `3.`, a seven-level numbered regulation outline, a two-tier `ColSpan` table, or repeated top/bottom running headers and footers across pages) with a concrete structural/content defect. Where a validator or reviewer could still disagree about edge-case scope, `key.json` marks `ambiguous: true` with an explicit `ambiguityReason` (for example, `control-11-doc-element-lang-without-catalog`, where ISO 32000-1 permits structure-level `/Lang` inheritance and XMP `xml:lang`, while some strict PDF/UA-1 checkers also require `Catalog /Lang`).
