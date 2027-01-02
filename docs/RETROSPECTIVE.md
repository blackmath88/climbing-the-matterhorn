# Looking back: what 30,405 credits bought

30 December 2026 to 2 January 2027. 43 cloud runs on Perplexity, started and checked by one lead model on a local machine, for one owner. Credits per run are estimates. An outside review by a model from another lab, which did not see this text, is included where it says so.

## What we have now

| | Result | How sure |
|---|---|---|
| Test files | For 133 of 137 conditions, 1,087 invented PDFs built by generators | Checked by programs. No person has reviewed the answer keys |
| Finding mistakes | 293 of 308 on documents never seen before, 95 percent | Four exams in a row between 94 and 97 percent |
| False alarms | On 8 of 54 correct documents, all from the readers and marked "unsure". None in the last exam | Small numbers |
| Repairing | 146 of 226 on documents never seen before, 65 percent | Three exams: 67, 61 and 66 percent |
| Wrong repairs | 3 in the last exam, not fixed yet. 2 more flagged in the second, without harm | Described in [TEST-COVERAGE.md](TEST-COVERAGE.md) |
| An app | `pdf-werkstatt/`: hear a PDF, decide, repair, hear the difference | Works locally, in German |

**The documents are invented.** They come mostly from one writer model. Real documents will be harder, so 95 percent is a best case. This earns no points in the public score.

## Where the credits went

| What for | Runs | Credits |
|---|---:|---:|
| Repair | 9 | 9,867 |
| Test files with answer keys | 10 | 7,540 |
| Secret exams | 5 | 5,390 |
| The checker, its rules, and real documents | 7 | 2,597 |
| Four rule checkers that competed | 4 | 2,158 |
| The app | 2 | 1,355 |
| Trials with models that look at the page | 2 | 808 |
| Ideas from other fields | 4 | 690 |
| **Total** | **43** | **30,405** |

## What went well

1. **Pairs that look identical.** A correct and a broken file with the same pixels leave no shortcut. The mistake has to be found in the tags.
2. **Secret exams.** One lab writes, another reads, the code is frozen first. Only these numbers told us the truth. Without them we would have reported 61 of 65 for a checker that found 9 of 54 on new files.
3. **Looking at the page and its tags together.** This is the real discovery. It held up on every new exam, while rules alone stayed at about half.
4. **Refusing.** The repair writes nothing when it can't prove the result. That kept wrong repairs rare.
5. **Checking every delivery here.** One set arrived with five shared mistakes that made almost every correct file invalid. The repair that swallowed a whole sentence was also found this way, though late.

## Dead ends

| What | Credits | The sign we missed |
|---|---:|---|
| Repair rounds after the second long exam | 5,658 | Known documents got better, new ones did not. The gap was visible after the third exam, and we still paid for one more round |
| Rule checkers that could read the answers | 2,158 | 61 and 63 of 65 was too good. They had studied the files |
| A model that was too slow for test files | 1,817 | It hit the time limit and returned a key without files. Smaller orders to another model worked at once |
| Ideas from other fields | 690 | Interesting to read, no clear gain. None of that code is in the tools |
| Starting without a pushed commit or without veraPDF | 118 | A checklist before each start would have prevented all four |

The last repair round was not useless. It tests kinds of mistakes by planting them in correct documents, which is a good way to find faults in a tool. But it did not move the number that counts.

The outside review puts the avoidable part at about 9,500 credits, close to a third. We think that is fair.

## Reverse engineering: what carries the result?

- **veraPDF,** free: 72 of 137 conditions.
- **A small set of exact rules:** `pdf-last-rules/` and the file rules in `pdf-guide/`.
- **The page package:** the picture, the tags as a screen reader gets them, and only the questions that fit this page. `pdf-guide/outline.mjs`, `packets.mjs`, `questions.mjs`. Plus the rule that a finding must quote its place.
- **The repair with proof:** `pdf-repair/`.

