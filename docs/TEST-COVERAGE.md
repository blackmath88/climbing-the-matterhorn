# How far up are we?

**2 January 2027.** We wrote PDFs with known mistakes for every Matterhorn condition where that can be done honestly, then tried to find those mistakes.

| | Conditions of 137 |
|---|---:|
| Have our own correct and broken test files | 133 |
| Every broken test file found by veraPDF, no correct one rejected | 72 |
| Both unseen broken files found by our own rules | 13 |
| Every unseen broken file found by a model that looks at the page and its tags | 41 |
| Some unseen broken files missed | 7 |
| No honest test file possible, reason below | 4 |

**This is not the public score.** Two conditions have a merged public receipt. Everything here comes from files we made ourselves, so it shows what is possible, not what is proven. Credit still needs independent files and a human reviewer, as described in [BASELINE.md](BASELINE.md).

## The second fresh exam: 64 of 70

35 conditions were still open, or had a rule that had only been tested on files it could study. One lab wrote 175 new files for them, `pdf-tests-fresh2/`, without opening our earlier ones. 70 files carry one mistake, 105 are correct.

| | Mistakes found | False alarms on correct files |
|---|---:|---:|
| Rules, 15 conditions | 28 of 30 | 2 of 105 |
| Looking, 20 conditions | 36 of 40 | 1 of 60, plus the titles below |

- **Fixed since.** Both false alarms were mistakes in our rules. One didn't look inside nested drawings, one judged character codes that are never shown. An empty formula description now counts as missing. With these fixes the rules find 29 of 30 with no alarm, but those files are no longer unseen.
- **The last one is disputed.** In `bqnpcap7.pdf` the key says the unused byte 81 shows no character. PDF 1.7, Annex D, says unused codes in this encoding show a bullet. We think our rule is right, and still count it as missed.
- **Two of the four misses were the tool's fault.** It did not show the reader that a button carried an image map, and not that an SVG picture blinks. It shows both now. This hasn't been measured again.
- **A weakness of this exam.** Most files share the same base pages, and their stored title often names another topic than the main heading. One of the four readers reported that in 20 files, 11 of them correct. An expert might agree with them. The other three noticed it and left it out. We don't count these in the table.
- **Shared pages help readers.** One reader noticed that some of their files looked alike. Both versions of a pair never went to the same reader, but comparing similar files can still give a hint.
- **How it was kept fair.** As below: answers fixed by hash first, logs checked, no access to the key.

## The fourth long exam: 66 of 70 found, 46 of 70 repaired, 3 repairs wrong

Again on 2 January the tool met 20 unknown documents: 10 invented documents of 6 or 7 pages in four languages, each once correct and once with seven planted mistakes. 128 pages, 70 mistakes, 55 conditions. All code was frozen at commit `780e3e2` before the exam was opened, and has not been changed since.

**Finding**

| | Mistakes found |
|---|---:|
| Rules alone, with veraPDF | 34 of 70 |
| Looking alone | 44 of 70 |
| **Rules and looking together** | **66 of 70** |

- **No false alarm on the 10 correct documents,** neither from the rules nor from the readers.
- **The rules** found 30 of the 33 mistakes that follow from the file. **Looking** found 34 of the 37 that need the page picture.
- **Missed.** 09-005 twice, list bullet and text in one tag. In both a reader saw the problem at the right place and named a neighbouring condition. 09-001, a figure that is read at the very end of the document. 13-008, a drawn monogram without replacement text. We count all four as missed.
- 15 more findings in the flawed documents don't match the key. They are not counted as hits.

**Repairing**

| | First try, unseen |
|---|---:|
| Repaired like the correct version | 46 of 70 |
| Refused with a reason, nothing written | 21 |
| Wrong | 3 |
| Correct documents offered a change | 0 of 10 |

