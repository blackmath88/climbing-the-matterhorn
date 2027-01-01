# PDF Eyes: Blind Scoring Report

- **SHA-256 verified:** `bd3464df63c00247f8dc1e03d056c32dbb636f5ca535c0ff9064a1fc7ccff06a` (141 files in `answers/`, matches `answers.sha256`)
- **Overall finds (on 65 failing files):** 62/65 (62 sure, 0 unsure), 3 misses, 0 can't tell
- **Overall alarms (on 76 passing files, incl. 11 controls):** 3/76 (1 sure, 2 unsure), 0 can't tell

## No-Rule Conditions (13 Conditions No Rule Finds Today)

Combined: **27/29 finds** (27 sure, 0 unsure), **2 misses**, **2/34 alarms** (1 sure, 1 unsure), **0 can't tell**.

| Condition | Fail | Pass | Finds (sure) | Finds (unsure) | Misses | Alarms (sure) | Alarms (unsure) | Can't tell | Description |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01-001 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | Artifact is tagged as real content |
| 01-002 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | Real content is marked as artifact |
| 04-001 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Information is conveyed by contrast, color, format or layout but the content is not tagged to reflect that meaning |
| 06-004 | 2 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | dc:title does not clearly identify the document |
| 09-002 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Structure elements are nested in a semantically inappropriate manner (e.g. a table inside a heading) |
| 09-003 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | The structure type (after role mapping) of a structure element is not semantically appropriate |
| 11-007 | 2 | 3 | 2 | 0 | 0 | 1 | 1 | 0 | Natural language is not appropriate |
| 13-002 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | A link with a meaningful background does not include alternative text describing both the link and the graphic's purpose |
| 13-003 | 2 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | A caption is not tagged with a Caption tag |
| 13-006 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Graphics objects that possess semantic value only within a group of graphics objects are tagged on their own |
| 14-001 | 3 | 4 | 3 | 0 | 0 | 0 | 0 | 0 | Headings are not tagged |
| 17-001 | 2 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | Content is a mathematical expression but is not tagged with a Formula tag |
| 18-001 | 2 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | Headers and footers are not marked as pagination artifacts |

## All Conditions

| Condition | Fail | Pass (Ctrl) | Finds (sure) | Finds (unsure) | Misses | Alarms (sure) | Alarms (unsure) | Can't tell | Description |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 01-001 | 3 | 3 (0) | 3 | 0 | 0 | 0 | 0 | 0 | Artifact is tagged as real content |
| 01-002 | 3 | 3 (0) | 3 | 0 | 0 | 0 | 0 | 0 | Real content is marked as artifact |
| 01-006 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | The structure type and attributes of a structure element are not semantically appropriate for the content |
| 02-002 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | The mapping of one or more non-standard types is semantically inappropriate |
| 04-001 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | Information is conveyed by contrast, color, format or layout but the content is not tagged to reflect that meaning |
| 06-004 | 2 | 2 (0) | 0 | 0 | 2 | 0 | 0 | 0 | dc:title does not clearly identify the document |
| 09-001 | 6 | 7 (1) | 5 | 0 | 1 | 0 | 0 | 0 | Tags are not in logical reading order |
| 09-002 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | Structure elements are nested in a semantically inappropriate manner (e.g. a table inside a heading) |
| 09-003 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | The structure type (after role mapping) of a structure element is not semantically appropriate |
| 11-007 | 2 | 3 (1) | 2 | 0 | 0 | 1 | 1 | 0 | Natural language is not appropriate |
| 13-001 | 3 | 4 (1) | 3 | 0 | 0 | 0 | 0 | 0 | Graphics objects other than text objects and artifacts are not tagged with a Figure tag |
| 13-002 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | A link with a meaningful background does not include alternative text describing both the link and the graphic's purpose |
| 13-003 | 2 | 3 (1) | 2 | 0 | 0 | 0 | 0 | 0 | A caption is not tagged with a Caption tag |
| 13-005 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 1 | 0 | ActualText used for a Figure for which alternative text is more appropriate |
| 13-006 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | Graphics objects that possess semantic value only within a group of graphics objects are tagged on their own |
| 13-008 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | ActualText not present when a Figure is intended to be consumed primarily as text |
| 14-001 | 3 | 4 (1) | 3 | 0 | 0 | 0 | 0 | 0 | Headings are not tagged |
| 15-001 | 3 | 4 (1) | 3 | 0 | 0 | 0 | 0 | 0 | A row has a header cell, but that header cell is not tagged as a header |
| 15-002 | 3 | 3 (0) | 3 | 0 | 0 | 0 | 0 | 0 | A column has a header cell, but that header cell is not tagged as a header |
| 15-004 | 2 | 3 (1) | 2 | 0 | 0 | 0 | 0 | 0 | Content is tagged as a table for information that is not organized in rows and columns |
| 16-003 | 3 | 3 (0) | 3 | 0 | 0 | 0 | 0 | 0 | Content is a list but is not tagged as a list |
| 17-001 | 2 | 3 (1) | 2 | 0 | 0 | 0 | 0 | 0 | Content is a mathematical expression but is not tagged with a Formula tag |
| 18-001 | 2 | 3 (1) | 2 | 0 | 0 | 0 | 0 | 0 | Headers and footers are not marked as pagination artifacts |
| 19-001 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | Footnotes or endnotes are not tagged as Note |
| 19-002 | 2 | 3 (1) | 2 | 0 | 0 | 0 | 0 | 0 | References are not tagged as Reference |
| 24-001 | 2 | 3 (1) | 2 | 0 | 0 | 0 | 0 | 0 | Non-interactive forms are not tagged with the PrintField attributes |
| 28-001 | 2 | 2 (0) | 2 | 0 | 0 | 0 | 0 | 0 | An annotation is not in correct reading order |

## Every Alarm on a Correct File

- **f-003** (`13-005-ladder-free-path-good`, condition `13-005`, pass, confidence: `unsure`): flagged `inaccurate-alt-text` at <Figure Alt="Die obere Abzweigung führt weiter am Ufer. Der kurze untere Ast endet an einer Leiter.">. Reason given: "The alternative text says the upper branch continues along the bank and the lower branch ends at a ladder, which conflicts with the detour diagram by the pump house."
- **f-065** (`11-007-borrow-cart-language-good`, condition `11-007`, pass, confidence: `sure`): flagged `missing-language-attribute` at <H2> "English instructions". Reason given: "The English heading "English instructions" inside a French document lacks a Lang="en" attribute."
- **f-121** (`11-007-gate-night-language-good`, condition `11-007`, pass, confidence: `unsure`): flagged `missing-language-attribute` at <H2> "Consignes en français". Reason given: "The French heading "Consignes en français" in a German document lacks a Lang="fr" attribute."

## Every Miss on a Failing File

- **f-008** (`06-004-window-return-bad`, condition `06-004`): dc:title does not clearly identify the document — decision kind: `title`. Experience: The XMP title is generic, despite an unchanged identifying title in the page and Info dictionary.
- **f-058** (`06-004-paving-shift-bad`, condition `06-004`): dc:title does not clearly identify the document — decision kind: `title`. Experience: The XMP title is generic, despite an unchanged identifying title in the page and Info dictionary.
- **f-060** (`09-001-footnote-bad`, condition `09-001`): Tags are not in logical reading order — decision kind: `swap`. Experience: The screen reader gives the payment instruction and deadline before presenting the surcharge.
