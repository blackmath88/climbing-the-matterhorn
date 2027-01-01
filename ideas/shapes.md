# Problem Shapes Behind the 48 Human-Judged Conditions and Repair

Stripping away PDF syntax, tags, and accessibility terminology reveals that the 48 human-judged failure conditions of the [Matterhorn Protocol 1.1](https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf) (PDF Association, 2021) and the constrained repair problem reduce to seven general problem shapes, plus one condition (`31-010`) that sits outside any artifact-only problem because it depends on off-file legal contracts.

The condition inventory below matches `data/conditions.json` in `climbing-the-matterhorn` (87 machine, 48 human, 2 no-test = 137 rows; the Matterhorn 1.1 tables list 137 entries including `13-008`).

## Shape 1: Signal vs. Noise Partitioning (Foreground / Background Separation)

**Abstract structure:** Given a 2D field of rendered marks and a proposed binary partition into "substantive signal" vs. "framing/decorative noise" (plus noise subtype), decide whether any noise was promoted into signal or any signal was discarded into noise.

- **What is observed:** Rendered marks (glyphs, vector paths, images), their positions, sizes, ink density, repetition across pages/units, and a proposed inclusion/exclusion label (plus subtype such as running header vs. layout ornament).
- **What is hidden:** The author's boundary between communicative content and visual chrome (ornaments, dividers, page numbers, running headers).
- **What a mistake costs:** Dropping real content silently erases facts, deadlines, or instructions with zero cue to a linear consumer; promoting noise floods a linear channel with repetitive clutter and breaks comprehension.
- **What makes it hard:** Visual prominence and page position do not reliably separate signal from noise. A large decorative wave can be pure noise, while a small safety instruction near a footer can be critical signal. Even within noise, distinguishing pagination chrome from layout decoration depends on function, not geometry alone.
- **Conditions (4):** `01-001`, `01-002`, `18-001`, `18-002`.

## Shape 2: Linearization of a 2D Spatial Field (Sequence Recovery)

**Abstract structure:** Recover a single true sequential order over discrete items arranged in two-dimensional space—including side-channel attachments—and detect when a proposed ordering diverges from it.

- **What is observed:** Item bounding boxes, page geometry, visual grouping cues, text/content inside each item, and one or more proposed total orderings (structure order, thread order, annotation order).
- **What is hidden:** The author's intended sequential traversal across multi-column bands, sidebars, captions, footnotes, numbered cards, and attached comments.
- **What a mistake costs:** Reordered blocks scramble cause-and-effect, detach caveats from the instructions they modify, or separate labels from the values they describe.
- **What makes it hard:** Multiple reading conventions coexist (top-to-bottom within columns vs. left-to-right across numbered cards), and some placements (sidebars, captions, footnotes) have legitimately ambiguous attachment points. Geometry alone fails whenever visual layout and logical flow disagree.
- **Conditions (3):** `09-001`, `22-001`, `28-001`.

## Shape 3: Categorical Role Typing and Attribute Binding From Weak Cues

**Abstract structure:** Assign each discrete unit a semantic class from a controlled taxonomy, bind its fine-grained attributes (numbering style, header orientation, language code, print-field status), and verify that any custom alias table maps to the right standard class.

- **What is observed:** Visual presentation (font size, weight, color, borders, alignment, leading markers, grid coordinates), surface text, a proposed class label, attribute values, and an alias-mapping dictionary.
- **What is hidden:** The true discourse or data role of each unit (heading vs. emphasized paragraph, ordered list vs. plain paragraphs, data table vs. card layout, row/column header vs. data cell, mathematical formula vs. text, footnote vs. body, reference marker vs. bracketed ID, print-and-fill field vs. static line, natural language of a passage).
- **What a mistake costs:** Wrong roles break structural navigation (jumping by heading, table cell, or list), silence row/column context, trigger the wrong speech synthesis language, or misrepresent data structure.
- **What makes it hard:** Styling is neither necessary nor sufficient for semantics. A bold conclusion looks like a heading; a card grid looks like a table; an abbreviation with an equals sign looks like a formula; a single foreign proper name is not a language switch. Moreover, custom alias errors can occur either globally in the mapping table (`02-002`) or locally on a single node (`09-003`).
- **Conditions (21):** `01-006`, `02-002`, `08-002`, `09-003`, `11-007`, `13-001`, `13-003`, `14-001`, `14-004`, `14-005`, `15-001`, `15-002`, `15-004`, `16-001`, `16-002`, `16-003`, `17-001`, `19-001`, `19-002`, `24-001`, `28-003`.

## Shape 4: Hierarchical Grouping, Containment, and Reference Binding (Tree & Relation Recovery)

**Abstract structure:** Decide which elementary parts form a single indivisible whole, which container owns which child, and which header node unambiguously governs each dependent cell.

