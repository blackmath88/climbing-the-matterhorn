# pdf-tests-long: 18 long documents, each in a correct and a flawed version

36 files, 218 pages, 82 planted mistakes from 51 conditions. All content is invented. This was the secret exam of 2 January 2027. It is public since the checker was examined with it, so it is now practice material and proves nothing new about tools that have seen it. Results: [docs/TEST-COVERAGE.md](../docs/TEST-COVERAGE.md).

**Known weakness:** one tag is called `SectionHeadingBad`, which gives that mistake away. Results are reported with and without it.

Self-contained generator and ground-truth key for long, realistic Swiss municipal PDF accessibility exam documents (invented municipality Stadt Talbruck, Canton of Felsberg).

## Usage

Requires Node 20 or Node 24+ (zero external dependencies, no network access):

```bash
node generate.mjs OUTDIR
```

Run the full verification suite (determinism, pixel identity via `pdftoppm`, `qpdf --check`, structural diff / mistake verification, and `veraPDF -f ua1` if installed):

```bash
node tests/verify.mjs
```

## Architecture

- `fonts/`: Bundled `NoticeLab-Regular.ttf` and `NoticeLab-Bold.ttf` (from `climbing-the-matterhorn` commit `b008822ff6b574c1ac0ba1092ab066441b158540`).
- `lib/font.mjs`: Pure-JS TrueType parser and Type 0 CIDFont (`Identity-H`) + `ToUnicode` CMap builder.
- `lib/pdf-writer.mjs`: PDF 1.7 serializer implementing four distinct producer profiles (`office-writer`, `objstm-indesign`, `inherited-gov-cms`, `objstm-inherited-hybrid`) covering classic xref vs compressed `/ObjStm` + `/XRef` streams, flat `/ParentTree` vs `/ParentTree` with `/Kids`, direct MCIDs vs `/MCR`, per-page vs inherited `/Resources`, and varied office/CMS `/RoleMap` vocabularies and harmless producer habits.
- `lib/charts.mjs`: Pure-PDF vector bar, line, and stacked bar charts plus municipal crest and icons.
- `lib/layout.mjs`: Twin layout engine guaranteeing byte-for-byte identical rendered pixels between each document's correct and flawed twin.
- `docs/`: The 18 documents as declarative specifications.
- `tests/verify.mjs`: Automated verification suite.
- `key.json`: Ground-truth manifest keyed by deterministic random filename.

## Sceptical Accessibility Audit (Fixes Applied)

During page-by-page review of the initial two documents (`doc-01`, `doc-02`):
- **Footnote reading order**: Moved `<Note>` structure elements from the end of the document into immediate logical order right after the citing `<P>` containing `<Reference>`.
- **Line-chart legend spacing**: Increased top plot padding in `drawLineChart` (`padT` 32 -> 44 pt) to eliminate overlap between the legend text and the top Y-axis tick label.
- **Bar-chart axis ticks**: Formatted small-range Y-axis ticks to one decimal place when non-integer to avoid uneven rounded tick labels (`0, 2, 3, 5, 7`).
- **Foreign-language inheritance**: Kept section-level `/Lang` neutral on mixed-language sections so that planting `11-007` on a French paragraph genuinely causes it to inherit `de-CH` from the Catalog.
- **Stacked bar chart proportions**: Tightened stacked bar chart height from 112 pt to 84 pt to remove excess blank box whitespace.
