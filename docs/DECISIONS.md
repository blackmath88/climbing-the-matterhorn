# Decisions

## D-001 — Minimal Effect/Foldkit/Alchemy experiment

- Status: **chosen for the starter experiment**, not an endorsement for every web project.
- Context: We want a real starting point to evaluate an Effect-native UI and Infrastructure-as-Effects without adopting a large application architecture.
- Choice: Foldkit's official SPA counter scaffold; Effect as its runtime; only a `Cloudflare.Website.Foldkit` resource in Alchemy; no API/database/auth/cloud deployment by default.
- Alternatives considered: conventional TanStack Start app; NolanGC's starter; RAT Stack; directly adapting Hazel Chat. Those remain reference options rather than imported dependencies.
- Consequences: small runnable code and straightforward tests; still subject to Effect/Foldkit/Alchemy version compatibility, and not a demonstration of persistence or IAM.
- Revisit when: an accepted Blackboard vertical slice needs persistence, collaboration or a real backend.