- **What is observed:** Spatial containment, proximity, visual frames, grid row/column coordinates, cell span attributes, and a proposed tree or header-to-cell relation.
- **What is hidden:** True parent-child scope boundaries (where a quotation or footnote ends), true part-whole boundaries (whether vector primitives form one composite diagram), and unambiguous cell-to-header ownership in complex grids.
- **What a mistake costs:** Wrong nesting traps ordinary prose inside a quote or note; splitting a composite graphic turns one meaningful diagram into incoherent fragments; ambiguous header binding leaves a consumer unable to tell which variable a cell value represents.
- **What makes it hard:** Leaf text order and node types can both be completely right while a parent boundary is wrong (`09-002`). Multi-tier or irregular grids create non-local dependencies (`15-005`). Low-level drawing operators carry no intrinsic object grouping (`13-006`).
- **Conditions (3):** `09-002`, `13-006`, `15-005`.

## Shape 5: Cross-Channel Information Parity (Lossless Translation Between Modalities)

**Abstract structure:** Two descriptions of the same thing exist in different modalities (visual/auditory/spatial vs. textual/structural/metadata), and neither is guaranteed to be complete; verify that every meaning conveyed in the primary sensory channel is preserved in the secondary channel using the right surrogate type (literal transcription, conceptual description, summary identifier, or native structural encoding).

- **What is observed:** The sensory rendering (color/contrast patterns, graphics, scanned glyphs, stretched symbols, audio tracks, spatial click maps, document content) alongside a textual or structural surrogate (alt text, actual text, metadata title, OCR layer, transcript, alternative interaction).
- **What is hidden:** The full set of distinctions a human extracts from the sensory channel, and whether the surrogate omits a cue, distorts meaning, chooses the wrong surrogate kind (literal text vs. visual description), or uses a degraded representation when a native one is viable.
- **What a mistake costs:** Silent information loss. A recipient using the secondary channel receives a fluent, syntactically valid surrogate and has no way to know that a color-coded status, a background wheelchair icon, an OCR misread, an audio warning, or the true document topic was dropped or garbled.
- **What makes it hard:** Absence of a checkable surface error. Both a good and a bad surrogate look like normal text; checking parity requires comparing meaning across two modalities (pixels vs. prose, audio vs. transcript, full document vs. title, visual scan vs. hidden text layer) and judging whether a figure is meant to be read literally as characters (`13-008`) or described conceptually (`13-005`).
- **Conditions (12):** `04-001`, `05-001`, `05-002`, `05-003`, `06-004`, `08-001`, `12-001`, `13-002`, `13-005`, `13-007`, `13-008`, `28-013`.

## Shape 6: Dynamic Safety and Timing Bounds in Embedded Behavior

**Abstract structure:** Verify that executable scripts, interactive actions, or time-based media do not cross human physiological hazard thresholds (flashing frequency/contrast) or impose hard real-time reaction windows on input.

- **What is observed:** Embedded scripts, action dictionaries, event triggers, and multimedia streams.
- **What is hidden:** Runtime luminance transitions over time (flash rate, screen area, red/general flash thresholds) and runtime keystroke timing constraints under slow or assistive input.
- **What a mistake costs:** Physical harm (photosensitive seizures) or total inability to operate an interactive artifact.
- **What makes it hard:** Static syntax does not directly expose temporal frequency or timing gates without executing, symbolically analyzing, or signal-processing the media/code.
- **Conditions (4):** `03-001`, `03-002`, `03-003`, `29-001`.

## Shape 7: Appearance-Preserving Structural Repair Under Human Governance

**Abstract structure:** Given an artifact with a frozen observable surface (pixels) and a mutable hidden structural layer, synthesize the minimal structural patch that eliminates diagnosed defects while preserving every surface invariant, every cross-object syntactic invariant, and human authority over ambiguous semantic choices.

- **What is observed:** The complete artifact (surface drawing stream + structural graph + backlink tables), candidate defect diagnoses with calibrated confidence, and a pixel-equivalence verifier.
- **What is hidden:** The minimal edit script on the structural layer (reordering children, re-parenting nodes, changing roles/attributes, grouping graphics, inserting table/list structure) that matches author intent without introducing syntax faults or visual drift.
- **What a mistake costs:** Silent corruption—either visual alteration (breaking legal/archival fidelity), broken internal cross-references (invalidating the file), or confident auto-repair of an ambiguous case that cements a wrong interpretation without human sign-off.
- **What makes it hard:** Structural graphs have tightly coupled invariants (parent trees, marked-content IDs, object references, attribute dictionaries). Flat metadata patches (title, language, alt text) are easy; structural rewrites (tables, lists, reading order, role maps, artifact/content boundaries) require transactional tree transformations verified by a pixel-identity oracle and gated by calibrated abstention.
- **Applies to:** Repair of all structural, ordering, grouping, and surrogate conditions (notably Shapes 1–5; current repair tools cover only flat title, language, window title, heading level, and alt text, leaving tables, lists, reading order, nesting, and artifact boundaries unsolved).

## Not Fitting Artifact-Only Problem Shapes (1 Condition)

- **`31-010` (Font legally embeddable for unlimited, universal rendering):** As noted directly in Matterhorn Protocol 1.1 (`31-010`, Note 3), embedding permission flags inside a font binary may not correspond to the actual legal license held by the publisher. Because the ground truth lives in an external legal agreement rather than in the artifact, this is a provenance/contract-verification problem, not an artifact-analysis problem.

