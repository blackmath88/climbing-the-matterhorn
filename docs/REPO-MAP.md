# Repository map

For a ten-minute tour: open PDF-Werkstatt, read the checker and repair entry points, then compare the evidence levels in [Test coverage](TEST-COVERAGE.md). Run `npm run test:pdf` for offline PDF suites; missing programs are listed per suite. Run commands below from the repository root.

| Folder | Kind | What to open or run |
|---|---|---|
| [pdf-werkstatt/](../pdf-werkstatt/) | Tool | Start the local review, listening and repair app with `node pdf-werkstatt/start.mjs`. |
| [pdf-guide/](../pdf-guide/) | Tool | Generate an offline report with `node pdf-guide/guide.mjs FILE.pdf --out OUT`. |
| [pdf-last-rules/](../pdf-last-rules/) | Tool | Run the machine-condition checker with `node pdf-last-rules/check.mjs FILE.pdf`. |
| [pdf-repair/](../pdf-repair/) | Tool | Use the [plan, approve, apply workflow](../pdf-repair/README.md) and read the [repair history](../pdf-repair/GESCHICHTE.md) for what did not work. |
| [twins/](../twins/) | Test set | Generate paired correct/flawed notices with `node twins/generate.mjs OUT`. |
| [pdf-tests-fonts/](../pdf-tests-fonts/) | Test set | Generate spelling-out and font-encoding cases with `node pdf-tests-fonts/generate.mjs OUT`. |
| [pdf-tests-objects/](../pdf-tests-objects/) | Test set | Generate annotation and media cases with `node pdf-tests-objects/generate.mjs OUT`. |
| [pdf-tests-tags/](../pdf-tests-tags/) | Test set | Generate structural tag cases with `node pdf-tests-tags/generate.mjs OUT` in a disposable checkout, since it also writes beside the generator. |
| [pdf-tests-meaning/](../pdf-tests-meaning/) | Test set | Generate language, metadata and semantic cases with `node pdf-tests-meaning/generate.mjs OUT`. |
| [pdf-tests-rest/](../pdf-tests-rest/) | Test set | Generate remaining short cases with `node pdf-tests-rest/generate.mjs OUT`. |
| [pdf-tests-fresh/](../pdf-tests-fresh/) | Test set | Recreate the first short blind exam with `node pdf-tests-fresh/generate.mjs OUT`. |
| [pdf-tests-fresh2/](../pdf-tests-fresh2/) | Test set | Recreate the second short blind exam with `node pdf-tests-fresh2/generate.mjs OUT`. |
| [pdf-tests-long/](../pdf-tests-long/) | Test set | Recreate the first long exam with `node pdf-tests-long/generate.mjs OUT`. |
| [pdf-tests-long2/](../pdf-tests-long2/) | Test set | Recreate the second long exam with `node pdf-tests-long2/generate.mjs OUT`. |
| [pdf-tests-long4/](../pdf-tests-long4/) | Test set | Recreate the third long exam with `node pdf-tests-long4/generate.mjs OUT`. |
| [pdf-tests-long5/](../pdf-tests-long5/) | Test set | Recreate the fourth long exam with `node pdf-tests-long5/generate.mjs OUT`. |
| [exam/](../exam/) | Evidence | Recompute the last two exams with `node exam/score.mjs long5`, or read how to run a new secret one. |
| [ideas/](../ideas/) | History and evidence | Read the [experiment index](../ideas/README.md) before opening frozen answers or retained research code. |
| [docs/](./) | Evidence and history | Read [Test coverage](TEST-COVERAGE.md) for the synthetic lab, the [retrospective](RETROSPECTIVE.md) for what was worth it, and [Baseline](BASELINE.md) for public-credit criteria. |
| [reports/](../reports/) | Evidence | Read reviewed condition receipts; rebuild their public view locally with `node scripts/build-report.mjs`. |
| [data/](../data/) | Evidence | Read the condition catalogue and challenges; they are inputs, not executable. |
| [examples/](../examples/) | Evidence | Read example submissions as illustrations, not as merged receipts. |
| [references/](../references/) | Evidence | List the project reference catalogue with `npm run refs`. |
| [src/](../src/) | Tool | View the public research site locally with `npm run dev` after installing its dependencies. |
| [scripts/](../scripts/) | Tool | Use the shared command-line tools, starting with `npm run test:pdf`. |
| [tests/](../tests/) | Test set | Check the local mission/report workflow with `node --test tests/mission.test.mjs` and the deploy guard with `npm run test:infra-guard`. |
| [.github/](../.github/) | Tool | Read issue and repository workflow configuration; it is not part of the offline PDF tests. |

This checkout has no `observations/` tree; when present it holds reviewed field evidence. The test-set keys and answers are public, so these sets are no longer unseen. Use disposable source copies for generation or verifier runs that write back into their own folders.

The PDF suite runner uses Node 24 built-ins, plus the installed PDF tools. It prints skips for missing executables or a missing original replay archive; it needs no npm install. To check local Markdown targets and relative module imports, run `node docs/check-repo-links.mjs` from the checkout root.
