# PDF tests: a fourth secret exam with long documents, for finding and for repairing
## Idea
A checker and a repair tool for accessible PDFs have now been built while looking at all public test files. Whatever they score on those proves little. We need long, realistic documents that they have never seen, where each mistake has one clearly right repair. A test that resembles the old ones is worthless. A test with a wrong answer is worse.

## What exists
The public repository at the given commit, only for `docs/BASELINE.md` and `data/conditions.json`. **Don't open `pdf-guide/`, `pdf-repair/`, `pdf-last-rules/`, `twins/`, `ideas/`, `reports/` or any `pdf-tests-*` folder.** Write your own small PDF writer and your own documents.

- **Tools:** install Java and veraPDF (1.28 or newer) in the sandbox from their official public sources first, and use them for every check. Node 20 is fine if the code also runs on Node 24.
- **Protocol text:** the public Matterhorn Protocol 1.1 from the PDF Association.

## What to build
A self-contained folder `pdf-exam-long5/` with `generate.mjs OUTDIR` (Node 24, no dependencies, no network), documents, `key.json`, tests and a README.
- **10 documents, each in a correct and a flawed version,** 5 to 10 pages. Each one is different in purpose, design and layout: a pet registration guide, a concert season brochure, a pension fund letter with a statement, a ski school price list, a river flood warning plan, a school timetable with a holiday calendar, a sports club constitution with numbered articles, an allotment garden rule book, a vaccination information sheet with a consent form, a wood heating comparison with charts. German, French, Italian and English.
- **No shared filler.** No two documents have the same paragraph, table, chart or picture. In charts and tables the numbers, bars and descriptions agree. The stored title, the running header and the main heading belong to the same document. Readers notice every careless contradiction and report it.
- **5 to 7 mistakes per flawed version,** at least 60 in all, from at least 42 conditions of the Matterhorn Protocol 1.1, at most one per condition and document. Take the exact text and its exceptions from the public protocol. Mix: about half can only be seen by comparing the page with its tags, about half follow from the file. Prefer mistakes that harm readers: order, headings, lists, tables with merged cells, captions, figures, notes, language, form fields, links, decoration, running headers.
- **Each mistake has one clearly right repair,** and the correct version shows it. Both versions look identical, pixel for pixel. Two mistakes don't overlap in the same element.
- Vary how the PDF is written, as office programs, layout programs and web tools do: bullets inside or outside the text mark, several streams per page, text split into many pieces, compressed objects, `/MCR`, number trees with `/Kids`, inherited resources, nested form XObjects, custom tag names with role maps. Harmless habits appear in both versions.
- Nothing inside a PDF may give the answer away: no file name, metadata, tag name, comment or object name with words such as bad, wrong, defect, missing, test, good, or a condition number. Search all unpacked files for it in the tests.
- The correct version is really correct: full PDF/UA-1, accepted by veraPDF, and a careful expert finds nothing. Foreign words carry their language.
- `key.json`, one entry per file: `file`, `documentId`, `language`, `pages`, `sha256`, `mistakes`. Each mistake: `condition`, `page`, `box` (PDF points), `object` (number of the tag or object in the flawed file), `where`, `why`, `repair` (what has to change, in one sentence), `personSupplies` (the text, level, language or order that a person would enter, or null), `evidenceNeeded` (`file` or `picture and tags`), `acceptAlso` (other conditions a good expert could name for the same thing).
- File names are random-looking ids.

- **Include these at least twice each, in different documents and in different ways:** footnotes and their references, links and form fields without their tag, header cells in tables with merged cells, a cell outside its row, list mark and text in one piece, two columns read in the wrong order, decoration in the reading text, content with no mark at all, a picture in the wrong place of the tree.
- **Traps in the correct versions too,** things that look suspicious and are right: an unused parent tree key, decoration painted between two lines of a paragraph, a list mark inside the same text object, a table without row headers that needs none, a bold line that is no heading and could not be taken for one.

## Limits
Invented people, places and notices only. No conformance claims, no model or service calls. Use free fonts from the sandbox system (Liberation, DejaVu, Caladea or similar), bundled with their licence.

## Done when
- Two runs give identical files, and `qpdf --check` is clean.
- veraPDF accepts all correct versions, and each pair is pixel-identical.
- You looked at every page of every document as a picture and read the tag tree of every correct version once as a sceptical expert, and wrote down what you fixed.
- At least 60 mistakes from at least 42 conditions, and no two documents share a paragraph, table, chart or picture. A test proves it.
- The README lists the five weakest mistakes and why.

## Order of work
Two documents end to end first, then batches of four or five. Share after every batch. Share the whole folder as one zip with the exact name `pdf-exam-long5-final.zip`.
