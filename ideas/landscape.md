# Cross-Field Methods and 2025–2026 AI Capabilities

This document records Stage 2 (searching outside software testing for fields that solve the same problem shapes) and Stage 3 (what 2025–2026 AI makes practical, with explicit opened vs. summary-only provenance).

## Stage 2: Cross-Field Solutions by Problem Shape

Each shape from `shapes.md` maps to at least three fields outside software testing that solve the same structure in production.

### Shape 1: Signal vs. Noise Partitioning (`01-001`, `01-002`, `18-001`, `18-002`)

1. **Optical Music Recognition (OMR) — Staff-Line Separation via Line Adjacency Graphs and Filament Filtering** ([Calvo-Zaragoza et al., 2020](https://arxiv.org/html/2006.07885); [Dalitz / Cardoso stable-paths](https://link.springer.com/article/10.1007/s13735-012-0004-6)).
   - *Why it works:* Music scores mix structural scaffolding (staff lines) with content (notes) in the same ink layer. Modeling pixel runs as a Line Adjacency Graph and removing only long, periodic, low-curvature filaments preserves overlapping noteheads while stripping scaffolding.
   - *Key assumption:* Scaffolding obeys strict geometric regularity (aspect ratio, periodicity, margin-to-margin continuity) that content violates.

2. **Codicology and Historical Manuscript Analysis — Paratext vs. Main-Text Region Segmentation** ([eScriptorium / Kraken](https://escriptorium.eu/transcribe/); [LREC 2026 human-in-the-loop manuscript transcription](https://aclanthology.org/2026.lrec-1.559.pdf)).
   - *Why it works:* Medieval and early-printed pages contain running heads, catchwords, page numbers, marginalia, and main prose. Combining baseline geometry with an explicit paratext ontology (header, footer, catchword, marginalia) separates navigational chrome from substantive text.
   - *Key assumption:* Paratextual zones have distinct positional and lexical conventions (e.g., "Page X of Y", running titles, folio numbers) compared to body prose.

3. **Remote Sensing and Radar Clutter Rejection — Cross-Frame Background Subtraction & Morphological Filtering** (standard constant-false-alarm-rate and multi-frame background modeling).
   - *Why it works:* Static ground clutter repeats identically across sweeps/frames while targets move or vary. Comparing repeated coordinates across pages (or against a structural background prior) isolates static chrome from variable content.
   - *Key assumption:* Multi-page repetition exists; on single-page documents, positional and lexical priors must substitute for cross-page invariance.

### Shape 2: Linearization of a 2D Spatial Field (`09-001`, `22-001`, `28-001`)

1. **GPS Map Matching — Hidden Markov Model (HMM) + Viterbi Decoding with Topological Reachability** ([Newson & Krumm, ACM SIGSPATIAL 2009](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/12/map-matching-ACM-GIS-camera-ready.pdf); [Eddy online Viterbi](https://dl.acm.org/doi/10.1145/2666310.2666383)).
   - *Why it works:* Raw GPS points jump across adjacent streets if matched by Euclidean distance alone. An HMM combines emission likelihood (local spatial fit) with transition likelihood (topological continuity along the road graph), finding the globally optimal path via Viterbi.
   - *Key assumption:* True trajectories favor smooth transitions along a sparse connectivity graph (columns, numbered sequences, discourse continuity) rather than arbitrary long-range jumps.

2. **Speech Forced Alignment — Monotonic Sequence Alignment (GMM-HMM / Dynamic Time Warping)** ([Montreal Forced Aligner 3.0, 2026](https://arxiv.org/html/2606.18466); [McAuliffe et al., Interspeech 2017](https://montreal-forced-aligner.readthedocs.io/en/v3.4.2/user_guide/index.html)).
   - *Why it works:* Given an audio stream and an orthographic transcript, forced alignment finds the minimum-cost monotonic alignment between two sequences and immediately exposes insertions, deletions, or swaps where alignment cost spikes.
   - *Key assumption:* A second independent ordering (e.g., visual/content-stream flow or linguistic coherence model) exists to align against the proposed tag sequence.

3. **Archaeology and Stratigraphy — Harris Matrix Partial-Order Verification** (topological precedence graphs of excavated contexts).
   - *Why it works:* Rather than forcing one brittle total order when two side-contexts (like a sidebar or footnote) have legitimately ambiguous attachment points, a Harris Matrix models only *strict* precedence edges (DAG) and tests whether a proposed linear order is a valid topological sort—abstaining on incomparable pairs.
   - *Key assumption:* Most reading-order errors violate an unambiguous partial-order constraint (e.g., heading before its body, step 1 before step 2, anchor before its attached comment), whereas genuinely ambiguous elements remain unordered in the DAG.

### Shape 3: Categorical Role Typing and Attribute Binding (`01-006`, `02-002`, `08-002`, `09-003`, `11-007`, `13-001`, `13-003`, `14-001`, `14-004`, `14-005`, `15-001`, `15-002`, `15-004`, `16-001`–`16-003`, `17-001`, `19-001`, `19-002`, `24-001`, `28-003`)

1. **Forensic Linguistics and Stylometry — Character N-Gram & Function-Word Discriminators** (statistical authorship and language identification over short spans).
   - *Why it works:* Short passages carry strong character trigram, diacritic, and function-word signatures that separate German, French, and English reliably while ignoring isolated proper names when length-gated.
   - *Key assumption:* The span contains enough tokens above a minimum length threshold to distinguish a true language switch from a borrowed proper noun.

2. **Medical Screening — Independent Double Reading with Arbitrated Abstention** (standard breast-screening protocol; Dawid-Skene latent-class aggregation and selective deferral, see [EVADE, 2026](https://ar5iv.labs.arxiv.org/html/2608.18833)).
   - *Why it works:* Two readers with different error modes (e.g., a fast geometric/typographic classifier vs. a lexical/structural classifier) agree on clear cases and disagree on boundary cases (like a bold conclusion vs. a heading). Disagreement triggers explicit abstention and human arbitration rather than silent error.
   - *Key assumption:* The two readers' errors are not perfectly correlated.

3. **Fraud Detection and Accounting Forensics — Cross-Field Consistency Invariants (Benford / Ledger Reconciliation)** (checking whether declared metadata attributes match empirical content distributions).
   - *Why it works:* Fraudulent or corrupted records often preserve syntactic validity while breaking internal consistency between a header/attribute and its payload (e.g., a list declaring `ListNumbering /Disc` whose visible labels are `1.`, `2.`, `3.`, or a `Table` whose rows have wildly varying column structures and narrative prose).
   - *Key assumption:* Declared structural attributes (`ListNumbering`, `Scope`, `RoleMap`, `PrintField`, `Lang`) leave observable statistical footprints in the rendered content.

### Shape 4: Hierarchical Grouping, Containment, and Reference Binding (`09-002`, `13-006`, `15-005`)

1. **Optical Music Recognition — Spatial Notation Graph Rewriting to Fixpoint** ([OMaR, 2026](https://github.com/KadirKess/OMaR); [IJDAR image-to-graph OMR, 2022](https://link.springer.com/article/10.1007/s10032-022-00417-4)).
   - *Why it works:* Atomic ink primitives (noteheads, stems, beams, flags) have no meaning alone. Building a spatial adjacency graph and applying local graph-rewriting rules collapses connected visual primitives into composite semantic objects (`NOTE`, `BEAMED_GROUP`) without a neural classifier.
   - *Key assumption:* Primitives that form one composite graphic (`13-006`) share tight spatial proximity, overlapping/touching bounding boxes, or a shared visual frame, unlike distinct standalone icons.

2. **Database Relational Schema Inference — Functional Dependency and Bipartite Header Ownership** (inferring primary keys and grid dependencies in spreadsheets/tables).
   - *Why it works:* In a well-formed table, every data cell maps uniquely to a tuple of (row header, column header) along orthogonal grid axes. Checking uniqueness of header projection paths directly detects ambiguous ownership (`15-005`) and missing row/column headers (`15-001`, `15-002`).
   - *Key assumption:* True tables exhibit axis-aligned grid geometry with distinct header vs. data value distributions (types, typography, repetition).

3. **Psychophysics and Gestalt Vision — Enclosure, Indentation, and Proximity Grouping** (computational Gestalt laws for figure-ground and container boundaries).
   - *Why it works:* Human readers parse parent-child boundaries (where a block quotation or footnote ends, `09-002`) from sharp discontinuities in left margin, font size, vertical whitespace, or enclosing rules. A child tagged inside a container whose geometry matches outer body prose signals a nesting breach.
   - *Key assumption:* Container scope in printed layout is signalled by at least one visual boundary cue (indent, border, size shift, or vertical gap).

### Shape 5: Cross-Channel Information Parity (`04-001`, `05-001`–`05-003`, `06-004`, `08-001`, `12-001`, `13-002`, `13-005`, `13-007`, `13-008`, `28-013`)

1. **Machine Translation Quality Estimation (QE) — Reference-Free Adequacy Scoring** ([CometKiwi, Rei et al., WMT 2022/2023](https://arxiv.org/html/2209.06243v1); [WMT26 QE findings](https://aclanthology.org/2026.wmt-main.49.pdf)).
   - *Why it works:* When no gold translation exists, QE scores whether a target string preserves all critical information from the source string and flags critical omissions (Critical Error Detection).
   - *Key assumption:* Cross-modal embeddings or structured visual-to-text propositions can stand in for the "source" channel when comparing against `Alt`, `ActualText`, `dc:title`, or transcripts.

2. **Protein Structure Confidence & Inverse Folding — Verification by Reconstruction** ([RaV-IDP, Apr 2026](https://arxiv.org/pdf/2604.23644v1)).
   - *Why it works:* Rather than trusting an extractor's internal probability, reconstruct the observable input from the structured representation and measure fidelity against the unmodified source. If the tag/surrogate cannot reconstruct key visual distinctions (e.g., color-coded legend states in `04-001`, or outlined letters in `13-008`), information was lost.
   - *Key assumption:* Reconstruction is anchored strictly to the original unmodified source (breaking circularity).

3. **Aviation Cockpits — Closed-Loop Readback / Hearback Verification** (pilot reads back clearance; controller verifies exact match of critical parameters).
   - *Why it works:* Instead of asking "is this clearance good?", the receiver states what action/fact they extracted from the surrogate channel alone, and the sender checks whether any safety-critical parameter (status, deadline, symbol meaning, document identity) was dropped.
   - *Key assumption:* Critical distinctions can be itemized into discrete checkable propositions (e.g., "which items are green vs. red?", "what is the document's subject?").

### Shape 6: Dynamic Safety and Timing Bounds (`03-001`–`03-003`, `29-001`)

1. **Broadcast Television Safety — Photometric Flash Signal Processing (ITU-R BT.1702-3 / Harding FPA)** ([ITU-R BT.1702-3, Nov 2023](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1702-3-202311-I!!PDF-E.pdf); [WCAG 2.3.1 Understanding](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold)).
   - *Why it works:* Converts embedded video/animation frames to relative luminance, computes frame-to-frame opposing luminance transitions (>= 20 cd/m² with darker < 160 cd/m²) over > 25% of screen area, and counts flashes per sliding 1-second window (> 3 Hz fails).
   - *Key assumption:* Multimedia or animated actions can be decoded or rendered to a timed frame sequence.

2. **Real-Time Embedded Systems — Static Worst-Case Execution / Timeout AST Auditing** (control-flow and timer-API analysis).
   - *Why it works:* Detects `app.setTimeOut`, `app.setInterval`, `Date.now()` deltas inside keystroke handlers (`Keystroke` / `AA` triggers) and `app.beep()` calls without paired text/alert output (`05-003`, `29-001`).
   - *Key assumption:* PDF JavaScript uses the documented Acrobat JS API rather than obfuscated external runtimes.

3. **Clinical Audiology / Broadcast Captioning — Audio-Track Presence & Transcript Alignment Check** (demuxing embedded media streams and checking for synchronized text tracks or adjacent transcript text).
   - *Why it works:* Verifies whether a media/sound annotation actually carries a non-silent audio track and, if so, checks whether a corresponding transcript exists in the structure tree (`05-001`, `05-002`).
   - *Key assumption:* Transcripts are present inside the PDF or referenced attachment rather than hosted at an unlinked external URL.

### Shape 7: Appearance-Preserving Structural Repair Under Human Governance

1. **Error-Correcting Codes — Syndrome Decoding & Parity-Preserving Patching** (minimal-distance correction that zeroes out syndrome bits while leaving message payload intact).
   - *Why it works:* Separates the immutable payload (drawing operators / rendered pixels) from the parity/structure layer (StructTreeRoot, ParentTree, RoleMap, Attributes). A repair computes the minimal structural edit that zeroes the defect syndrome, then verifies zero pixel drift and zero new machine-validator errors.
   - *Key assumption:* PDF structure tags can be rewritten (reordering `/K` arrays, changing `/S` roles, adding `/A` attribute dictionaries, wrapping MCIDs) without touching content-stream geometry operators.

2. **Court Evidence and Forensic Chain of Custody — Cryptographic Surface Seal + Minimal Human-Auditable Diff** (sealing the visual exhibit with a hash while annotating only the minimal disputed decision).
   - *Why it works:* Computing a 120 dpi raster SHA-256 before and after every structural repair proves mathematically that the page appearance did not change by a single pixel, turning repair from a risky rewrite into a verifiable, reversible transaction.
   - *Key assumption:* A deterministic local renderer (`pdftoppm` / Poppler) produces reproducible rasters for pixel-identity verification.

3. **Active Learning and Conformal Triage — Uncertainty-Gated Auto-Patch vs. Human Queue** ([IntroConformal, Sep 2026](https://arxiv.org/html/2609.01375); [EVADE, Aug 2026](https://ar5iv.labs.arxiv.org/html/2608.18833)).
   - *Why it works:* Only repairs whose calibrated confidence exceeds a conformal risk threshold are proposed for one-click approval; ambiguous cases (e.g., sidebar reading order or borderline bold headings) are routed explicitly to a human decision prompt with both options shown.
   - *Key assumption:* Calibration sets are exchangeable with deployment documents (note: [Sharma & Dutta, ECCV 2026 UNCV](https://arxiv.org/abs/2608.19376v1) warn that marginal conformal coverage can hide tail-class collapse under distribution shift).

---

## Stage 3: What AI Can Do Now (2025–2026 Evidence Audit)

Every source below is explicitly marked **Opened** (full text fetched and read directly in this session) or **Summary only** (known only from search snippets/abstracts).

| Area | Source & Date | Provenance | What It Makes Possible | What Was Missing Before | Cost & Licence | Local Runnable? | Where It Still Fails |
|---|---|---|---|---|---|---|---|
| **Compact Local Document VLMs** | [PaddleOCR-VL-1.5](https://arxiv.org/html/2601.21957v1) (29 Jan 2026) | **Opened** | 0.9B VLM + PP-DocLayoutV3 predicts multi-point polygons and pairwise anti-symmetric reading-order voting (`94.5%` on OmniDocBench v1.5, `92.05%` on distorted Real5-OmniDocBench), outperforming 235B general VLMs. | Compact models (<1B) previously broke on skewed/warped pages and needed brittle heuristic reading-order post-processors. | Open weights & code (Apache-2.0 via PaddlePaddle/PaddleOCR); zero API cost locally. | Yes (0.9B parameters; GPU fast, CPU feasible via ONNX/PP-StructureV3). | Outputs Markdown/JSON rather than editing native PDF StructTreeRoot; does not audit existing PDF tags against pixels. |
| **Open-Weight PDF Linearization + Unit-Test RL** | [olmOCR](https://arxiv.org/html/2502.18443v2) (18 Jun 2025) & [olmOCR 2](https://arxiv.org/pdf/2510.19817) (Oct 2025) | **Opened** (olmOCR v2); **Summary only** (olmOCR 2) | Fine-tuned 7B VLM converts PDFs to linearized text with document-anchoring (raster + text boxes) at `$176` per million pages vs. `$6,240` for GPT-4o; olmOCR 2 adds RLVR with binary unit-test rewards. | Proprietary VLMs were 35x too expensive and could not process confidential local PDFs; evaluation relied on fuzzy string metrics instead of binary unit tests. | Apache-2.0 (model, code, data, olmOCR-Bench); ~$0.00018/page on self-hosted GPU. | Yes (7B FP8 on local GPU via vLLM/SGLang). | Trained for plain-text linearization, not PDF/UA tag-tree auditing or pixel-preserving tag repair; English-skewed in v1. |
| **Ultra-Small Document Conversion Models** | [IBM Granite-Docling-258M / V2](https://www.ibm.com/new/announcements/granite-docling-end-to-end-document-conversion) (Sep 2025 – Nov 2026) | **Summary only** | 258M–500M parameter VLM converts page images to structured DocTags/DocLang locally, including Apple Silicon MLX builds. | Sub-500M models could not emit structured layout/table markup reliably. | Apache-2.0 (Granite-Docling); free locally. | Yes (CPU / Apple Silicon / small GPU). | Non-English languages (other than experimental CJK/Arabic) lag; emits DocTags, not verified PDF/UA repairs. |
| **Geometry-First CPU Tagging Baseline** | [Pareto-Efficient PDF Accessibility (Liu, Stanford)](https://arxiv.org/pdf/2612.38002v1) (22 Dec 2026) | **Opened** | Pure CPU geometry-based Rust tagger writes tags directly into PDFs in `0.006 s/page` (`$0.0026 / 1,000 pages`), scoring `93.1` vs. `98.5` for top VLMs (34,000x cheaper). | Prior work assumed VLM/deep-learning parsers were mandatory for high-accuracy PDF tagging, ignoring geometry-only Pareto frontiers. | Research preprint (code/licence not yet verified from opened excerpt). | Yes (CPU-only, milliseconds per page). | Drops to `88.3` on external real government PDFs, primarily due to complex tables; still needs human review for tables and semantics. |
| **Conformal Risk Control & Introspective Abstention** | [IntroConformal](https://arxiv.org/html/2609.01375) (01 Sep 2026) | **Opened** | Training-free Conformal Risk Control bounds non-factual VLM claims using internal verification-probability logits (`S_prob`) without external verifier models. | Prior abstention relied on uncalibrated verbalized confidence or brittle external CLIP verifiers. | Open research code (GitHub); zero extra model cost beyond 1 forward pass. | Yes (runs on any open-weight VLM exposing logits). | Requires an exchangeable calibration split; [Sharma & Dutta (Aug 2026, Summary only)](https://arxiv.org/abs/2608.19376v1) show marginal coverage can hide tail-class collapse under shift. |
| **Cross-View Verification & Abstention** | [EVADE](https://ar5iv.labs.arxiv.org/html/2608.18833) (Aug 2026) | **Opened** | Inference-only loop: when uncertain, VLM crops and zooms the diagnostic region and commits only if global + zoomed views agree; reduces ECE up to `45%` on Qwen2.5-VL-7B without training. | Text-only self-verification suffers from a "verification mirage" (lazy verifier rubber-stamping its own errors) and CoT can worsen visual grounding. | Open method, works on Apache-2.0 Qwen2.5-VL-7B; 2–3x inference passes only on uncertain cases. | Yes (7B VLM locally). | A 7B VLM still cannot reliably revise a wrong answer from zoom alone; gains come from abstaining on disagreement, not fixing the answer. |
| **Variational Bayesian Selective Prediction** | [Variational VQA (VarVQA)](https://arxiv.org/html/2505.09591) (v3, 13 Apr 2026) | **Opened** | IVON variational training gives multimodal transformers calibrated posterior variance for selective abstention at low error tolerances (`<= 1%`), beating AdamW and MC Dropout. | Variational Bayes previously failed to scale to large multimodal transformers. | Research method (open paper/OpenReview). | Yes, once trained with IVON. | Requires retraining/fine-tuning with IVON rather than wrapping a frozen model. |
| **Verification by Reconstruction** | [RaV-IDP](https://arxiv.org/pdf/2604.23644v1) (Apr 2026) | **Opened** | Renders extracted tables/text/figures back to comparable form and scores fidelity against the unmodified original pixel crop (Spearman `rho = 0.877` on native PDFs), routing only low-fidelity regions to a VLM fallback. | Document pipelines had no label-free way to tell whether extraction matched the page; model logprobs measured inference certainty, not document faithfulness. | Open code on GitHub; local reconstruction + optional VLM fallback only on failed gates. | Partially (reconstructor & comparator are local; paper used GPT-4.1 fallback, replaceable by local VLM). | Gate-only without fallback drops recall sharply; pixel comparison works for tables/text geometry but cannot verify purely semantic distinctions (like `Alt` vs `ActualText`). |
| **Criterion-Specific Auditing Agents** | [Agentic Web Accessibility Auditing](https://arxiv.org/html/2609.09379) (10 Sep 2026) | **Opened** | Assigns one tool-using worker agent per accessibility criterion; recovers `86%` of reported positives (vs. `36%` for axe-core and `67%` for uncued VLM) with inspectable execution evidence. | Monolithic "is this accessible?" prompts miss criterion-specific evidence and cannot operate controls or inspect targeted properties. | Open framework (research); API cost scales with number of criteria/agents. | Depends on backing model (tested with frontier VLMs). | Precision is only `56%` (many false alarms / unmatched reports), proving that raw agent recall still needs strict calibration and abstention. |
| **PDF Accessibility Evaluation Benchmarks** | [Kumar, Padath & Wang (ASSETS 2025)](https://arxiv.org/html/2509.18965) (Sep 2025) & [iTagPDF (CHI 2026)](https://dl.acm.org/doi/10.1145/3772318.3790289) (2026) | **Summary only** | Introduces 4-class evaluation (`Passed`, `Failed`, `Not Present`, `Cannot Tell`) showing LLMs hallucinate when tag info is withheld; iTagPDF redefines tagging metrics to account for multiple valid interpretations. | Earlier PDF accessibility papers only ran rule-based Adobe/PAC presence checks and ignored semantic correctness or "Cannot Tell" abstention. | Academic benchmarks. | Evaluation methodology (local). | Shows LLMs still hallucinate in `Cannot Tell` conditions and struggle with alt-text quality evaluation. |
