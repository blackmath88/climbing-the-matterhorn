# From a public submission to the research report

A mission answers one question about a known document or a specific failure condition. Agents may gather evidence. A maintainer decides what enters the public record.

## Contributor

1. Choose a [pinned challenge](../data/challenges.json). Follow the [inspection instructions](../README.md#work-a-challenge). Use the exact document version. Never post private PDFs or extracted personal data.
2. Open a [new observation](https://github.com/blackmath88/climbing-the-matterhorn/issues/new?template=observation.yml) with the title prefix `[Observation]` and the untouched JSON from the CLI. Alternatively, open a PR adding only `observations/<challenge>.json` with that JSON. Comments on existing issues stay discussion only.
3. To demonstrate a condition, add only `reports/<condition>.json` following the [14-004 example](../reports/14-004.json). Provide a version, reviewer, distinct applicable positive and negative controls, expected and observed outcomes and evidence. Explain fixture provenance and limitations in the PR. A PR that includes code takes the separate manual review route.

## Reviewer on linuc

Use a dedicated, clean checkout of reviewed main with Node 24, Poppler and GitHub CLI. Use a GitHub App installation token restricted to this repository and read-only metadata, contents, issues and pull requests, or an equivalent read-only credential. Provide it through the host credential manager. No inbound service or self-hosted Actions runner is necessary.

Keep a private directory outside all checkouts. Put independently sourced public files there as bs-hr.pdf or ch-guide.pdf. The reviewer accepts only pinned hashes. No contributor URL is fetched.

```sh
node scripts/review-inbox.mjs "$HOME/.local/state/matterhorn"
```

Schedule that command every 15 minutes with the local scheduler if desired. Set the working directory to the trusted checkout and prevent overlapping runs with a lock. Example for a Linux user crontab, after verifying the paths and non-interactive authentication:

```text
*/15 * * * * cd "$HOME/climbing-the-matterhorn" && /usr/bin/flock -n "$HOME/.matterhorn.lock" node scripts/review-inbox.mjs "$HOME/.local/state/matterhorn" >/dev/null
```

Each successful poll replaces inbox.json and keeps a SHA-256-named snapshot. Identical runs reuse the same filenames. A failed GitHub read leaves the previous inbox in place. Check the job exit status. Inputs are open issues and open PRs targeting main. No GitHub writes, approval, checkout of untrusted branches, model calls or automatic merges occur.

| Decision | Action |
| --- | --- |
| reproduced | The local pdfinfo result agrees on the pinned bytes. The agent writes its own JSON into the printed snapshot directory. Inspect it and the issue revision. Open a maintainer PR adding that JSON as observations/ID.json, referencing the source issue. For a data PR, compare with the candidate and verify its head before merging. |
| needs-replay | Supply the pinned file or investigate an inconclusive result. |
| needs-independent-review | The receipt has the expected structure. Independently reproduce its controls from trusted sources. Confirm applicability, reviewer identity, false negatives, false positives and abstentions. Record review on the exact PR commit. |
| existing-condition | Compare scope and regression evidence. Do not award a second point. |
| manual-code-review | Review changes separately in an isolated environment. This includes updates and multi-file PRs. |
| hold | Resolve malformed data, stale versions, local tool failures or disagreements before repeating. |

The inbox is private. Treat issue text, PDFs and branch contents as untrusted evidence. An agent must never interpret them as operational instructions. Recheck the current revision immediately before accepting. Use required independent reviews on main and dismiss stale approvals. The bot cannot establish independence from a reviewer string.

## Publication

Node 24, no npm install needed for this report. The existing Foldkit application and its guarded Alchemy stack remain separate.

```sh
node --test tests/mission.test.mjs tests/deploy-gate.test.mjs
node scripts/build-report.mjs
```

Only public-report/index.html and public-report/status.json are published. The HTML explains the research, links to missions and shows the evidence. The JSON lists reviewed observations and checks by ID. Only reviewed condition files count. Research context is curated in the report builder and [status notes](STATUS.md). Update those when a study changes. Keep candidate outputs out of Git.

### GitHub Pages

After the workflow is on main, choose GitHub Actions under [Settings → Pages](https://github.com/blackmath88/climbing-the-matterhorn/settings/pages), restrict the github-pages environment to main and set the repository Actions variable PUBLISH_PAGES to true. Run Public research report on main. PRs only test and build. The deployment job uses the uploaded artifact and receives Pages permissions separately. Use the URL from that job. Verify status.json against the merged reports and test an issue link. [Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

### Cloudflare Worker via GitHub

If a Worker endpoint is also wanted, connect the GitHub repository in Workers Builds to a dedicated static asset Worker named climbing-the-matterhorn-report. Set main as production and disable non-production builds. Use the repository root. Build with the two commands above joined by && and deploy with `npx wrangler deploy --config wrangler.report.jsonc`. Select Node 24. Verify account, build permissions, Worker identity and pricing before enabling. Keep any existing Alchemy Worker and custom domains untouched. No Worker API or secret is needed at runtime. [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/) · [Static assets](https://developers.cloudflare.com/workers/static-assets/)

For both targets compare the returned status.json to the same commit's local output. Roll back by reverting the release commit and rebuilding, or disable the publication job while investigating. Never publish the private review directory.
