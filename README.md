# Climbing the Matterhorn

**How much of PDF accessibility testing can we trust software to do?** We use the [Matterhorn Protocol 1.1](https://pdfa.org/wp-content/uploads/2021/04/Matterhorn-Protocol-1-1.pdf) to investigate where a PDF can fail PDF/UA-1 requirements. For each condition we ask what a program can establish, where AI could help, and when a person needs to decide.

[**Forschungsstand auf Deutsch · Kurzfassung für Basel**](docs/STATUS.md) · [Evidence files](reports/) · [Inherited pilot](docs/BASELINE.md) · [Contribute](#work-a-challenge)

New here? Start with the [repository map](docs/REPO-MAP.md) to find the offline tools, their test sets, the published evidence and the research history.

## Public report and agent missions

[Submit a field observation](https://github.com/blackmath88/climbing-the-matterhorn/issues/new?template=observation.yml) · [Run the local reviewer, contribute a check or publish the site](docs/MISSIONS.md)

Build the public HTML and JSON from the merged evidence with `node scripts/build-report.mjs`. The local review inbox is private. Only files approved and merged into `observations/` or `reports/` feed the published results.

## Progress · 16 December 2026

**2 merged automated checks · 0 reviewer-completed paths · 1 proposed check**

| Public evidence | Status |
| --- | --- |
| [14-004 · Heading numerals](reports/14-004.json) | [Merged #3](https://github.com/blackmath88/climbing-the-matterhorn/pull/3) · 4 passing and failing controls combined |
| [14-005 · Headings at level seven and deeper](reports/14-005.json) | [Merged #4](https://github.com/blackmath88/climbing-the-matterhorn/pull/4) · 4 controls |
| [08-002 · Tagged OCR text](https://github.com/blackmath88/climbing-the-matterhorn/pull/5) | Open for review · 3 controls · excluded from the score |

Both merged checks test specific patterns within conditions normally assigned to people. They use deterministic rules. A program can follow a heading tag’s role mapping. Deciding whether a custom element was intended as a heading can still require a person.

### In the lab · 2 January 2027

We have our own test files for 133 of the 137 conditions, and three tools built with them:

- **[Checker](pdf-guide/README.md):** exact rules plus a model that looks at the page and its tags. On 54 invented documents it had never seen, in a correct and a flawed version each, it found 293 of 308 planted mistakes.
- **[Repair](pdf-repair/README.md):** changes only the hidden reading structure, after approval. It repairs about two thirds on unseen documents. In the last exam 3 of 70 repairs were wrong. They are described and not fixed yet.
- **[PDF-Werkstatt](pdf-werkstatt/README.md):** the app to try, in German.

All of this is invented material that no person has reviewed, so it earns no points.

[Results, limits and all 137 rows](docs/TEST-COVERAGE.md) · [What worked, what didn't, what we would do differently](docs/RETROSPECTIVE.md) · [Check the numbers or run a new secret exam](exam/README.md)

## Why 137?

The [catalogue](data/conditions.json) follows the **137 distinct IDs** in the protocol’s detailed tables across 31 checkpoints. The introduction gives a different total of 136. [Counting note and evidence](docs/STATUS.md#was-wir-zählen)

| Protocol designation | Count | Research question |
| --- | ---: | --- |
| Machine | 87 | Does the implementation catch violations and accept valid controls? |
| Human judgement | 48 | Which parts can rules or AI support reliably? |
| No separate test | 2 | How do we record 23-001 and 27-001 without awarding points? |

**The summit is a documented answer for all 137 entries.** The [ledger](src/ledger.ts) awards one metre per distinct condition with a merged, qualifying receipt. At most 135 can earn credit. Our engineering milestone is 132 demonstrated paths, including reviewer decisions.

## What the agents found

In a comparison of **395 Basel PDFs**, Horn and veraPDF disagreed 583 times across 88 patterns. A disagreement gives us a question to investigate. A correct answer needs an independent reference. An earlier [1,000-file pilot](docs/BASELINE.md) mapped 103 conditions to checks. That count describes implementation coverage.

[Research log and next steps](docs/STATUS.md) covers the validator comparison, 33 candidates for independent review and a synthetic case where a quality gate accepted a detector that missed 176 of 200 failures. These experiments overlap and earn no public credit on their own.

**Next AI experiment.** Can a model flag when a chart description omits the decisive comparison? Test against independently labelled examples, require evidence, and measure misses, false alarms and abstentions. Keep a human decision where the meaning is uncertain.

## Work a challenge

1. Pick an entry in [the challenge list](data/challenges.json). Open or claim its GitHub issue and check for existing reports. Each entry names the document, publisher, official URL, expected SHA-256 and question.
2. Install Node 24, npm and Poppler (the `pdfinfo` command). Run `npm ci`.
3. Download the original into a temporary directory. For the Basel case, from the repository root:

   ```sh
   url=$(node -p "require('./data/challenges.json').find(t => t.id === 'bs-hr').url")
   curl --fail --location --proto '=https' "$url" -o /tmp/matterhorn-bs-hr.pdf
   npm run --silent inspect -- bs-hr /tmp/matterhorn-bs-hr.pdf > /tmp/bs-hr.json
   ```

4. Compare your observation with the question. Post the JSON to the challenge issue with your own identity. Record the reader impact separately as an interpretation. A changed hash calls for a new version review. The CLI stops before inspection on a mismatch.
5. For credit, submit a condition receipt under `reports/<condition>.json`. Include `condition`, `path` (`automated` or `reviewer`), `version`, `reviewer` and `cases` with distinct applicable fixtures, expected and observed `pass` and `fail`, and evidence references. A maintainer checks fixture independence and evidence before merge. Raw PDF observations go on issues.

Reproduce the 14-004 receipt from public inputs (needs qpdf 12; fixture hashes were verified on 12.4.2 and 12.4.3): `REVIEWER=<login> npm run --silent receipt:14-004 -- /tmp/fixtures-14-004`. It downloads one pinned veraPDF-corpus file, derives three structure-only variants, runs `scripts/check-14-004.mjs` and rewrites `reports/14-004.json`. `receipt:14-005` does the same for 14-005 (seventh-level headings), with four variants of the same file.

[Condition catalogue and pilot coverage](data/conditions.json) · [Baseline and evidence levels](docs/BASELINE.md)

## First two climbs

| ID | Publisher and document | Reader question for follow-up |
| --- | --- | --- |
| bs-hr | Basel-Stadt HR, employment conditions for new staff | Can a new employee navigate by headings to the topic they need? |
| ch-guide | Federal Chancellery, The Swiss Confederation – a brief guide 2026 | Can a reader navigate from the contents to an institution? |

Both machine challenges inspect the reported tagged flag. Reader questions require separate manual evidence. A screen-reader session, a repair receipt and a PDF/UA validation each answer a different question. For a future repair, record the original and revised hashes, tool profile, before/after findings and human review. Return issues with recurring barriers to the publishing workflow. Source PDFs stay with their publishers.

## Project

Effect validates report structure and runs the inspection command. Foldkit displays the reviewed score and available challenges. Alchemy defines a Cloudflare Foldkit website. GitHub issues take submissions and reviewed PRs persist evidence. The public workflow requires no access to the companion [Accessibility Red Team repository](https://github.com/blackmath88/accessibility-red-team).

Run `npm run typecheck`, `npm test`, `npm run build` and `npm run test:infra-guard`. Use `npm run dev` for local viewing. The optional infrastructure commands retain the starter's deployment guard.
