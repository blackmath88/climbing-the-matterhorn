# PDF Eyes: Can a Model That Looks at the Page Catch Tags That Lie?

## One Page for a Non-Programmer

When a PDF is made accessible for blind and low-vision readers, invisible labels called **tags** tell a screen reader what each piece of the page is: a heading, a list, a table header, a picture description, or decoration to skip. Automated checkers can verify whether tags are technically well-formed, but they cannot see the page. If a heading is quietly tagged as ordinary text, or a warning box is marked as decoration so a screen reader skips it, automated rules stay silent.

In this blind experiment, one multimodal model looked at 76 unique page pictures first (writing down what a human sees on each page without seeing any tags), and then compared those notes against the stripped tag trees of 141 randomly renamed PDFs (65 pairs where one file had a single tagging mistake, plus 11 tricky correct files). Only after all 141 verdicts were locked with a SHA-256 fingerprint was the answer key opened.

### What looking finds that rules cannot

Looking caught **62 of 65** tagging mistakes across the full set, and **27 of 29** mistakes across the 13 conditions that automated rules cannot detect today — with **0 false alarms** on the 11 tricky correct files. Looking reliably caught:

- **Hidden content and noisy decoration (`01-001`, `01-002`, `18-001`):** A boxed admission cutoff or safety warning silently marked as a decorative artifact; a three-dot ornament or page number read aloud as body text; a running header or footer mislabeled as generic layout instead of pagination.
- **Disguised structure (`09-002`, `09-003`, `13-003`, `14-001`, `17-001`):** Section headings styled as headings but tagged as plain paragraphs; a figure caption or mathematical formula tagged as plain text; an office instruction accidentally swallowed inside a block quote or footnote; a verbatim quote mapped to a plain paragraph or code role.
- **Meaning carried only by sight (`04-001`, `13-002`, `13-006`):** Status conveyed solely by green versus burgundy text with no text equivalent; a link whose alternative text overwrites and drops the meaning of a wheelchair-ramp or hearing-loop icon inside it; a single directional arrow broken into two meaningless graphic fragments.
- **Language mismatches (`11-007`):** A French paragraph tagged as English or an English paragraph tagged as German inside a multilingual notice.

### Where looking fails

Looking missed **3 of 65** mistakes and raised **3 false alarms** on the 76 passing files. Each failure exposed a concrete boundary:

1. **You cannot judge what the pipeline strips away (`06-004`, 2 misses):** The preparation script stripped document metadata (including the XMP document title `dc:title`), as instructed. Because the model never saw `dc:title`, it missed both generic-title mistakes. Visual inspection only works if the relevant metadata field is passed alongside the page image.
2. **Ambiguous conventions (`09-001`, 1 miss):** On a fee notice with a footnote, the failing file placed the `<Note>` at the end of the page rather than immediately after the fee line. Because end-of-page footnote placement is a common PDF/UA convention, looking alone did not flag it.
3. **Minimal unlabelled icons (`13-005`, 1 unsure alarm):** On a minimalist schematic map, the model misread a tiny unlabelled symbol as a pump house rather than a ladder (`Leiter`), raising an unsure alarm on accurate alternative text.
4. **Secondary issues outside a single-fault key (`11-007`, 2 alarms):** Both passing bilingual fixtures tagged the foreign-language paragraph with `Lang`, but left the short foreign-language heading (`"English instructions"`, `"Consignes en français"`) untagged. Looking flagged those real omissions, which counted as alarms against a key expecting only the paragraph to be tested.

### What a person must still decide

A model that looks at the page is a strong **triage instrument**, not a conformance authority. A person must still decide:

- **Policy choices where standards allow more than one answer:** For example, whether footnotes should be read inline right after their reference or at the end of the page, and whether short foreign proper names or bilingual subheadings require explicit `Lang` attributes.
- **Domain intent on ambiguous graphics:** Whether a minimal icon represents a ladder, a barrier, or a building, and what level of detail a reader needs in alternative text.
- **Final accessibility sign-off:** This experiment is one trial by one model on clean synthetic single-page notices; it makes **no PDF/UA or Matterhorn conformance claims**.

---

## Experiment Integrity and Honest Disclosure