- **The three wrong repairs.** Twice a figure caption got the right tag but stayed next to the figure instead of inside it, so the link between the two is missing. Once the replacement text "OCV" for a drawn monogram removed its longer description. The tool tells the person about that before they approve, and it is still a loss. No visible page changed. None of the three is fixed yet.
- **More work on known documents hardly helps on unknown ones.** Before this exam the repair was rebuilt to handle kinds of mistakes instead of known files. On the third exam, which it then knew, it went from 44 to 68 of 72. On unknown documents it went from 61 to 66 percent, and the second exam had already given 67 percent. So about two thirds is the honest figure for the repair, and we see no clear progress across the three unseen trials.
- **Approving everything at once** gave the same result as one by one in 5 of 10 documents. In 2 the tool refused the whole selection and wrote no file. In the other 3, the ones with a wrong repair, the result differed.
- As before, the place of each mistake and the words a person would type were given to the tool. So this measures the repair alone.
- **Now public** in `pdf-tests-long5/`. SHA-256 of the answer key: `a182fdd8e36615398c74176143d4aed35ef20551a9cc0c753855d047c5c38ce7`. Its README names its five weakest mistakes.

## The third long exam: 70 of 72 found, 44 of 72 repaired

Also on 2 January the tool met 24 more unknown documents: 12 invented documents of 5 to 7 pages in four languages, each once correct and once with six planted mistakes. 144 pages, 72 mistakes, 59 conditions. The repair code was frozen at commit `a942a92` before the exam was opened.

**Finding**

| | Mistakes found |
|---|---:|
| Rules alone, with veraPDF | 40 of 72 |
| Looking alone | 34 of 72 |
| **Rules and looking together** | **70 of 72** |

- **The rules** found 36 of the 37 mistakes that follow from the file. **Looking** found 34 of the 35 that need the page picture.
- **False alarms on the 12 correct documents.** None from the rules, one from the readers, marked "unsure": a drawn mountain sign whose description leaves out the colours.
- **Missed.** 01-006, a list bullet inside the text tag. 14-003, a heading one level too deep. In both a reader saw the problem at the right place and named a neighbouring condition. We count them as missed.
- 17 more findings in the flawed documents don't match the key. Most describe a side effect of a planted mistake. They are not counted as hits.

**Repairing**

| | First try, unseen |
|---|---:|
| Repaired like the correct version | 44 of 72 |
| Refused with a reason, nothing written | 28 |
| Wrong | 0 |
| Correct documents offered a change | 0 of 12 |

- **The repair learned the known documents better than the problem.** After more work it repairs 81 of the 84 mistakes of the second exam, which it now knows. On unknown documents it repairs 44 of 72, which is 61 percent. The exam before gave 67 percent. So the extra work did not raise the unseen result. This exam asked on purpose for harder cases, such as tables with merged headers and content without any mark.
- As before, the place of each mistake and the words a person would type were given to the tool. So this measures the repair alone.
- **Now public** in `pdf-tests-long4/`. SHA-256 of the answer key: `2f3f118ef3e4ed823a8bf5036cc76c33bc9a19b5ea35323ba90022cc17ae8f42`. Its README names its five weakest mistakes.

### A harmful repair we had missed

Until commit `a942a92` one repair could do damage. It adds the replacement text for a sign such as an arrow made of hyphens. In one public test file it wrote "→" for a whole paragraph. A screen reader would have said only the arrow and dropped the sentence. Our earlier count of zero wrong repairs did not include that set, `pdf-tests-fresh2/`, because the repair had never been run on it. Now a replacement text must contain every word that is already there, a test guards this, and the set belongs to the regular trial. That trial also showed two untidy repairs, a list entry written twice and a note inside a note. Both are fixed.

## New long documents: 80 of 84, and the first unseen repair trial

Later on 2 January the whole tool, unchanged, met 28 documents it had never seen: 14 invented documents of 5 to 10 pages in four languages, each once correct and once with six planted mistakes. 198 pages, 84 mistakes, 59 conditions. Both versions look identical. They were written by one lab, read by another.

**Finding**

| | Mistakes found |
|---|---:|
| Rules alone, with veraPDF | 44 of 84 |
| Looking alone | 52 of 84 |
| **Rules and looking together** | **80 of 84** |

- **The two halves fit together.** The rules found 40 of the 42 mistakes that follow from the file. Looking found 40 of the 42 that need the page picture.
- **False alarms on the 14 correct documents.** None from the rules, one from the readers, marked "unsure": a bold line on a contact card that may be a heading.
- **Missed.** 02-001, a role map entry nobody uses. 30-002, a drawing with marks used twice. 04-001, a red badge with only a letter. 13-008, a sign drawn as a shape: a reader saw the problem at the right place and named a neighbouring condition. We count it as missed.
- **Ten more findings in the flawed documents** don't match the key. Most describe a side effect of a planted mistake. They are not counted as hits.
- **A veraPDF finding counts** only if the same rule had already reported that condition in our earlier public test files.