The finding reached 77 of 82 after about 12,300 credits and has not changed since. The repair reached two thirds after 4,200 credits and has not changed since. Everything after that bought confirmation, an app and more refusals with good reasons.

## What we would do differently

About 5,000 to 7,000 credits should reach the same result. The outside review says 3,600. We think that is too low, because it assumes every step works the first time.

| Step | Rough credits | Stop when |
|---|---:|---|
| 1. Write one secret exam before building anything. Let a person check 20 files of it | 1,000 | The person finds more than two wrong answers: fix the exam first |
| 2. Run veraPDF on it. That is the floor | 0 | |
| 3. Build the page package and let a model look | 500 | It finds less than half of what veraPDF misses |
| 4. Write rules only for what both miss | 700 | A rule raises one false alarm on a correct file |
| 5. Build the repair in two rounds, tested on planted mistakes from the start | 2,000 | The second unseen exam is not better than the first. Then stop, whatever the known tests say |
| 6. Two more exams, from two different writers | 2,000 | |
| 7. Real documents from the first day, a few per step | 300 | |

**Three rules for the next project**

1. Report only numbers from files the tool has never seen.
2. If two rounds don't move that number, stop and change the question.
3. Ask for a person early. Models checked models here, and that is the biggest weakness of the whole work.

## What would help now

A person who reviews about 20 files and their answers, and a run on real public PDFs in which a person judges every finding. Another round on invented documents would not teach us much. The open list is in [TEST-COVERAGE.md](TEST-COVERAGE.md#limits).

## All runs

| Run | Model | Credits | Kept |
|---|---|---:|---|
| pdf-tests-fonts | neon | 450 | yes |
| pdf-tests-structure | kimi | 1,817 | no |
| pdf-tests-objects | kimi | 1,817 | yes |
| pdf-ideas-a | sol | 142 | judge |
| pdf-ideas-b | neon | 383 | judge |
| pdf-ideas-a--eval1 | glm | 57 | judge |
| pdf-ideas-b--eval1 | glm | 108 | judge |
| pdf-tests-tags | neon | 484 | yes |
| pdf-tests-meaning | neon | 326 | yes |
| pdf-tests-rest | neon | 393 | yes |
| pdf-checks-plain-sol | sol | 200 | yes |
| pdf-checks-far-sol | sol | 179 | yes |
| pdf-checks-plain-glm | glm | 482 | yes |
| pdf-checks-far-glm | glm | 1,297 | yes |
| pdf-eyes-neon | neon | 550 | yes |
| pdf-eyes-sol | sol | 258 | yes |
| pdf-tests-fresh | neon | 735 | yes |
| pdf-guide | sol | 28 | no |
| pdf-last-rules | sol | 32 | no |
| pdf-exam-long | neon | 1,586 | yes |
| pdf-guide-2 | sol | 309 | yes |
| pdf-last-rules-2 | sol | 702 | yes |
| pdf-tests-fresh2 | neon | 1,254 | yes |
| pdf-repair | sol | 379 | yes |
| pdf-guide-more | sol | 537 | yes |
| pdf-repair-2 | sol | 810 | yes |
| pdf-repair-easy | sol | 1,659 | yes |
| pdf-repair-page | sol | 1,361 | yes |
| pdf-real-world | sol | 272 | yes |
| pdf-exam-long2 | neon | 1,651 | yes |
| pdf-werkstatt | neon | 617 | yes |
| pdf-real-world-2 | sol | 717 | yes |
| pdf-werkstatt-2 | neon | 738 | yes |
| pdf-repair-3 | sol | 25 | no |
| pdf-exam-long3 | neon | 33 | no |
| pdf-repair-4 | sol | 67 | yes |
| pdf-exam-long4 | neon | 1,126 | yes |
| pdf-repair-4a | sol | 1,378 | yes |
| pdf-repair-4b | sol | 1,611 | yes |
| pdf-repair-5 | sol | 2,577 | yes |
| pdf-exam-long5 | neon | 994 | yes |
| pdf-twins-generator | sol | 107 | yes |
| pdf-twins-wave2 | sol | 157 | yes |
