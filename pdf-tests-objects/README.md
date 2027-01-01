# PDF test objects: annotations, media, scripts, file features

Self-contained generator for synthetic test PDFs covering 38 failure conditions of the
Matterhorn Protocol 1.1 (PDF Association) that the `twins/` corpus does not cover:
object-level defects in annotations, media, scripts and file features.

Status: work in progress. Wave 1 (3 conditions, 13 files) is complete and verified; the
remaining conditions land in table order over the next waves. See `REVIEW.md` for the
skeptical pass over each finished wave.

The corpus never copies protocol text or fixtures from other test suites. Every notice,
place and name is invented. Every case states its interpretation in `key.json`.

## Run offline

```sh
node pdf-tests-objects/generate.mjs out        # writes the PDFs and key.json into out/
node --test pdf-tests-objects/tests/           # internal verification suite
PDFTESTS_EXTERNAL_QA=1 node --test pdf-tests-objects/tests/   # plus qpdf --check on every file
node pdf-tests-objects/tests/external-qa.mjs out              # qpdf report + pixel-pair report
node pdf-tests-objects/tests/external-qa.mjs out --write-manifest
```

Node 24 is the target runtime (developed and verified on Node 20.20.2 in the sandbox —
the APIs used are present in both). No dependencies, no network. Two runs produce
byte-identical files; the first test proves it in a fresh temporary directory.

The generator imports nothing from outside this folder except the bundled fonts and the
color/page constants of `../twins/`: `twins/NoticeLab-*.ttf` is read for the embedded font
subsets. No file outside `pdf-tests-objects/` is written; the 141 existing twins PDFs are
untouched and stay byte-identical.

## Conditions covered so far (wave 1)

All wording below is mine, not the protocol's.

| id | Files | What is examined |
|---|---|---|
| 28-002 | 4 | A visible note annotation (not Widget/Popup/Link) must hang inside an `Annot` structure element. Fails: OBJR inside a `P` element; no OBJR anywhere. Passes: wrapper role `Annot`; an untagged `Popup`, which the condition excludes by name (control). |
| 28-004 | 5 | A note-type annotation needs a description: `Contents` on the annotation or `Alt` on the enclosing structure element. Fails: neither present; `Contents` present but empty (flagged ambiguous — see below). Passes: `Contents`, `Alt` only, and a control whose rectangle lies outside the crop box, which the condition spares by its own wording. |
| 28-016 | 4 | The file specification of a file attachment annotation must carry both `F` and `UF`. Fails: only `F`; only `UF`. Passes: both equal; both deliberately different (control — the rule asks for both keys, not for equality). The two fails also trigger 21-001; this is declared in `alsoTriggers`. |

### Where the cue and the protocol diverged

- The brief's cue for 28-002 said "annotation in the wrong element". The protocol text (as
  rendered by the PDF Association's own Tagged PDF School, from the 1.1 document) exempts
  exactly Widget, Popup and Link annotations from the `Annot`-nesting requirement and says
  nothing about PrinterMark annotations here; some secondary write-ups of an earlier draft
  add PrinterMark to the exemption list. The corpus follows the 1.1 wording: the
  PrinterMark question is tested under 28-017/28-018 instead, where the protocol is
  explicit, and the 28-002 cases avoid asserting anything about PrinterMark.
- The brief's cue for 28-016 said "file attachment". The failure is defined as not
  conforming to PDF/UA-1 clause 7.11, which is exactly the `F`+`UF` requirement tested by
  21-001. The files therefore carry `alsoTriggers` instead of pretending independence.

## What is verified

From `tests/objects.test.mjs` (all on by default):

1. Two generator runs in separate directories produce byte-identical files, and the
   recorded SHA-256 of every file matches its bytes.
2. Every key entry carries all required fields; every condition has at least two `pass`
   and two `fail` files.
3. Every file is parsed by the suite's strict reader (xrefs, stream lengths, reference
   resolution, dangling-ref check) and the family check proves the planted property at
   the object and path named in `where`.
4. The two members of every pair are compared object by object (strings decoded, streams
   hashed, trailers excluded); the test asserts the difference is exactly the set of
   objects the case declares.
5. `key.json` metadata (title, XMP, author) is neutral and carries no answer hints.

Additionally `tests/external-qa.mjs` (run in this sandbox on every wave):

- `qpdf --check` accepts every file without warnings (12.3.2 for wave 1).
- `pdftoppm -r 50 -gray` renders every pair; `raster-verified.json` records which pairs
  rendered pixel-identically, and only those files get `samePixels: true` in the key.
  Re-running the script with `--write-manifest` refreshes the manifest; the generator
  only trusts a manifest entry whose SHA-256 still matches the file it describes.

No PDF/UA conformance is claimed for any file. Pass entries are condition-level
expectations under the interpretation stated in the bundle, not document verdicts.

## Key schema

One entry per file: `id`, `file`, `predictionId` (opaque, derived from a salted hash of
the file id), `condition`, `expected` (`pass`/`fail`/`inapplicable`), `control`,
`pairId`, `mechanism`, `where` (object number and path), `why`, `readerImpact`,
`samePixels` (true only when a pdftoppm render comparison confirmed it),
`alsoTriggers` (with reasons), `ambiguous` + `ambiguityReason`,
`repair` (`metadata` | `structure` | `content` | `font` | `source-only`), `sha256`.
Extra fields a wave adds are documented here when they appear: `language`,
`pairDeltaNote` (which objects the pair test allows to differ), `cryptoP` (encryption
permission bits used to (de)crypt the file in tests; present only on encrypted fixtures),
`standIn`, `boundary`.

## Layout

- `generate.mjs` — deterministic builder; writes PDFs and `key.json` to OUTDIR.
- `lib/core.mjs` — classical-xref PDF writer over a small value AST; encryption hook.
- `lib/doc.mjs` — multi-page tagged document assembly (structure tree, ParentTree,
  annotations, threads, optional names/AcroForm features, encryption).
- `lib/fonts.mjs` — subset-font loader reading `../twins/NoticeLab-*.ttf`.
- `lib/security.mjs` — Standard security handler R=4/RC4 for the encryption conditions.
- `lib/notice.mjs` — the invented municipal notice used as neutral carrier content.
- `cases/annotations.mjs` — wave 1: 28-002, 28-004, 28-016 (more 28-* land here).
- `tests/parser.mjs`, `tests/harness.mjs` — strict reader and assertion helpers used by
  the family checks and the pair-diff test.
- `tests/objects.test.mjs` — the internal suite above.
- `tests/external-qa.mjs` — qpdf and raster QA driver (optional tools).
- `raster-verified.json` — render-verified pixel-pair manifest backing `samePixels`.
- `not-testable.md` — conditions that cannot be shown honestly in a static file.
- `REVIEW.md` — skeptical pass per wave, including the five weakest tests once complete.

## The five weakest tests

Required by the brief; filled in once all 38 conditions are built, reviewed against the
final corpus, and the weakest five have been replaced. The running candidate list lives
in `REVIEW.md`.