## Complete Mapping of All 48 Human-Judged Conditions

| Condition | Official Matterhorn 1.1 Summary | Shape(s) | In Twins Corpus? |
|---|---|---|---|
| `01-001` | Artifact tagged as real content | Shape 1 | Yes (3 pairs) |
| `01-002` | Real content marked as artifact | Shape 1 | Yes (3 pairs) |
| `01-006` | Structure type and attributes semantically inappropriate | Shape 3 | Yes (2 pairs) |
| `02-002` | Role mapping of non-standard type semantically inappropriate | Shape 3 | Yes (2 pairs) |
| `03-001` | Action leads to flickering | Shape 6 | No |
| `03-002` | Multimedia object contains flickering content | Shape 6 | No |
| `03-003` | JavaScript action leads to flickering | Shape 6 | No |
| `04-001` | Meaning conveyed by color/contrast/format/layout not reflected in tags | Shape 5 | Yes (2 pairs) |
| `05-001` | Media annotation audio lacks alternative form | Shape 5 | No |
| `05-002` | Audio annotation lacks alternative form | Shape 5 | No |
| `05-003` | JavaScript beep lacks alternative notification | Shape 5 | No |
| `06-004` | `dc:title` does not clearly identify the document | Shape 5 | Yes (2 pairs) |
| `08-001` | OCR-generated text contains significant errors | Shape 5 | No |
| `08-002` | OCR-generated text is not tagged | Shape 3 | No |
| `09-001` | Tags not in logical reading order | Shape 2 | Yes (6 pairs) |
| `09-002` | Structure elements nested inappropriately | Shape 4 | Yes (2 pairs) |
| `09-003` | Structure type (after role mapping) semantically inappropriate | Shape 3 | Yes (2 pairs) |
| `11-007` | Declared natural language not appropriate | Shape 3 | Yes (2 pairs) |
| `12-001` | Stretched characters not represented appropriately | Shape 5 | No |
| `13-001` | Non-artifact graphic not tagged as Figure | Shape 3 | Yes (3 pairs) |
| `13-002` | Link with meaningful background lacks combined alt text | Shape 5 | Yes (2 pairs) |
| `13-003` | Caption not tagged as Caption | Shape 3 | Yes (2 pairs) |
| `13-005` | ActualText used on Figure where Alt is more appropriate | Shape 5 | Yes (2 pairs) |
| `13-006` | Grouped graphic object tagged on its own | Shape 4 | Yes (2 pairs) |
| `13-007` | More accessible representation not used | Shape 5 | No |
| `13-008` | ActualText missing on Figure consumed primarily as text | Shape 5 | Yes (2 pairs) |
| `14-001` | Headings not tagged | Shape 3 | Yes (3 pairs) |
| `14-004` | Numbered heading tags do not use/map to Arabic numerals | Shape 3 | No |
| `14-005` | 7th-level or higher heading does not use H7+ | Shape 3 | No |
| `15-001` | Row header cell not tagged as header | Shape 3 | Yes (3 pairs) |
| `15-002` | Column header cell not tagged as header | Shape 3 | Yes (3 pairs) |
| `15-004` | Non-tabular content tagged as table | Shape 3 | Yes (2 pairs) |
| `15-005` | Cell's header cannot be unambiguously determined | Shape 4 | No |
| `16-001` | Ordered list missing ListNumbering attribute | Shape 3 | No |
| `16-002` | Ordered list ListNumbering value not an ordered style | Shape 3 | No |
| `16-003` | List content not tagged as list | Shape 3 | Yes (3 pairs) |
| `17-001` | Mathematical expression not tagged as Formula | Shape 3 | Yes (2 pairs) |
| `18-001` | Headers and footers not marked as pagination artifacts | Shape 1 | Yes (2 pairs) |
| `18-002` | Header/footer artifacts lack Header/Footer subtype | Shape 1 | No |
| `19-001` | Footnotes/endnotes not tagged as Note | Shape 3 | Yes (2 pairs) |
| `19-002` | References not tagged as Reference | Shape 3 | Yes (2 pairs) |
| `22-001` | Article threads do not reflect logical reading order | Shape 2 | No |
| `24-001` | Non-interactive form not tagged with PrintFields | Shape 3 | Yes (2 pairs) |
| `28-001` | Annotation not in correct reading order | Shape 2 | Yes (2 pairs) |
| `28-003` | Visual-formatting annotation not tagged by semantic function | Shape 3 | No |
| `28-013` | `IsMap=true` functionality not provided another way | Shape 5 | No |
| `29-001` | Script requires specific timing for individual keystrokes | Shape 6 | No |
| `31-010` | Embedded font not legally embeddable | Not fitting (external legal contract) | No |

Count check: 4 + 3 + 21 + 3 + 12 + 4 + 1 (not fitting) = 48 human-judged conditions. Every condition from `data/conditions.json` with `assessment: "human"` is mapped.
