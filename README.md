# Effect + Foldkit + Alchemy — agent-ready starter

A small, real TypeScript app with three independent concerns:

1. **Effect** for typed state, effects, errors and services.
2. **Foldkit** for the frontend's Model → Message → Update → View loop.
3. **Alchemy** for *optional* Infrastructure-as-Effects deployment to Cloudflare.

It starts with Foldkit's official counter scaffold, not an invented framework or a full chat system. The app runs locally **without any Cloudflare account**. The infrastructure declaration creates only a website; adding storage, auth and live resources is a later decision.

## Start locally

Requires Node.js 24 (recommended) and npm; the checked-in lockfile is the install source of truth.

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

Open the Vite URL shown in the terminal. The counter is deliberately small so you can inspect Foldkit's message/state model in [`src/main.ts`](src/main.ts), plus the generated story and DOM tests.

## Have your coding agent choose references

Agents begin at [`AGENTS.md`](AGENTS.md), read the generated [`FOLDKIT.md`](FOLDKIT.md) for framework conventions and use [`docs/REFERENCE-ROUTER.md`](docs/REFERENCE-ROUTER.md) when a choice needs research.

```bash
python3 scripts/references.py list --tag ui
python3 scripts/references.py list --tag infra
python3 scripts/references.py show hazel
python3 scripts/references.py check
```

The [16-entry catalog](references/catalog.json) includes official Effect and Foldkit skills, Alchemy documentation and Domain, Hazel Chat, RAT Stack, a Foldkit+Alchemy starter, source-inspection tooling, and a TanStack alternative. Its purpose is **read → shortlist → verify → decide → record**, not automatic installation or delegation. Python 3 is needed only for the optional offline lookup script; a coding agent can read the JSON directly.

Unlike the upstream generator's default, this copy omits its auto-starting `.mcp.json` and `@foldkit/devtools-mcp` dependency **and disables the Vite plugin's implicit MCP relay** (`devToolsMcpPort: false`). The runtime Foldkit devtools remain available; an MCP integration is a separate opt-in choice.

## Infrastructure: explicitly optional

[`alchemy.run.ts`](alchemy.run.ts) uses the current `Cloudflare.Website.Foldkit` resource. Ordinary `npm run dev`, `npm test` and `npm run build` never invoke Alchemy.

```bash
npm run infra:dev
```

According to [Alchemy's local-development documentation](https://alchemy.run/cloudflare/local-development/), the website resource runs its Vite dev server locally. **Inspect your resource graph before adding other resources**: unsupported local providers or explicit remote resources can contact the real cloud even in dev.

Remote deployment is **not** part of setup or tests. Before considering it:

1. Rename the npm package and choose a project-specific Alchemy stack name. Check provider account, stage, identity, permissions, cost, region and cleanup policy.
2. Review the resource declarations and obtain explicit approval to provision them. Nothing in an agent reference is deployment permission.
3. For a deliberate deployment only, set `ALCHEMY_STACK_NAME` to a unique lowercase slug and `ALLOW_EXPERIMENTAL_DEPLOY=yes`, then run `npm run infra:deploy`. The command blocks CI and unchanged template names. This is a guardrail, **not** a cloud IAM authorization mechanism.

No deployment credentials, tokens, `.env` values, production data or cloud resources are included.

## Versions and upstream provenance

Generated using [`create-foldkit-app@0.41.0`](https://github.com/foldkit/foldkit/tree/main/packages/create-foldkit-app) with `--rendering spa --example counter`, then added the official Alchemy Foldkit resource. Tested locally on 2026-11-18 with:

| Concern | Selected version |
| --- | --- |
| `effect` / `@effect/platform-*` | 4.1.4 |
| `foldkit` / `@foldkit/ui` / `@foldkit/devtools` | 0.170.0 |
| `@foldkit/vite-plugin` | 0.29.0 |
| `alchemy` / `@alchemy.run/cloudflare` / frontend frameworks | 2.0.0-beta.87 |

Alchemy's beta currently requires Effect `^4.1.4`; this starter aligns the generator's Effect `4.1.0` pin accordingly. The framework and infrastructure libraries are evolving: use the checked-in `package-lock.json`, inspect release notes before upgrades and rerun tests. Upstream examples are references, not version guarantees.

Sources: [Foldkit generator](https://github.com/foldkit/foldkit/blob/main/packages/create-foldkit-app/README.md), [Alchemy Foldkit guide](https://alchemy.run/cloudflare/frontend/foldkit/), [Effect skills](https://github.com/Effect-TS/skills), [Hazel Chat](https://github.com/MapleTechLabs/hazel).

## Create a new project from this template

Once published as a GitHub *template repository*, choose **Use this template** → **Create a new repository**. Set its actual visibility and license deliberately. After cloning, change the package name and project-specific stack name before any cloud deployment.

The example does not create a GitHub repository, make agent permissions portable, or grant any cloud account access on its own. This starter is deliberately separate from the framework-neutral [`project-template`](https://github.com/blackmath88/project-template).

## Next real slice

Replace the counter with one small workflow: a proposed change, explicit acceptance, a rendered update, and an automated acceptance test. Add a typed Effect service and an Alchemy resource only when that workflow actually needs them. [Blackboard's related experiment](https://github.com/blackmath88/blackboard-nextgenui/issues/13) is a possible proving ground.

## Research backlog — reusable corner geometry (2026-12-02)

Status: optional future design-system primitive; no dependency or scaffold change. Syntax #1059, [Google Cooked with Neon](https://syntax.fm/show/1059/google-cooked-with-neon), 2026-11-30 (listener research lead; linked transcript could not be retrieved, so exact discussion and timestamp are unverified).

- Candidate sources: [CSS corner-shape](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/corner-shape), [superellipse()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/superellipse).
- After validation in Foldkit Design Studio, consider a small typed geometry contract (radius, curve/preset, optional cut depth) and progressive enhancement for round, beveled, squircle and concave corners. Keep ordinary border-radius as the fallback; use pure deterministic SVG/Bézier geometry only if native CSS cannot express the chosen shape.
- Check nested corner alignment, borders, shadows, focus visibility, pointer hit targets and responsive rendering. Validate bounded inputs; do not accept arbitrary generated CSS or script. Keep the default counter scaffold, dependency set and infrastructure untouched until an explicit implementation decision.
