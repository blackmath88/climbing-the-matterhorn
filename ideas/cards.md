# Idea Cards: Cross-Field Ports for PDF Accessibility Checking and Repair

Total cards: 14 | Distinct source fields: 14 | Cards covering repair: 8 | Zero-AI cards: 7

| ID | Title | Source Field | Mode | Needs AI | Conditions Helped |
|---|---|---|---|---|---|
| CARD-01 | Harris-Matrix Partial-Order Reading-Order Verifier | Archaeology & Stratigraphy | detects | No | 09-001, 22-001, 28-001 |
| CARD-02 | Accounting-Forensics Cross-Field Invariant Auditor | Accounting Forensics & Fraud Detection | detects | No | 01-006, 02-002, 13-001, 13-005, 13-008 ... |
| CARD-03 | Syndrome-Decoded Pixel-Sealed Structural Repairer | Error-Correcting Codes & Forensic Chain of Custody | repairs | No | 01-006, 09-001, 13-001, 15-001, 15-002 ... |
| CARD-04 | Forensic-Stylometry Character N-Gram Language Auditor & Patcher | Forensic Linguistics & Stylometry | both | No | 11-007 |
| CARD-05 | Optical Music Recognition Notation-Graph Graphic Grouper | Optical Music Recognition | both | No | 13-006 |
| CARD-06 | Broadcast Photometric Flash & Timer-AST Safety Gate | Broadcast Television Safety & Real-Time Embedded Systems | detects | No | 03-001, 03-002, 03-003, 05-003, 29-001 |
| CARD-07 | Codicology Paratext-Zone & Running-Chrome Classifier | Codicology & Historical Manuscript Studies | both | No | 01-001, 01-002, 18-001, 18-002 |
| CARD-08 | GPS Map-Matching HMM + Viterbi Sequence Aligner | Geospatial Navigation & GPS Map Matching | both | Yes | 09-001, 22-001, 28-001 |
| CARD-09 | Medical Double-Reading with Cross-View Zoom Abstention (EVADE Port) | Medical Screening & Radiology | detects | Yes | 09-002, 13-002, 13-003, 14-001, 17-001 ... |
| CARD-10 | Translation Quality-Estimation Critical-Omission Scorer for Surrogates | Machine Translation Quality Estimation | detects | Yes | 04-001, 06-004, 08-001, 13-002, 13-005 ... |
| CARD-11 | Inverse-Rendering Verification by Reconstruction (RaV-PDF) | Structural Biology & Inverse Rendering | both | Yes | 01-002, 04-001, 08-001, 15-001, 15-002 ... |
| CARD-12 | Aviation Cockpit Closed-Loop Readback Audit | Aviation Human Factors | detects | Yes | 01-002, 04-001, 06-004, 13-002, 13-008 |
| CARD-13 | Speech Forced-Alignment Visual-to-Tag Diff & Patcher | Phonetics & Speech Forced Alignment | repairs | Yes | 01-001, 01-002, 08-002, 09-001 |
| CARD-14 | Conformal Risk-Controlled Repair Queue with Human-in-the-Loop Diffs | Active Learning & Conformal Risk Control | repairs | Yes | 01-001, 01-002, 01-006, 09-001, 09-002 ... |

## CARD-01: Harris-Matrix Partial-Order Reading-Order Verifier

- **Source field:** Archaeology & Stratigraphy
- **Problem shape:** Shape 2: Linearization of a 2D Spatial Field
- **Mode:** detects | **Needs AI model:** No
- **Conditions helped:** 09-001, 22-001, 28-001
- **Method in source field:** Stratigraphic excavation builds a Harris Matrix—a sparse directed acyclic graph (DAG) of only indisputable physical superposition edges—rather than forcing a single total chronology where two contexts have no direct contact.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Parsed PDF content blocks with page bounding boxes, font sizes/weights, decoded text, and annotation anchors; Actual tagged reading order from StructTreeRoot /K traversal (including /OBJR annotation positions)
  - **Steps:**
    1. Extract only high-confidence directed precedence edges (u -> v): (a) explicit ordinal prefixes in the same visual group (1. -> 2. -> 3., Step 1 -> Step 2), (b) vertically stacked prose blocks inside the same horizontal column band with no intervening rule or column split, (c) a larger/bold section heading immediately above its first body block, (d) an annotation's printed anchor text immediately before the annotation's /OBJR when a subsequent instruction follows.
    2. Leave genuinely ambiguous pairs (sidebars vs main column, table captions above/below, footnotes at page bottom vs inline) unconnected in the DAG.
    3. Check every strict DAG edge (u -> v) against the PDF's actual tagged reading order: if tag_pos(u) > tag_pos(v), emit a violation with the exact offending pair.
    4. If no strict DAG edge is violated and the page contains ambiguous floating regions (sidebar, footnote, caption), emit abstain rather than guessing.
  - **Outputs:** Verdict (pass, fail, or abstain) for 09-001 / 28-001; List of violated strict precedence edges (u -> v) with block coordinates and tag positions