- **Instrument:** One trial by one model (`Perplexity Computer` / Gemini 4 Neon) that is not independent of its instructions. No other model or paid API was called.
- **Blinding:** `prepare.mjs` ran `twins/generate.mjs` silently at commit `b008822ff6b574c1ac0ba1092ab066441b158540` of [blackmath88/climbing-the-matterhorn](https://github.com/blackmath88/climbing-the-matterhorn), copied all 141 PDFs to seeded random names (`f-001.pdf` through `f-141.pdf`, seed `pdf-eyes-matterhorn-2027`), rendered deduplicated 120 dpi PNGs (`pic-001.png` through `pic-076.png`), and extracted tag trees into `blind/tags/` with IDs, metadata, and author fields stripped.
- **Accidental key exposure:** None. Neither `twins/key.json`, `twins/cases.mjs`, `twins/wave-two.mjs`, `twins/boxes.json`, `twins/README.md`, nor `.blind-map.json` was opened before `answers/` was complete and locked.
- **Lock hash (`answers.sha256`):** `bd3464df63c00247f8dc1e03d056c32dbb636f5ca535c0ff9064a1fc7ccff06a` (verified by `score.mjs` across all 141 files in `answers/`; zero answers were edited after opening the key).
- **No conformance claims:** Results measure detection on one synthetic twin suite, not legal or technical PDF/UA conformance.

---

## Results: The 13 No-Rule Conditions

No automated rule finds these 13 conditions today. Combined score: **27/29 finds** (27 sure, 0 unsure), **2 misses**, **2/34 alarms** (1 sure, 1 unsure), **0 can't tell**.

| Condition | Fail | Pass | Finds (sure) | Finds (unsure) | Misses | Alarms (sure) | Alarms (unsure) | Can't tell | Description |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `01-001` | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | Artifact is tagged as real content |
| `01-002` | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | Real content is marked as artifact |
| `04-001` | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Information is conveyed by contrast, color, format or layout but not reflected in tags |
| `06-004` | 2 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | `dc:title` does not clearly identify the document |
| `09-002` | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Structure elements are nested in a semantically inappropriate manner |
| `09-003` | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Structure type (after role mapping) is not semantically appropriate |
| `11-007` | 2 | 3 | 2 | 0 | 0 | 1 | 1 | 0 | Natural language is not appropriate |
| `13-002` | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Link with meaningful background lacks alt text covering both link and graphic |
| `13-003` | 2 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | A caption is not tagged with a `Caption` tag |
| `13-006` | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | Graphics objects with semantic value only as a group are tagged individually |
| `14-001` | 3 | 4 | 3 | 0 | 0 | 0 | 0 | 0 | Headings are not tagged |
| `17-001` | 2 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | Mathematical expression is not tagged with a `Formula` tag |
| `18-001` | 2 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | Headers and footers are not marked as pagination artifacts |

---

## Overall Score Summary (All 27 Conditions, 141 Files)

- **Finds on 65 failing files:** `62/65` (`62` sure, `0` unsure), `3` misses, `0` can't tell.
- **Alarms on 76 passing files (including 11 controls):** `3/76` (`1` sure, `2` unsure), `0` can't tell, `0/11` alarms on controls.
- Full per-condition breakdown is in `scores.md` and `scores.json`.

### Every Alarm on a Correct File

1. **`f-003`** (`13-005-ladder-free-path-good`, condition `13-005`, pass, `unsure`): Flagged `inaccurate-alt-text` on `<Figure Alt="Die obere Abzweigung führt weiter am Ufer. Der kurze untere Ast endet an einer Leiter.">`. Reason: misread the minimal schematic icon at the end of the lower branch as a pump house rather than a ladder (`Leiter`).
2. **`f-065`** (`11-007-borrow-cart-language-good`, condition `11-007`, pass, `sure`): Flagged `missing-language-attribute` on `<H2> "English instructions"`. Reason: the English heading inside a `fr-CH` document had no `Lang="en"` attribute (only the following `<P>` had `Lang="en-CH"`).
3. **`f-121`** (`11-007-gate-night-language-good`, condition `11-007`, pass, `unsure`): Flagged `missing-language-attribute` on `<H2> "Consignes en français"`. Reason: the French heading inside a `de-CH` document had no `Lang="fr"` attribute (only the following `<P>` had `Lang="fr-CH"`).

### Every Miss on a Failing File

1. **`f-008`** (`06-004-window-return-bad`, condition `06-004`): `dc:title` was generic, but `prepare.mjs` stripped XMP metadata as instructed, so `dc:title` was absent from `blind/tags/f-008.txt`.
2. **`f-058`** (`06-004-paving-shift-bad`, condition `06-004`): Same cause — `dc:title` was stripped from `blind/tags/f-058.txt`.
3. **`f-060`** (`09-001-footnote-bad`, condition `09-001`): `<Note>` was placed after the payment-deadline paragraph rather than immediately after the fee line; judged clean because end-of-page footnote placement is a common convention.

---

## Turning Sight into Tools (Top Five Conditions)

Where looking helped most, a model should never be asked to "audit the whole PDF." Instead, deterministic code isolates the exact candidate, asks the model one tiny visual question, and computes the verdict in code:

1. **Artifact vs. real content and pagination (`01-001`, `01-002`, `18-001` — built below):**
   - **Smallest model question:** *"For this highlighted text block on the page image, is it `real_content`, `decoration`, or `pagination`?"*
   - **Code around it:** Parses PDF content streams and `StructTreeRoot`, records whether each text block is tagged or an artifact (and its `/Type`), and deterministically flags `01-001` (decoration/pagination tagged), `01-002` (real content artifacted), and `18-001` (pagination artifacted as `/Layout` instead of `/Pagination`).
2. **Untagged headings (`14-001`):**
   - **Smallest model question:** *"Does this visually prominent text block introduce a section of the page (`heading`), or is it a standalone emphasized statement (`not_heading`)?"*
   - **Code around it:** Scans font size, weight, and color to select candidate heading-like blocks that are currently tagged as `<P>`/`<Div>`/`<Span>` (after resolving `RoleMap`), asks the model only on those candidates, and emits `14-001` whenever the answer is `heading`.
3. **Color-only information (`04-001`):**
   - **Smallest model question:** *"Does the color of this text convey a status or meaning that is not written in the visible words themselves?"*
   - **Code around it:** Detects non-default `rg`/`RG` text color switches or color legends in the content stream, pairs each colored span with its `/ActualText` and `/Alt` in `StructTreeRoot`, and flags `04-001` whenever the model says `yes` and no text equivalent exists.
4. **Link `/Alt` overwriting a meaningful icon (`13-002`):**
   - **Smallest model question:** *"Does the link's alternative text still convey the meaning of the icon shown inside the link?"*
   - **Code around it:** Finds every `<Link>` element that has both `/Alt` and a descendant `<Figure>`, passes the two strings and a crop of the link to the model, and flags `13-002` whenever the answer is `no`.
5. **Grouped graphic split into separate figures (`13-006`):**
   - **Smallest model question:** *"Do these adjacent graphic boxes form one single symbol or diagram (`single_figure`) or separate independent illustrations (`separate_figures`)?"*
   - **Code around it:** Clusters `<Figure>` elements with adjacent or overlapping bounding boxes (or siblings inside a wrapper with no intervening text), renders one crop per cluster, and flags `13-006` whenever the answer is `single_figure`.

### Running the Built Tool

The built tool (`tool/check-artifact-boundary.mjs`) implements #1 above (`01-001`, `01-002`, and `18-001`). The model's visual answers live in a plain JSON input file (`tool/saved-model-answers.json`, derived directly from `look/`); everything else is deterministic Node.js code with zero external dependencies.

Run it with a single command:

```bash
node tool/check-artifact-boundary.mjs tool/saved-model-answers.json
```

Across all 17 PDFs covering those 9 page pictures, it detects all 8 defects (`3/3` `01-001`, `3/3` `01-002`, `2/2` `18-001`) with `0` false alarms across all 9 passing files (including the bottom-bar control `pic-017`).

---

## Reproducing the Pipeline

```bash
# 1. Generate and blind all 141 PDFs, 76 unique 120 dpi PNGs, and stripped tag trees
node prepare.mjs

# 2. Verify answers.sha256 and score all 141 blind verdicts against key.json
node score.mjs

# 3. Run the sight-to-tool checker from saved visual answers
node tool/check-artifact-boundary.mjs tool/saved-model-answers.json
```
