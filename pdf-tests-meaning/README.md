# PDF tests, meaning (`pdf-tests-meaning`)

117 deterministic PDF 1.7 test fixtures covering all 24 Matterhorn Protocol 1.1 failure conditions for metadata, viewer preferences, declared natural language, graphics/formula alternatives, headings, tables, ordered lists, and header/footer artifacts.

- **48 pass/fail pairs** (96 PDFs): at least two distinct mechanisms or contexts per condition.
- **10 hard controls** (`control: true`, `expected: "pass"`): valid files using legal syntax that trips naive checkers (RDF attribute syntax, custom prefixes, indirect stream `/Length`, indirect booleans/strings, UTF-16BE hex `/Lang`, marked-content `/Lang`, `/ClassMap` attributes, `/Headers`+`/ID` tables without `/Scope`, ascending heading jumps, nested `<H>` sections, pagination watermarks).
- **11 inapplicable boundary cases** (`expected: "inapplicable"`): documents where the condition does not apply (no outlines, no annotations, no form fields, decorative artifacts, no formulas, unnumbered headings only, numbered headings only, no tables, unordered lists, no running headers/footers).

## Run offline

From `repo/` (with `../twins/pdf.mjs` and the bundled `NoticeLab-*.ttf` fonts under SIL OFL 1.1):

```sh
node pdf-tests-meaning/generate.mjs out-meaning
node --test pdf-tests-meaning/tests.test.mjs
```

Requires Node 20+ (compatible with Node 24), zero npm dependencies, and no network calls. Two consecutive runs produce byte-identical PDFs and identical SHA-256 values; all 141 existing PDFs in `twins/` remain untouched and byte-identical.

## Protocol vs. cue notes

- **`13-004` vs. `17-002`**: Matterhorn Protocol 1.1 allows either `/Alt` or `/ActualText` on `<Figure>` (`13-004`), whereas `<Formula>` (`17-002`) specifically requires `/Alt`. `control-13-17-figure-actualtext-formula-alt` and `17-002-formula-actualtext-only` test this exact distinction.
- **`14-004`**: Matterhorn 1.1 Clarification Note 2 specifies that non-Arabic custom heading tags (such as `HII`) are valid if role-mapped to an Arabic-numeral heading type (`H2`). Both `14-004` pairs and `control-14-ascending-and-rolemap-arabic` follow Note 2.
- **`14-005`**: Because `H7` is not a standard PDF 1.7 structure type, PDF/UA-1 (Matterhorn `02-001` Note) requires `H7` to be role-mapped in `/RoleMap` (e.g. `/H7 /H6` or `/H7 /P`).
- **`15-003`**: Matterhorn `15-003` requires `/Scope` on `<TH>` only in tables *not* organized with `/Headers` and `/ID`. `control-15-headers-id-without-scope` tests that exemption directly.

## Condition summary

| Group | Conditions | Pairs | Controls | Inapplicable |
|---|---|---:|---:|---:|
| Metadata | `06-001`, `06-002`, `06-003` | 6 | 1 | 0 |
| ViewerPreferences | `07-001`, `07-002` | 4 | 1 | 0 |
| Natural Language | `11-001`..`11-006` | 12 | 2 | 3 |
| Graphics & Formulas | `13-004`, `17-002` | 4 | 1 | 2 |
| Headings | `14-002`..`14-007` | 12 | 2 | 2 |
| Tables | `15-003`, `15-005` | 4 | 1 | 1 |
| Lists | `16-001`, `16-002` | 4 | 1 | 2 |
| Headers & Footers | `18-002` | 2 | 1 | 1 |
| **Total** | **24 conditions** | **48 (96 files)** | **10** | **11** |

## External validator status

- **`qpdf 12.3.2 --check`**: 117 / 117 PDFs pass with zero errors and zero warnings without repair.
- **`pdftoppm 26.01.0`**: 48 / 48 pairs verified pixel-identical at 100 dpi across all pages.
- **`veraPDF`**: Not available in this non-root cloud sandbox (no JVM installed). No PDF/UA conformance claim is made for any file.

## Five weakest tests (after final review and replacement)

In the final review pass, five earlier weaknesses were replaced (`14-002` pairs narrowed to single-entry deltas, `11-003` Pair 2 upgraded to multi-page indirect `/Lang`, `15-003` Pair 1 upgraded to indirect `/A` attributes, and `16-001` Pair 2 upgraded to indirect nested list attributes). The five weakest tests remaining in the corpus are:

1. **`11-003-outlines-no-catalog-lang` and `11-003-outlines-empty-catalog-lang`**: PDF 1.7 bookmarks (`/Outlines`) have no per-entry `/Lang` key (aside from rare UTF-16BE `\x1B` language escape codes), so both `11-003` failure mechanisms inevitably act on `Catalog /Lang` and therefore co-trigger `11-006` in checkers that require `Catalog /Lang` for document metadata.
2. **`14-004-roman-mapped-to-h` and `14-004-roman-mapped-to-p`**: Because PDF/UA-1 requires every non-standard role to map to a standard role, any failing `14-004` mapping of a Roman-numeral heading tag (`HII` -> `H` or `Heading_II` -> `P`) unavoidably triggers a secondary condition (`14-007` or `02-002`/`14-001`), documented in `alsoTriggers`.
3. **`15-005-multilevel-colspan-ambiguous`**: The pair toggles `/ID`, `/IDTree`, and `/Headers` across the whole table rather than on a single cell, because a multi-level `ColSpan` table needs the entire `Headers`/`ID` wiring to become unambiguous.
4. **`14-005-level7-as-p`**: Tagging a 7th-level heading as `/P` instead of `/H7` is realistic, but it also triggers `14-001` (untagged heading) and removes the `/H7` `/RoleMap` entry at the same time.
5. **`control-11-doc-element-lang-without-catalog`**: Although ISO 32000-1 permits structure-level `/Lang` inheritance and XMP `xml:lang` without `Catalog /Lang`, strict PDF/UA-1 validators (including some veraPDF profiles) may still flag missing `Catalog /Lang` under `11-006`; it is therefore explicitly marked `ambiguous: true` in `key.json`.