- **Assumption that could break:** Assumes that genuine reading-order defects violate at least one locally unambiguous precedence constraint (ordinal sequence, column flow, heading-to-body, or anchor-to-comment), whereas intentional non-geometric layouts (like numbered cards) carry explicit ordinal cues.
- **What the person still decides:** Whether an ambiguous floating element (sidebar, footnote, caption) should be read inline or at the end of a section, and whether a flagged inversion reflects an unusual editorial convention.
- **Smallest experiment:** Run the DAG verifier blindly on all 141 twins PDFs (50/50 split), measuring 09-001 and 28-001 detections, abstentions on ambiguous layouts, and false alarms on all 76 good twins and hard controls (especially the numbered refund slip).
- **Result that would kill the idea:** False alarm rate > 5% on good twins/hard controls, or fewer than 50% of unambiguous 09-001/28-001 swaps detected on the untouched test half.
- **Novelty and prior art:** Existing PDF reading-order tools (e.g., XY-cut, docling, olmOCR, Liu 2026) predict a single total linear order, which causes false alarms whenever multiple valid orders exist (as seen on the twins baseline: 4 good-twin + 1 control false alarm). Framing reading-order verification as sparse partial-order DAG checking with explicit abstention on incomparable pairs was not found in prior PDF/UA checker literature.

## CARD-02: Accounting-Forensics Cross-Field Invariant Auditor

