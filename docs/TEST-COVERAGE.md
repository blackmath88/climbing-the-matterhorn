# How far up are we?

**2 January 2027.** We wrote PDFs with known mistakes for every Matterhorn condition where that can be done honestly, then tried to find those mistakes.

| | Conditions of 137 |
|---|---:|
| Have our own correct and broken test files | 133 |
| Every broken test file found by veraPDF, no correct one rejected | 72 |
| Every broken fresh test file found by a model that looks at the page and its tags | 26 |
| Both broken test files found by our own new rules, which could study them | 14 |
| Tested, but not reliably found yet | 21 |
| No honest test file possible, reason below | 4 |

**This is not the public score.** Two conditions have a merged public receipt. Everything here comes from files we made ourselves, so it shows what is possible, not what is proven. Credit still needs independent files and a human reviewer, as described in [BASELINE.md](BASELINE.md).

## Long documents: 77 of 82

On 2 January the combined checker read 36 documents it had never seen: 18 invented city documents of 5 to 11 pages in German, French, Italian and English, each once correct and once with several planted mistakes. 218 pages, 82 mistakes, 51 conditions. Both versions look identical.

| | Mistakes found |
|---|---:|
| Rules alone: veraPDF, `pdf-last-rules`, `pdf-guide` | 46 of 82 |
| Looking, only the conditions the readers were asked about | 33 of 34 |
| **Rules and looking together** | **77 of 82** |

- **False alarms.** The rules raised none on the 18 correct documents. The readers raised 8, on 6 of these documents. All 8 were marked "unsure". Seven are about foreign words, mostly in a table of contents, where the language isn't marked. An expert might well agree with them.
- **Inside the tool: 76.** The tool checks every quote a reader gives. It rejected 2 of 79 findings because the reader named a tag and quoted the text inside it. One of them was a real hit. This is now allowed, quotes from other places are still rejected.
- **Missed.** Four of the five belong to conditions nobody asked about: 16-001 twice and 18-002 twice. The fifth, 01-006, was reported at the right place under a neighbouring condition. We count it as missed.
- **One point with a caveat.** In one document a tag was named "SectionHeadingBad", which gives the mistake away. Without it, the count is 76 of 81.
- **How it was kept fair.** One lab wrote the files, another read them. Four readers each got a page picture and a short outline per page, and never both versions of a document. They didn't know how many mistakes there were. Their answers were fixed by hash before scoring, and their logs show no access to the key.
- **Since then.** The checker got three more rules and asks about 17 more conditions. Rules alone now find 48 of the 82, still without a false alarm. The looking part hasn't been measured again, because the next trial needs new files.
- **Now public.** The documents are in `pdf-tests-long/`. The answer key still has the SHA-256 published before: `7a37ff0b2414fc89e9e7426cd4a871c347ee5097b93a8fb44227ce04aed09d22`. A new secret exam replaces it.
- The readers were large cloud models. Whether a smaller model on an organisation's own server sees as well is untested.

## Repairs: safe, and slowly becoming useful

`pdf-repair/` changes only the invisible reading structure, only after a person agrees, and checks that every pixel stays the same. It now supports 32 conditions.

| Trial | First version | Second version |
|---|---:|---:|
| Test files repaired like their correct twin | 18 | 80 |
| Repaired wrongly | 0 | 0 |
| Correct files changed or offered a change, of 468 | 0 | 0 |
| Long documents: mistakes repaired, of 82 | 5 | **18** |

For the second version, the place of each mistake in the long documents was given to the tool, and the answers a person would type were taken from the correct version. So this measures the repair alone. The tool refused most other cases with a reason: tables with merged cells, a bullet and its text in one marked piece, decoration without a mark in the page content.

## What we learned

1. **Rules learn files by heart.** Two rule checkers found 61 and 63 of 65 mistakes in files they could study. On fresh files for the same conditions they found 9 and 10 of 54. All four rule checkers together found 16.
2. **Looking holds up.** Two models that saw only the page and its tags found 62 of 65. On the fresh files, four blind readers from another lab found 53 of 54, with 3 alarms on 81 correct files. Two of those alarms look like real mistakes in our files.
3. **The standard checker can't see these mistakes.** veraPDF accepts all 54 broken files of the fresh exam. It is strong where a condition is about file structure.
4. **Borrowing methods from other fields** gave no clear gain. It was slightly better with one model and clearly worse with the other.

