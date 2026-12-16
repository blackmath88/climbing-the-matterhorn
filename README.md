# Climbing the Matterhorn

**137 PDF meters.** One meter per independently demonstrated Matterhorn condition. The 137-row project catalogue includes 87 machine-designated rows, 48 human-designated rows and two with no test required. The engineering milestone is 132 independently demonstrated paths. The two Swiss documents are practice inputs.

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

Reproduce the 14-004 receipt from public inputs (needs qpdf 12; fixture hashes were verified on 12.4.2 and 12.4.3): `REVIEWER=<login> npm run --silent receipt:14-004 -- /tmp/fixtures-14-004`. It downloads one pinned veraPDF-corpus file, derives three structure-only variants, runs `scripts/check-14-004.mjs` and rewrites `reports/14-004.json`. `receipt:14-005` does the same for 14-005 (seventh-level headings), with four variants of the same file. `receipt:08-002` does the same for 08-002 (OCR text tagged), from a different veraPDF file and two variants.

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