- **Source field:** Accounting Forensics & Fraud Detection
- **Problem shape:** Shape 3: Categorical Role Typing and Attribute Binding
- **Mode:** detects | **Needs AI model:** No
- **Conditions helped:** 01-006, 02-002, 13-001, 13-005, 13-008, 15-001, 15-002, 15-004, 16-001, 16-002, 16-003, 19-001, 24-001
- **Method in source field:** Ledger reconciliation and fraud auditing verify internal consistency between declared header/classification fields and the empirical distribution of line-item payloads (e.g., checking whether an account's declared type matches its transaction patterns).
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Parsed PDF StructTreeRoot (node roles /S, RoleMap, /A attributes, /Alt, /ActualText, /ID, /K children); Decoded page content stream (text runs with font name/size/position, vector path commands, MCID bindings)
  - **Steps:**
    1. Run orthogonal cross-field invariant checks where declared tag metadata must agree with observed content footprints:
    2. (1) List-Attribute Invariant (01-006, 16-001, 16-002): inside any <L>, compare ListNumbering (/Decimal, /Disc, etc.) against the actual <Lbl> glyph prefixes (digits vs bullets).
    3. (2) Untagged-List Invariant (16-003): detect >= 2 consecutive <P> siblings sharing identical bullet/ordinal prefix patterns and aligned hanging indents.
    4. (3) Table-Header & Layout-Table Invariants (15-001, 15-002, 15-004): inside <Table>, compare bold/shaded typographic weight of row-0 and col-0 cells against <TH>/<TD> roles and /Scope; flag tables whose cells contain multi-sentence prose with no numeric/short-label grid regularity.
    5. (4) Figure/Text-Channel Invariants (13-001, 13-005, 13-008): flag <P> containing vector paths + /Alt (non-Figure graphic); flag <Figure> with descriptive sentence in /ActualText (> 3 words, no glyph-like correspondence) vs missing /ActualText on outlined-letter vector paths.
    6. (5) Structural-Attribute & Role-Map Invariants (02-002, 19-001, 24-001): flag <Div> carrying a note-style /ID, <Form> missing /PrintField, and custom RoleMap entries whose name contradicts their mapped standard type.
  - **Outputs:** Per-condition verdicts (pass, fail, abstain) with exact object number, structure path, and the contradicting attribute vs. content evidence
- **Assumption that could break:** Assumes structural mistagging leaves a measurable discrepancy between the declared tag/attribute and the rendered glyph/vector/typography statistics inside that element. Post-experiment skeptical correction: lexical keyword checks on custom RoleMap names (02-002) and English alt-text wording (13-008) failed on the untouched half (0/2) and do not survive as reliable zero-AI rules; only pure structural-vs-surface invariants (01-006, 13-001, 13-005, 15-001, 15-002, 15-004, 16-003, 19-001, 24-001) generalized cleanly (10/10 untouched). Also, sibling-symmetry table rules miss all-TD tables with zero TH cells.
- **What the person still decides:** Borderline typographic cases (e.g., whether a one-record price table is a real table or whether a stylized logo should use Alt vs ActualText).
- **Smallest experiment:** Implement the cross-field invariant checks in pure Python/Node over the blind twins corpus (50/50 seed split) and measure detection rate and false alarms across all covered conditions and all 11 hard controls.
- **Result that would kill the idea:** More than 2 false alarms across the 76 good twins and hard controls, or < 70% recall on the targeted structural-mismatch conditions on the untouched test half.
- **Novelty and prior art:** Standard validators (veraPDF, PAC, Horn) check PDF/UA syntax rules (e.g., whether a TH has a Scope) but do not cross-check declared attributes against surface glyph/typography payloads (such as ListNumbering /Disc vs literal '1.', '2.' labels, or <Div> retaining a Note ID). Liu (Dec 2026, arXiv:2612.38002) uses geometry to tag untagged PDFs from scratch, not to audit existing tag trees for cross-field contradictions.

## CARD-03: Syndrome-Decoded Pixel-Sealed Structural Repairer

- **Source field:** Error-Correcting Codes & Forensic Chain of Custody
- **Problem shape:** Shape 7: Appearance-Preserving Structural Repair Under Human Governance
- **Mode:** repairs | **Needs AI model:** No
- **Conditions helped:** 01-006, 09-001, 13-001, 15-001, 15-002, 16-003, 19-001, 24-001
- **Method in source field:** Syndrome decoding computes the minimal correction to parity bits without altering the message payload, while forensic chain-of-custody seals an exhibit with a cryptographic hash to prove zero tampering.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Input PDF bytes; Diagnosed structural defect syndromes from CARD-01 / CARD-02 (e.g., untagged list paragraphs, TD row/col header, wrong ListNumbering, P-wrapped vector graphic, Div with note ID, swapped /K siblings)
  - **Steps:**
    1. Render every page of the input PDF to 120 dpi PNG via Poppler (pdftoppm) and record the SHA-256 hash of every page raster (the surface seal).
    2. Compute a minimal structural patch strictly inside indirect PDF objects of StructTreeRoot (/S, /K, /A, /RoleMap, /Alt, /ActualText) and ParentTree—never modifying content-stream paint operators or page geometry.
    3. Apply the patch via a deterministic PDF object rewriter (incremental update or clean xref rebuild) and emit a human-readable structural diff for approval.
    4. Re-render the patched PDF at 120 dpi and assert exact byte-for-byte raster SHA-256 equality with the original surface seal; also verify PDF syntax with qpdf --check. Roll back automatically on any mismatch.
  - **Outputs:** Patched PDF file; Cryptographic pixel-identity receipt (before/after SHA-256 per page); Human-auditable structural diff showing exact object edits
- **Assumption that could break:** Assumes the defect can be repaired purely in the logical structure tree and attribute dictionaries without rewriting content-stream marked-content operators (or, where MCID wrapping is needed, that inserting BDC/EMC markers leaves rendered pixels bit-identical). Post-experiment skeptical correction: StructTreeRoot-only list repair (16-003) assumes list markers and body text already sit in separate MCIDs; single-MCID list paragraphs in real Word/InDesign PDFs require a content-stream BDC/EMC splitter (still verifiable under the 120 dpi pixel-hash seal). All-TD tables without any sibling TH require a stronger header classifier with human confirmation.
- **What the person still decides:** Approving the proposed structural diff before the patched file is finalized, especially for reading-order swaps or semantic role changes where editorial intent could differ.
- **Smallest experiment:** Run the repairer on bad twins for at least 3 structural defect families (e.g., 16-003 untagged lists, 15-001/15-002 missing table headers, 01-006 wrong ListNumbering, 13-001 P-to-Figure, 19-001 Div-to-Note), verifying 100% 120 dpi pixel identity via pdftoppm and structural equivalence with the good twin.
- **Result that would kill the idea:** Any single pixel difference after repair, any qpdf syntax error, or failure to match the good twin's semantic structure on the untouched test half.
- **Novelty and prior art:** Existing PDF repair tools (including the one described in the prompt and interactive tools like PAVE) patch flat metadata (title, language, alt text, heading level) and cannot rewrite tables, lists, or reading order transactionally under an automated pixel-identity seal. Combining syndrome-driven structural tree rewrites with a mandatory 120 dpi raster hash gate turns structural repair into a verifiable transaction.

## CARD-04: Forensic-Stylometry Character N-Gram Language Auditor & Patcher

- **Source field:** Forensic Linguistics & Stylometry
- **Problem shape:** Shape 3: Categorical Role Typing and Attribute Binding
- **Mode:** both | **Needs AI model:** No
- **Conditions helped:** 11-007
- **Method in source field:** Authorship and language attribution uses character n-gram and closed-class function-word log-likelihood ratios with length-calibrated abstention to avoid false attributions on short snippets or borrowed names.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Text content of each PDF structure leaf node plus its effective /Lang attribute (inherited from Catalog or ancestor); Compact offline character-trigram and function-word log-probability tables for target languages (DE, FR, EN)
  - **Steps:**
    1. For each text node, tokenize alphabetic words and strip numbers/punctuation.
    2. If the node has fewer than K=5 alphabetic words (e.g., a single foreign proper name or short label), abstain immediately.
    3. Compute normalized log-likelihood ratio between the best-scoring language and the declared /Lang.
    4. If the ratio exceeds a tuned margin threshold, flag 11-007 and generate the minimal /Lang attribute patch on that structure element.
  - **Outputs:** Verdict (pass, fail, abstain) for 11-007; Detected language code, log-likelihood margin, and proposed /Lang patch
- **Assumption that could break:** Assumes mislabeled passages are at least 5 words long and written in a language covered by the offline n-gram profiles.
- **What the person still decides:** Whether a short bilingual phrase, legal Latin maxim, or proper noun warrants a passage-level /Lang tag.
- **Smallest experiment:** Evaluate on all 141 twins PDFs (including the 11-007 pairs and the hard control with a foreign proper name inside a German sentence).
- **Result that would kill the idea:** Flags the proper-name hard control as a language error, or misses the 11-007 wrong-language passage on the untouched half.
- **Novelty and prior art:** Standard validators (veraPDF, Horn) only check whether a BCP 47 /Lang tag is syntactically present (11-001 to 11-006), never whether the text actually matches the declared language (11-007). Length-gated stylometric likelihood ratios prevent the classic naive-detector failure on foreign proper names.

## CARD-05: Optical Music Recognition Notation-Graph Graphic Grouper

- **Source field:** Optical Music Recognition
- **Problem shape:** Shape 4: Hierarchical Grouping, Containment, and Reference Binding
- **Mode:** both | **Needs AI model:** No
- **Conditions helped:** 13-006
- **Method in source field:** OMR systems such as OMaR (2026) and LAG-based score parsers build a spatial adjacency graph over primitive strokes (noteheads, stems, beams) and apply graph-rewriting rules to a fixpoint to recover composite semantic symbols without a trained neural classifier.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Vector path drawing operators and bounding boxes per MCID on each page; Current <Figure> tags and their child MCIDs
  - **Steps:**
    1. Compute the tight bounding box of every non-text vector graphic MCID (excluding page-wide hairline rules and background fill rectangles).
    2. Construct an undirected adjacency graph where two graphic MCIDs share an edge if their bounding boxes overlap, touch, or lie within a small gap threshold (e.g., <= 12 pt) inside a shared visual frame.
    3. Collapse connected components to a fixpoint to obtain composite diagram regions.
    4. If a single composite component is split across >= 2 distinct <Figure> tags that lack independent captions or distinct spatial separation, flag 13-006 and emit a merge patch combining their MCIDs into one <Figure>.
  - **Outputs:** Verdict (pass, fail, abstain) for 13-006; Proposed merged <Figure> grouping with combined bounding box
- **Assumption that could break:** Assumes parts of one composite diagram are spatially contiguous/clustered, whereas independent figures are separated by clear whitespace or distinct captions.
- **What the person still decides:** Writing or approving the unified /Alt description for the merged <Figure>, and deciding whether tightly packed adjacent icons are one diagram or a legend of separate symbols.
- **Smallest experiment:** Run the spatial adjacency grouper on all twins PDFs containing figures (including 13-006 pairs and decorative-wave / legend controls).
- **Result that would kill the idea:** Incorrectly merges separate icons in a color legend or misses split diagrams in the 13-006 pairs.
- **Novelty and prior art:** Not found in existing PDF/UA validators (which treat each <Figure> tag independently). Porting OMR fixpoint graph rewriting solves the part-whole boundary problem for vector graphics with zero neural inference.

## CARD-06: Broadcast Photometric Flash & Timer-AST Safety Gate

- **Source field:** Broadcast Television Safety & Real-Time Embedded Systems
- **Problem shape:** Shape 6: Dynamic Safety and Timing Bounds
- **Mode:** detects | **Needs AI model:** No
- **Conditions helped:** 03-001, 03-002, 03-003, 05-003, 29-001
- **Method in source field:** Broadcast compliance (ITU-R BT.1702-3 / Harding FPA) measures sliding-window luminance transitions across video frames, while real-time embedded verification statically audits timer APIs and worst-case response deadlines in ASTs.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** PDF embedded multimedia streams (RichMedia/Screen/Movie annotations), JavaScript streams, and page/field /AA action dictionaries
  - **Steps:**
    1. For embedded video/animated media, decode frames to sRGB relative luminance and run ITU-R BT.1702-3: count opposing transitions >= 20 cd/m^2 (darker < 160 cd/m^2) covering > 25% of frame area within any 1-second window (> 3 flashes fails 03-002).
    2. Parse all embedded PDF JavaScript ASTs and action chains: flag app.setTimeOut/setInterval or timestamp deltas inside Keystroke handlers (29-001), rapid OCG/visibility toggle loops (03-001, 03-003), and app.beep() calls not paired with visible text/alert notification (05-003).
    3. If no media, actions, or JS exist in the PDF, emit not_applicable.
  - **Outputs:** Per-condition verdicts for 03-001, 03-002, 03-003, 05-003, 29-001 with exact frame timestamps or JS AST line numbers
- **Assumption that could break:** Assumes scripts are unobfuscated Acrobat JS and media codecs are decodable by standard local tools (e.g., ffmpeg).
- **What the person still decides:** Whether an obfuscated script or complex interactive animation triggers unsafe visual transitions or unfair timing barriers.
- **Smallest experiment:** Build synthetic PDF fixtures with (a) a 5 Hz flashing embedded clip, (b) a Keystroke handler enforcing a 500 ms inter-key timeout, and (c) an unpaired app.beep() call, plus benign controls (2 Hz clip, formatting-only Keystroke handler, beep+alert), and verify 100% separation.
- **Result that would kill the idea:** Fails to distinguish 5 Hz from 2 Hz media or misclassifies standard Acrobat date/number formatting Keystroke scripts as timing-dependent.
- **Novelty and prior art:** Matterhorn marks all 5 conditions as human-only and current PDF checkers (veraPDF, PAC, Horn) simply emit manual-review warnings whenever JS or media exists. Applying ITU-R BT.1702-3 photometric analysis and JS timer-API AST auditing automates the objective core of Checkpoint 03, 05-003, and 29-001.

## CARD-07: Codicology Paratext-Zone & Running-Chrome Classifier

- **Source field:** Codicology & Historical Manuscript Studies
- **Problem shape:** Shape 1: Signal vs. Noise Partitioning
- **Mode:** both | **Needs AI model:** No
- **Conditions helped:** 01-001, 01-002, 18-001, 18-002
- **Method in source field:** Manuscript layout engines (eScriptorium/Kraken, LREC 2026) separate paratext (running headers, folios, catchwords, ornaments) from main text using an explicit paratext ontology combining margin-zone geometry with lexical chrome patterns.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** All painted text runs and vector paths on each page, with bounding boxes, page dimensions, and current tagged-vs-Artifact status (plus Artifact /Type and /Subtype)
  - **Steps:**
    1. Classify every top/bottom margin element (top/bottom 10% strip) and non-text ornament using two independent cues: (a) pagination/chrome signature (matches 'Page X of Y', 'Seite X', isolated folio numeral, decorative wave/divider with zero text and no caption), vs. (b) substantive-content signature (complete sentence with finite verb, deadline/fee/safety instruction, phone/URL).
    2. Flag 01-001 when an unmistakable pagination/ornament element is tagged as real content (<P>/<Figure>).
    3. Flag 01-002 when an unmistakable substantive sentence is marked as Artifact.
    4. Flag 18-001/18-002 when a pagination folio/running header is marked as Layout artifact instead of Pagination (Header/Footer) artifact.
    5. Abstain when a margin element is short and lexically ambiguous (e.g., an unlabeled document code).
  - **Outputs:** Verdicts for 01-001, 01-002, 18-001, 18-002 with proposed Artifact/P reclassification patches
- **Assumption that could break:** Assumes substantive sentences near margins carry lexical/syntactic richness (clauses, verbs, instructions) that distinguishes them from pagination folios and pure ornaments.
- **What the person still decides:** Whether a subtle decorative illustration carries brand/editorial meaning or whether a terse margin reference number is essential content.
- **Smallest experiment:** Test blindly on the twins corpus (01-001, 01-002, 18-001 pairs plus the safety-instruction-near-footer and decorative-wave hard controls).
- **Result that would kill the idea:** Misclassifies the safety-instruction-near-footer control as an artifact or promotes the decorative-wave control to real content.
- **Novelty and prior art:** Current PDF checkers cannot distinguish real content from artifacts (01-001/01-002) and geometry-only header/footer strippers routinely delete substantive footer warnings. Combining margin-zone priors with a codicological paratext vs. discourse-clause classifier specifically protects against the footer-warning failure mode.

## CARD-08: GPS Map-Matching HMM + Viterbi Sequence Aligner

- **Source field:** Geospatial Navigation & GPS Map Matching
- **Problem shape:** Shape 2: Linearization of a 2D Spatial Field
- **Mode:** both | **Needs AI model:** Yes
- **Conditions helped:** 09-001, 22-001, 28-001
- **Method in source field:** Newson & Krumm (2009) map noisy GPS points onto a road network via a Hidden Markov Model whose emissions measure geometric proximity and whose transitions enforce road-network reachability, solved globally by Viterbi decoding.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Page content blocks with 2D coordinates and text; Current tagged reading sequence; Local small language model (or pairwise coherence scorer) for block-to-block discourse transition log-probabilities
  - **Steps:**
    1. Build a sparse directed layout graph over page blocks encoding plausible geometric transitions (down-column, column-top-to-next-column-top, left-to-right across aligned cards).
    2. Score each transition edge (i -> j) by combining geometric transition log-probability with local LM discourse continuity log P(text_j | text_i).
    3. Run Viterbi / maximum-weight Hamiltonian path decoding (exact for <= 20 blocks/page, beam search above) to find the top-2 highest-scoring reading orders.
    4. If the top-1 order beats the PDF's tagged order by more than margin tau (and beats top-2 cleanly), flag 09-001 and emit the minimal /K reordering patch; if top-1 and top-2 are within tau (e.g., ambiguous sidebar), abstain.
  - **Outputs:** Verdict (pass, fail, abstain) for 09-001; Score margin between best order and tagged order, plus proposed /K reordering diff
- **Assumption that could break:** Assumes discourse continuity between consecutive blocks is informative (breaks on disconnected tables of isolated labels or purely visual posters).
- **What the person still decides:** Confirming reordered /K sequences when the score margin is close or when sidebars/footnotes have multiple valid attachment points.
- **Smallest experiment:** Evaluate on all 6 09-001 pairs + numbered-card control using a local small LM for transition scores and comparing top-1 vs top-2 margin calibration.
- **Result that would kill the idea:** Fails to abstain on the ambiguous sidebar/footnote pairs or produces false alarms on the numbered refund slip.
- **Novelty and prior art:** Unlike 'asking one vision model for the reading order' (already known) or pure geometry sorting (which fails on numbered cards), this formulates reading-order verification as HMM/Viterbi map matching combining geometric reachability with linguistic transition probabilities and a top-1 vs top-2 abstention margin.

## CARD-09: Medical Double-Reading with Cross-View Zoom Abstention (EVADE Port)

- **Source field:** Medical Screening & Radiology
- **Problem shape:** Shape 3 & Shape 5: Role Typing and Cross-Channel Parity
- **Mode:** detects | **Needs AI model:** Yes
- **Conditions helped:** 09-002, 13-002, 13-003, 14-001, 17-001, 19-001, 19-002
- **Method in source field:** Radiology screening pairs independent double reading with EVADE (2026): when a VLM is uncertain on a global image, it crops and upscales the diagnostic region of interest and commits only when global and zoomed views agree; otherwise it abstains.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Full-page 150 dpi raster; Candidate tagged element bounding box, current tag role, and text/Alt attributes; Local open-weight VLM (e.g., Qwen2.5-VL-7B or PaddleOCR-VL-1.5)
  - **Steps:**
    1. Pass 1 (Global View): show the full page with a subtle highlight around the target element and ask a specific binary criterion question (e.g., 'Is this highlighted block a section heading introducing subsequent content, or a concluding summary?' for 14-001; 'Does this link background contain an informative graphic cue omitted by its Alt text?' for 13-002).
    2. Pass 2 (Zoomed View): crop and upscale the element + immediate context (20% padding) and ask the same criterion question independently without showing Pass 1's answer.
    3. Gate: commit 'fail' only if both Pass 1 and Pass 2 agree on 'fail' with normalized token probability above threshold tau; if they disagree or either falls below tau, abstain for human review.
  - **Outputs:** Calibrated verdict (pass, fail, abstain) per inspected element; Global and zoomed confidence scores plus cropped visual evidence for human review
- **Assumption that could break:** Assumes the local VLM's errors on global vs. zoomed views are partially decorrelated (breaks if the VLM has a systematic blind spot at both scales).
- **What the person still decides:** Adjudicating every case where global and zoomed views disagree, and approving any semantic tag change.
- **Smallest experiment:** Test on the twins pairs for 14-001 (plus bold-conclusion control), 13-002, and 13-003 (plus unrelated-instruction-below-drawing control) using a local 7B VLM, measuring ECE and false-alarm reduction vs single-view prompting.
- **Result that would kill the idea:** Cross-view gating fails to reduce false alarms on the bold-conclusion and unrelated-instruction hard controls relative to single-view VLM prompting.
- **Novelty and prior art:** Not previously applied to PDF/UA auditing. Directly imports EVADE (Aug 2026, arXiv:2608.18833) to defeat the single-model 'verification mirage' that plagues 'ask a VLM if this is accessible' approaches.

## CARD-10: Translation Quality-Estimation Critical-Omission Scorer for Surrogates

- **Source field:** Machine Translation Quality Estimation
- **Problem shape:** Shape 5: Cross-Channel Information Parity
- **Mode:** detects | **Needs AI model:** Yes
- **Conditions helped:** 04-001, 06-004, 08-001, 13-002, 13-005, 13-008
- **Method in source field:** Reference-free MT Quality Estimation (CometKiwi, WMT 2022–2026) scores adequacy between a source and a target without a gold reference and flags Critical Error Detections (meaning-changing omissions or inversions).
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Visual/primary channel evidence (cropped figure/link/color-coded block, or full first page for dc:title); Secondary textual surrogate (/Alt, /ActualText, dc:title, OCR text layer)
  - **Steps:**
    1. Extract a structured checklist of atomic visual facts from the primary channel (e.g., color-legend mapping + item color, link icon semantics, document title/issuer/topic, or literal outlined characters).
    2. Score each atomic fact against the existing PDF surrogate using a reference-free entailment / QE critical-omission model (entailed / contradicted / omitted).
    3. Flag a defect only when a critical fact (status, action, document identity, or graphic cue) is omitted or contradicted—ignoring stylistic synonyms.
  - **Outputs:** Verdict (pass, fail, abstain) for 04-001, 06-004, 08-001, 13-002, 13-005, 13-008; List of specific omitted/contradicted atomic facts
- **Assumption that could break:** Assumes atomic visual facts can be extracted reliably from the primary channel without hallucinating non-existent details.
- **What the person still decides:** Whether an omitted visual detail is actually essential to the document's purpose, and writing the final replacement text.
- **Smallest experiment:** Run on the twins pairs for 04-001 (color status), 06-004 (dc:title), and 13-002 (link background cue), measuring omission detection vs false alarms on good twins.
- **Result that would kill the idea:** False alarm rate > 10% on good twins due to hallucinated 'missing' visual trivia.
- **Novelty and prior art:** Prior alt-text evaluation papers (e.g., ZHAW Chart Review, Kumar et al. 2025) use reference-based BLEU/METEOR/TER or holistic LLM rubric scores. Importing WMT reference-free Critical Error Detection isolates meaning-changing omissions without needing a gold reference description.

## CARD-11: Inverse-Rendering Verification by Reconstruction (RaV-PDF)

- **Source field:** Structural Biology & Inverse Rendering
- **Problem shape:** Shape 4, Shape 5 & Shape 7: Grouping, Parity, and Repair Verification
- **Mode:** both | **Needs AI model:** Yes
- **Conditions helped:** 01-002, 04-001, 08-001, 15-001, 15-002, 15-004, 16-003
- **Method in source field:** Inspired by inverse folding and RaV-IDP (Apr 2026), an extracted structured representation is reconstructed back into an observable form and compared strictly against the unmodified original source crop (non-circular bootstrap constraint).
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Original PDF page raster (unmodified anchor); PDF StructTreeRoot (or a proposed repaired StructTreeRoot)
  - **Steps:**
    1. Render the StructTreeRoot alone—using only its semantic roles (<H1>-<H6>, <P>, <L>/<LI>, <Table>/<TR>/<TH>/<TD>, <Figure> with /Alt, omitting Artifact content)—into a canonical semantic HTML wireframe and rasterize it.
    2. Compute structural correspondence metrics between the original page and the tag-reconstructed view: (a) text recall (missing words expose 01-002 / 08-001), (b) table grid alignment vs original cell coordinates (exposes 15-004 layout tables and 15-001/15-002 missing headers), (c) list-item alignment (exposes 16-003 flattened lists).
    3. When testing a candidate repair, require that reconstruction fidelity strictly improves while the actual PDF page pixels remain hash-identical.
  - **Outputs:** Per-region reconstruction fidelity score and diff map; Gate decision (accept / escalate to fallback or human) for detection and repair validation
- **Assumption that could break:** Assumes semantic tags correlate with structural layout cues in the rendered page (cannot catch purely non-visual distinctions like Alt vs ActualText when both render as text).
- **What the person still decides:** Resolving regions where low reconstruction fidelity reflects an intentionally artistic layout rather than broken tagging.
- **Smallest experiment:** Build a deterministic HTML wireframe reconstructor for tables and lists and measure Spearman correlation between reconstruction fidelity and good-vs-bad twin status on 15-001, 15-002, 15-004, and 16-003.
- **Result that would kill the idea:** Fidelity score fails to separate good twins from bad twins (AUC < 0.75) on table and list pairs.
- **Novelty and prior art:** RaV-IDP (Apr 2026) introduced reconstruction-as-validation for extracting data *out* of PDFs into RAG pipelines, not for auditing or verifying existing PDF/UA tag trees.

## CARD-12: Aviation Cockpit Closed-Loop Readback Audit

- **Source field:** Aviation Human Factors
- **Problem shape:** Shape 5: Cross-Channel Information Parity
- **Mode:** detects | **Needs AI model:** Yes
- **Conditions helped:** 01-002, 04-001, 06-004, 13-002, 13-008
- **Method in source field:** Air-traffic control readback/hearback requires the receiver (pilot) to state back the actionable clearance received over the voice channel so the sender (controller) can catch any dropped or misheard critical parameter.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Rendered PDF page image (seen ONLY by the Sighted Controller); Linearized screen-reader transcript generated strictly from the PDF tag tree—excluding Artifact content and rendering Figures only via /Alt or /ActualText (seen ONLY by the Blind Reader)
  - **Steps:**
    1. Sighted Controller inspects the page image and writes 3–5 concrete, factual verification questions with exact answers (focusing on statuses, deadlines, colored indicators, figure meanings, and document title).
    2. Blind Reader receives ONLY the tag-tree transcript (zero pixels) and answers each question, explicitly saying 'NOT IN TRANSCRIPT' when missing.
    3. Deterministic/LLM comparator checks each Blind Reader answer against the Sighted Controller answer; any 'NOT IN TRANSCRIPT' or factual contradiction pinpoints a real accessibility information-loss failure.
  - **Outputs:** Verdict (pass, fail, abstain) with the exact question-answer mismatch proving what a non-visual reader loses
- **Assumption that could break:** Assumes the Sighted Controller asks questions about genuinely essential facts rather than decorative trivia, and that the Blind Reader does not guess answers from world knowledge.
- **What the person still decides:** Confirming whether a missed fact is material to the document's communicative intent and authoring the missing text/tag.
- **Smallest experiment:** Single uncontrolled blind trial (or local-model trial) on 01-002, 04-001, 06-004, 13-002, and 13-008 twins, recording Sighted questions and Blind answers before opening the key.
- **Result that would kill the idea:** Blind Reader fails > 10% of questions on good twins (noisy question generation) or guesses the right answer on bad twins from context despite missing tags.
- **Novelty and prior art:** Unlike 'asking a model is this accessible?' (which sees everything at once and hallucinates), strict information asymmetry between a pixel-only Controller and a tag-transcript-only Reader operationally measures real information loss.

## CARD-13: Speech Forced-Alignment Visual-to-Tag Diff & Patcher

- **Source field:** Phonetics & Speech Forced Alignment
- **Problem shape:** Shape 1 & Shape 2: Signal/Noise Partitioning and Sequence Recovery
- **Mode:** repairs | **Needs AI model:** Yes
- **Conditions helped:** 01-001, 01-002, 08-002, 09-001
- **Method in source field:** Forced aligners (Montreal Forced Aligner 3.0, 2026) compute a monotonic minimum-cost alignment between an acoustic signal and a transcript, exposing exact insertions, deletions, and boundary shifts.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** PDF page raster; PDF tagged content sequence (text + roles in StructTreeRoot order); Compact local document parser (e.g., PaddleOCR-VL-1.5 0.9B or Granite-Docling 258M)
  - **Steps:**
    1. Run the local document parser on the page raster to produce an independent visual sequence of text spans with semantic roles (excluding running headers/footers).
    2. Run a modified Levenshtein / DTW forced alignment (allowing match, insert, delete, and block-transposition moves) between the visual sequence and the PDF's tagged sequence.
    3. Emit exact edit operations: visual-only spans -> candidate 01-002/08-002 (missing from tags); tag-only spans -> candidate 01-001 (artifact promoted to tags); crossing transposition edges -> candidate 09-001 (reading-order swap).
    4. Feed high-confidence edit operations into CARD-03's pixel-sealed structural patcher.
  - **Outputs:** Aligned diff table (matched, inserted, deleted, transposed spans); Candidate structural repair operations for 01-001, 01-002, 08-002, 09-001
- **Assumption that could break:** Assumes the local document parser's visual linearization is more accurate than the PDF's existing tags and does not systematically drop legitimate footer warnings.
- **What the person still decides:** Reviewing any inserted, demoted, or transposed spans before applying the patch.
- **Smallest experiment:** Run PaddleOCR-VL-1.5 + forced alignment on a 50/50 split of 01-001, 01-002, and 09-001 twins and compare false-alarm rate against raw single-model order prediction.
- **Result that would kill the idea:** Parser's own reading-order/header-stripping errors introduce more false alarms on good twins than defects caught on bad twins.
- **Novelty and prior art:** Existing 2025–2026 document VLMs (olmOCR, PaddleOCR-VL, Granite-Docling) output fresh Markdown/JSON and discard the PDF's existing tag tree. Using forced alignment to diff their output against an existing PDF tag tree turns them into surgical tag-tree auditors and patch generators.

## CARD-14: Conformal Risk-Controlled Repair Queue with Human-in-the-Loop Diffs

- **Source field:** Active Learning & Conformal Risk Control
- **Problem shape:** Shape 7: Appearance-Preserving Structural Repair Under Human Governance
- **Mode:** repairs | **Needs AI model:** Yes
- **Conditions helped:** 01-001, 01-002, 01-006, 09-001, 09-002, 11-007, 13-001, 14-001, 15-001, 15-002, 15-004, 16-003, 19-001, 24-001, 28-001
- **Method in source field:** Split-conformal risk control (IntroConformal, Sep 2026; Learn-Then-Test, Angelopoulos et al. 2025) calibrates decision thresholds on a held-out calibration set to guarantee a finite-sample bound on selective error rate while abstaining on uncertain cases.
- **Translation (inputs, steps, outputs):**
  - **Inputs:** Per-element defect/repair hypotheses with scalar confidence scores from any detector (CARD-01 through CARD-13); Labeled held-out calibration split of documents (e.g., 50% tuning half); Target maximum false-alarm / bad-repair risk alpha (e.g., 0.05)
  - **Steps:**
    1. Compute nonconformity scores on the calibration split per condition family (avoiding pure marginal pooling that can hide tail-class collapse, per Sharma & Dutta, ECCV 2026).
    2. Solve for the conformal threshold lambda_hat(alpha) for each condition family such that empirical risk on accepted predictions is <= alpha.
    3. At inference time, route each candidate repair into three buckets: (1) High-confidence (>= lambda_hat) -> pre-staged pixel-sealed patch ready for batch human sign-off; (2) Uncertain band -> explicit human decision card showing both options; (3) Below floor -> suppress.
  - **Outputs:** Three-tier triage queue (auto-staged diff, human-arbitration card, suppressed) with empirical risk guarantee on exchangeable data
- **Assumption that could break:** Assumes deployment documents are roughly exchangeable with the calibration split; under severe layout shift, per-class coverage can degrade and requires periodic recalibration.
- **What the person still decides:** Setting the acceptable risk budget alpha, signing off on staged structural diffs, and resolving every uncertain-band card.
- **Smallest experiment:** Calibrate per-family thresholds on the 50% tuning half of the twins corpus at alpha = 0.05, then measure actual false-alarm rate and abstention coverage on the untouched 50% test half.
- **Result that would kill the idea:** Empirical false-alarm rate on the untouched test half exceeds 2*alpha, or abstention rate exceeds 80% on unambiguous defects.
- **Novelty and prior art:** Current accessibility agents (e.g., Agentic Web Accessibility Auditing, Sep 2026: 86% recall but 56% precision) flood auditors with false alarms. Wrapping PDF repair detectors in class-stratified conformal risk control directly bounds false-repair risk while preserving human governance.