**Repairing**

| | First try, unseen |
|---|---:|
| Repaired like the correct version | 56 of 84 |
| Refused with a reason, nothing written | 26 |
| Marked wrong by the test | 2 |
| Correct documents offered a change | 0 of 14 |

- **The two marked wrong did no damage.** In both, page image, all tags with their text and all decoration are the same as before the repair. In one, a decorative line now comes before its paragraph instead of after it, which nobody hears. In the other, the test stumbled over a different planted mistake. We leave the first count as it was.
- **On known documents the repair reached 75 of 82, on unknown ones 56 of 84.** The second number is the honest one.
- As before, the place of each mistake and the words a person would type were given to the tool. So this measures the repair alone.
- **Now public** in `pdf-tests-long2/`. SHA-256 of the answer key: `0ba03ab9dc7392241b62a9863c929f674a412d090baf756376a93f8d07ae9357`. Its README names its five weakest mistakes.

## The first long documents: 77 of 82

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

## Repairs: how they grew

`pdf-repair/` changes only the invisible reading structure, only after a person agrees, and checks that every pixel stays the same. 

| Trial | First version | Second version | Now |
|---|---:|---:|---:|
| Test files repaired like their correct twin | 18 | 80 | not added up again |
| Repaired wrongly | 0 | 0 | 0 |
| Correct files changed or offered a change, of 468 | 0 | 0 | 0 |
| First long documents: mistakes repaired, of 82 | 5 | 18 | **75** |

These documents were known while the tool was built. For the unseen trial see above. The place of each mistake in the long documents was given to the tool, and the answers a person would type were taken from the correct version. So this measures the repair alone. The second version refused tables with merged cells, a bullet and its text in one marked piece, and decoration without a mark. Most of these work now.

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

- All files are invented. Real documents are messier. On 40 public PDFs with 1,282 pages the checker reads 97 % of the words, and 34 of the 40 reach at least 97 %. Of 23 findings judged by a model, 11 were real, 12 arguable and none clearly false. No person has judged them. See [PRAXIS.md](../pdf-guide/PRAXIS.md).
- Two unseen broken files per condition are few. They show that a check works, not how often it will fail.
- 28-007-b is disputed: the key calls a hidden TrapNet a mistake, the protocol exempts hidden annotations. 28-017-c has a side defect that the key does not list. Details in [disputes.md](../pdf-last-rules/disputes.md).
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
| `pdf-tests-fresh2/` | The second fresh exam: 175 files for 35 conditions |
| `pdf-guide/` | The checker: 21 rules, 46 possible questions, German offline report |
| `pdf-werkstatt/` | A local app: hear what a screen reader gets, decide, repair, hear the difference |
| `pdf-repair/` | Repairs, with approval and proof |
| `pdf-tests-long/` | 18 long documents in a correct and a flawed version, 218 pages, 82 mistakes |
| `pdf-tests-long2/` | 14 more long documents, 198 pages, 84 mistakes |
| `pdf-tests-long4/` | 12 more long documents, 144 pages, 72 mistakes |
| `pdf-tests-long5/` | 10 more long documents, 128 pages, 70 mistakes |
| `pdf-last-rules/` | Rules for 15 machine conditions |
| [Ideas and experiment history](../ideas/README.md) | Four rule checkers, two visual trials and the blind reading of the fresh exam |

Each folder has a generator: `node pdf-tests-fresh/generate.mjs OUTDIR`. File hashes can differ between Node versions because of compression. The content after unpacking is the same.

## All 137

Numbers are broken files found. Own rules and Looking count only files that the checker or reader had never seen: the two fresh exams.