## How the fresh exam was kept fair

- Written by one lab, read by another. The author was told not to open the earlier files or their answers.
- Both files of a pair look identical, pixel for pixel, and always went to different readers.
- Answers were hashed before the key was opened. The tool logs show no access outside the readers' folders.
- The exam is public from now on. **It can't serve as an unseen exam again.** New checkers need new files.

## Limits

- All files are invented. Real documents are messier.
- The 14 conditions with a new rule were only tested on files the author could study. See point 1 above for why that proves little.
- 28-007-b is disputed: the key calls a hidden TrapNet a mistake, the protocol exempts hidden annotations. 28-017-c and control-31-022-agl-euro have a side defect that the key does not list. Details in [disputes.md](../pdf-last-rules/disputes.md).
- Readers knew the list of 27 conditions and that a file has at most one planted mistake.
- "Found by veraPDF" means it rejects the broken file and accepts the correct ones. We did not check rule by rule that it does so for the intended reason.
- No person has reviewed the answer keys yet. In the fresh set, files 9605 and 5077 of the reading package probably miss Reference tags.

## Four conditions without a test file

| Condition | Reason | What would be needed |
|---|---|---|
| 03-001 | Flicker from an action depends on the viewer and the screen, not on the file | A screen recording and a flash analysis in a named viewer |
| 23-001, 27-001 | The protocol itself defines no separate test | Nothing. They are documented and earn no credit |
| 31-010 | Whether a font may be embedded is a legal question. The flags in a font can be wrong | The licence, checked by a person |

## Where things are

| Folder | Content |
|---|---|
| `twins/` | 65 pairs and 11 controls for 27 conditions |
| `pdf-tests-fonts/`, `pdf-tests-objects/` | 210 files for fonts and annotations |
| `pdf-tests-tags/`, `pdf-tests-meaning/`, `pdf-tests-rest/` | 318 files for 60 conditions |
| `pdf-tests-fresh/` | The fresh exam: 135 files for the 27 conditions of the twins |
| `pdf-guide/` | The checker: 21 rules, 46 possible questions, German offline report |
| `pdf-repair/` | Repairs for 32 conditions, with approval and proof |
| `pdf-tests-long/` | 18 long documents in a correct and a flawed version, 218 pages, 82 mistakes |
| `pdf-last-rules/` | Rules for 15 machine conditions |
| `ideas/round2/` | Four rule checkers, two visual trials and the blind reading of the fresh exam |

Each folder has a generator: `node pdf-tests-fresh/generate.mjs OUTDIR`. File hashes can differ between Node versions because of compression. The content after unpacking is the same.

## All 137

Numbers under veraPDF and Looking are broken files found. Looking was measured on the fresh exam only.

