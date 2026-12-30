# Second-wave review and verification

The corpus extends the [pinned Climbing the Matterhorn checkout](https://github.com/blackmath88/climbing-the-matterhorn/tree/c2e67ead90046cfb7e6ed51a5cd9a5b504c8b81e/twins). It adds 38 pairs and seven hard controls across nineteen conditions. There are two layouts and two languages per condition, spanning German, French and English across the wave. The full corpus is 65 pairs and eleven standalone controls: 141 one-page PDFs.

## What changed after skeptical review

| Draft example | Why it was weak | Replacement |
|---|---|---|
| Permit-series running header | A series label and numeral on a one-page notice could be filing information as much as pagination. | `18-001-lantern-permit-folio`: an isolated “Page 1 of 1” gives the top-right box an unmistakable pagination function. |
| Generic slope on a route-link card | A lone sloping line might depict an elevation change rather than advertise access without stairs. | `13-002-silent-step-free-jump`: a wheelchair-and-ramp cue integrated with the link background, with the destination held fixed. The key still flags differing AT exposure. |
| Ordinary paragraph used for a displayed quotation | Expert reviewers could accept paragraph treatment for quoted copy under some conventions. | `09-003-desk-action-as-quote`: a clearly labeled office action is assigned a block-quotation type in the bad twin; the real quotation beside it and the map definitions stay fixed. |

The render review also tightened two reference-marker positions and increased the visual distinction between the two legend colors. It used Poppler contact sheets of all 45 unique second-wave pages; full-size 120 dpi raster comparison was automated.

## Adjudication notes

- **01-006**: The list type is right. Only the list-numbering attribute is wrong. Some software still exposes the literal decimal labels, so the pair is not an announcement test.
- **02-002**: The custom structure type assignment is identical; only its mapping target changes. A reviewer can also call these 01-006 or 09-003.
- **09-003**: The map stays intact. Only the type assigned to a specific node is wrong after mapping. A reviewer can also call this 01-006, but changing the map would not be the repair.
- **09-002**: All roles and the leaf order stay fixed. Moving one paragraph into the preceding quotation or note creates the error.
- **Hard controls**: A safety instruction near the footer, a proper name in an otherwise German sentence, a one-record price table, an abbreviation using an equals sign, an unrelated instruction below a drawing, a decorative underline on an information sheet and a bracketed identifier that is not a citation.

The first review does not establish a universal expected AT experience. In particular, literal list labels, nested figure alternatives, quoted paragraphs, the difference between Alt and ActualText, grouped diagrams, references and comment exposure have explicit uncertainty where the fixtures warrant it. The key’s `screenReaderExperience` field states the intended structure consequence, not audio observed in a screen reader.

## Evidence

| Check | Result |
|---|---|
| Baseline integrity | 58 original PDFs match `original.sha256`, generated from the pinned checkout before edits. The original fonts are unchanged. |
| Reproducibility | Two independent output directories match byte for byte, and both bundled JSON manifests match freshly generated data. |
| Isolation | 65 pairs have identical PDF drawing operators. Full parsed-object comparisons allow only the independently reconstructed planted decision and its required serialization/backlinks. |
| Locators | Structure paths, MCIDs, stream object numbers, annotation /OBJR paths and ParentTree backreferences, and title/role-map object targets resolve. |
| Opening/rendering | qpdf 12.3.2 opened all 141 without reported syntax or stream errors. pdffonts reported embedded Unicode subset fonts. Poppler 26.01.0 produced identical 120 dpi pixels for all 65 pairs, including the annotation pairs. |
| Blind review | 141 opaque document IDs in deterministic shuffled order. Every embedded PDF matches the corpus SHA-256. A JavaScript test exercises answer export and opaque PDF download, and the scorer accepts the exported schema. This was not a browser or AT session. |
| External PDF/UA-1 profile | Run afterwards with veraPDF 1.30.0: see the table in `README.md`. |

No PDF/UA conformance is claimed for any file.