| Condition | Assigned to | Correct / broken files | veraPDF | Own rules | Looking | Status |
|---|---|---:|---:|---:|---:|---|
| 01-001 | human | 6 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 01-002 | human | 6 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 01-003 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 01-004 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 01-005 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 01-006 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 01-007 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 02-001 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 02-002 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 02-003 | machine | 6 / 4 | 3 of 4 | 2 of 2 | – | found by own rules |
| 02-004 | machine | 6 / 4 | 3 of 4 | 2 of 2 | – | found by own rules |
| 03-001 | human | 0 / 0 | – | – | – | no test possible |
| 03-002 | human | 5 / 4 | 0 of 4 | – | 1 of 2 | some unseen files missed |
| 03-003 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 04-001 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 05-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 05-002 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 05-003 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 06-001 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 06-002 | machine | 6 / 4 | 4 of 4, 1 false | 2 of 2 | – | found by own rules |
| 06-003 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 06-004 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 07-001 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 07-002 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 08-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 08-002 | human | 5 / 4 | 1 of 4 | – | 2 of 2 | found by looking |
| 09-001 | human | 10 / 8 | 0 of 8 | – | 2 of 2 | found by looking |
| 09-002 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 09-003 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 09-004 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 09-005 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 09-006 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 09-007 | machine | 6 / 4 | 0 of 4 | 2 of 2 | – | found by own rules |
| 09-008 | machine | 5 / 4 | 0 of 4 | 2 of 2 | – | found by own rules |
| 10-001 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-001 | machine | 4 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-002 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-003 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-004 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-005 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-006 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 11-007 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 12-001 | human | 6 / 4 | 0 of 4 | – | 1 of 2 | some unseen files missed |
| 13-001 | human | 7 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 13-002 | human | 8 / 6 | 0 of 6 | – | 3 of 4 | some unseen files missed |
| 13-003 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 13-004 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 13-005 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 13-006 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 13-007 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 13-008 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 14-001 | human | 7 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 14-002 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 14-003 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 14-004 | human | 5 / 4 | 1 of 4 | – | 2 of 2 | found by looking |
| 14-005 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 14-006 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 14-007 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 15-001 | human | 7 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 15-002 | human | 6 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 15-003 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 15-004 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 15-005 | human | 5 / 4 | 1 of 4 | – | 1 of 2 | some unseen files missed |
| 16-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 16-002 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 16-003 | human | 6 / 5 | 0 of 5 | – | 2 of 2 | found by looking |
| 17-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 17-002 | machine | 5 / 4 | 3 of 4 | 1 of 2 | – | some unseen files missed |
| 17-003 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 18-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 18-002 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 19-001 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 19-002 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 19-003 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 19-004 | machine | 6 / 4 | 2 of 4 | 2 of 2 | – | found by own rules |
| 20-001 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 20-002 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 20-003 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 21-001 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 22-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 23-001 | none | 0 / 0 | – | – | – | no test possible |
| 24-001 | human | 6 / 4 | 2 of 4 | – | 2 of 2 | found by looking |
| 25-001 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 26-001 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 26-002 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 27-001 | none | 0 / 0 | – | – | – | no test possible |
| 28-001 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 28-002 | machine | 5 / 4 | 4 of 4, 1 false | 2 of 2 | – | found by own rules |
| 28-003 | human | 5 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 28-004 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-005 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-006 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-007 | machine | 5 / 4 | 3 of 4 | 2 of 2 | – | found by own rules |
| 28-008 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-009 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-010 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-011 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-012 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-013 | human | 5 / 4 | 0 of 4 | – | 1 of 2 | some unseen files missed |
| 28-014 | machine | 5 / 4 | 3 of 4 | 2 of 2 | – | found by own rules |
| 28-015 | machine | 5 / 4 | 3 of 4 | 2 of 2 | – | found by own rules |
| 28-016 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-017 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 28-018 | machine | 5 / 4 | 0 of 4 | 2 of 2 | – | found by own rules |
| 29-001 | human | 6 / 4 | 0 of 4 | – | 2 of 2 | found by looking |
| 30-001 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 30-002 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-001 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-002 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-003 | machine | 6 / 4 | 0 of 4, 2 false | 2 of 2 | – | found by own rules |
| 31-004 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-005 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-006 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-007 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-008 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-009 | machine | 4 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-010 | human | 0 / 0 | – | – | – | no test possible |
| 31-011 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-012 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-013 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-014 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-015 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-016 | machine | 6 / 4 | 1 of 4 | 2 of 2 | – | found by own rules |
| 31-017 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-018 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-019 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-020 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-021 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-022 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-023 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-024 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-025 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-026 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-027 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-028 | machine | 2 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-029 | machine | 3 / 2 | 2 of 2 | – | – | found by veraPDF |
| 31-030 | machine | 6 / 4 | 2 of 4 | 1 of 2 | – | some unseen files missed |

Machine-readable: [test-coverage.json](test-coverage.json)