| Condition | Assigned to | Correct / broken files | veraPDF | Looking | Status |
|---|---|---:|---:|---:|---|
| 01-001 | human | 6 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 01-002 | human | 6 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 01-003 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 01-004 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 01-005 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 01-006 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 01-007 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 02-001 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 02-002 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 02-003 | machine | 3 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 02-004 | machine | 3 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 03-001 | human | 0 / 0 | – | – | no test possible |
| 03-002 | human | 2 / 2 | 0 of 2 | – | open |
| 03-003 | human | 3 / 2 | 0 of 2 | – | open |
| 04-001 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 05-001 | human | 3 / 2 | 0 of 2 | – | open |
| 05-002 | human | 2 / 2 | 0 of 2 | – | open |
| 05-003 | human | 3 / 2 | 0 of 2 | – | open |
| 06-001 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 06-002 | machine | 3 / 2 | 2 of 2, 1 false | – | new rule, needs a fresh exam |
| 06-003 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 06-004 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 07-001 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 07-002 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 08-001 | human | 3 / 2 | 0 of 2 | – | open |
| 08-002 | human | 2 / 2 | 1 of 2 | – | open |
| 09-001 | human | 10 / 8 | 0 of 8 | 2 of 2 | found by looking |
| 09-002 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 09-003 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 09-004 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 09-005 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 09-006 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 09-007 | machine | 3 / 2 | 0 of 2 | – | new rule, needs a fresh exam |
| 09-008 | machine | 2 / 2 | 0 of 2 | – | new rule, needs a fresh exam |
| 10-001 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 11-001 | machine | 4 / 2 | 2 of 2 | – | found by veraPDF |
| 11-002 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 11-003 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 11-004 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 11-005 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 11-006 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 11-007 | human | 6 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 12-001 | human | 3 / 2 | 0 of 2 | – | open |
| 13-001 | human | 7 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 13-002 | human | 5 / 4 | 0 of 4 | 1 of 2 | open |
| 13-003 | human | 6 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 13-004 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 13-005 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 13-006 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 13-007 | human | 3 / 2 | 0 of 2 | – | open |
| 13-008 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 14-001 | human | 7 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 14-002 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 14-003 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 14-004 | human | 2 / 2 | 1 of 2 | – | open |
| 14-005 | human | 2 / 2 | 0 of 2 | – | open |
| 14-006 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 14-007 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 15-001 | human | 7 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 15-002 | human | 6 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 15-003 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 15-004 | human | 6 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 15-005 | human | 2 / 2 | 1 of 2 | – | open |
| 16-001 | human | 3 / 2 | 0 of 2 | – | open |
| 16-002 | human | 2 / 2 | 0 of 2 | – | open |
| 16-003 | human | 6 / 5 | 0 of 5 | 2 of 2 | found by looking |
| 17-001 | human | 6 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 17-002 | machine | 2 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 17-003 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 18-001 | human | 6 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 18-002 | human | 3 / 2 | 0 of 2 | – | open |
| 19-001 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 19-002 | human | 6 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 19-003 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 19-004 | machine | 3 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 20-001 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 20-002 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 20-003 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 21-001 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 22-001 | human | 3 / 2 | 0 of 2 | – | open |
| 23-001 | none | 0 / 0 | – | – | no test possible |
| 24-001 | human | 6 / 4 | 2 of 4 | 2 of 2 | found by looking |
| 25-001 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 26-001 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 26-002 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 27-001 | none | 0 / 0 | – | – | no test possible |
| 28-001 | human | 5 / 4 | 0 of 4 | 2 of 2 | found by looking |
| 28-002 | machine | 2 / 2 | 2 of 2, 1 false | – | new rule, needs a fresh exam |
| 28-003 | human | 2 / 2 | 0 of 2 | – | open |
| 28-004 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 28-005 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-006 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-007 | machine | 2 / 2 | 1 of 2 | – | open |
| 28-008 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 28-009 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 28-010 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-011 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-012 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-013 | human | 2 / 2 | 0 of 2 | – | open |
| 28-014 | machine | 2 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 28-015 | machine | 2 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 28-016 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-017 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 28-018 | machine | 2 / 2 | 0 of 2 | – | new rule, needs a fresh exam |
| 29-001 | human | 3 / 2 | 0 of 2 | – | open |
| 30-001 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 30-002 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-001 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-002 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-003 | machine | 3 / 2 | 0 of 2, 2 false | – | new rule, needs a fresh exam |
| 31-004 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-005 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-006 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-007 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-008 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-009 | machine | 4 / 2 | 2 of 2 | – | found by veraPDF |
| 31-010 | human | 0 / 0 | – | – | no test possible |
| 31-011 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-012 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-013 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-014 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-015 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-016 | machine | 3 / 2 | 1 of 2 | – | new rule, needs a fresh exam |
| 31-017 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-018 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-019 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-020 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-021 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-022 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-023 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-024 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-025 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-026 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-027 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-028 | machine | 2 / 2 | 2 of 2 | – | found by veraPDF |
| 31-029 | machine | 3 / 2 | 2 of 2 | – | found by veraPDF |
| 31-030 | machine | 3 / 2 | 1 of 2 | – | new rule, needs a fresh exam |

Machine-readable: [test-coverage.json](test-coverage.json)
