# Agent-native Foldkit applications — exploration (2026-11-26)

Status: proposed optional extension, not adopted or compatibility-tested.

## Two distinct workflows

Building a Foldkit app: AGENTS.md, FOLDKIT.md, reference router, upstream examples, Effect skills and foldcn. Official @foldkit/devtools-mcp is optional development instrumentation for inspecting and debugging running apps; it is not the application agent contract.

Interacting with a running Foldkit app: the community foldkit-agent package defines a typed context and capability contract; foldkit-agent-mcp adapts that contract to external MCP clients; foldkit-agent-webmcp is a potential browser-facing adapter. These are not coding documentation servers or app generators. Verify the exact APIs, package provenance, peer dependencies and transport support before installation.

References:
- https://www.npmjs.com/package/foldkit-agent
- https://www.npmjs.com/package/foldkit-agent-mcp
- https://www.npmjs.com/package/foldkit-agent-webmcp
- https://www.npmjs.com/package/@foldkit/devtools-mcp

## Architecture hypothesis

Human UI and authorized agent capabilities should converge on the same domain commands, validation and transition rules. Foldkit Model/Message/Update/View remains the frontend architecture; Effect services own external effects and durable domain state where needed. Do not assume a browser-local model is a durable server or a security boundary. The transport must not become a second business logic implementation.

Candidate applications: TAKT (read today, create/complete tasks), Blackboard (authorized workspace operations), case/project management (evidence and decision workflows). Keep the starter counter and normal build workflow unchanged.

## Smallest experiment

In an isolated example, expose a synthetic task list with read context and one typed completion action. Test human and MCP actions against the same transition rules and observable state. Test invalid inputs, unauthorized actions, repeated requests, disconnected clients and history. Decide how the adapter reaches authoritative state before choosing transport. Compare with an ordinary Effect MCP service rather than assuming this adapter replaces it.

Current baseline from README/package.json: Foldkit 0.170.0, Effect 4.1.4, Vite plugin 0.29.0. Inspect current lockfile and package peer dependencies, pin compatible versions in the experiment, run typecheck/tests/build and record results. No compatibility or test-pass claim yet.

## Trust boundaries

Keep the template's existing opt-in policy: no automatic MCP startup, no implicit Vite relay (devToolsMcpPort: false), no remote deployment. Use loopback and synthetic data initially. Separate developer inspection powers from production capabilities. Expose minimal context, validate and authorize server-side, require explicit approval for sensitive effects, and verify denied actions produce no state changes. Treat tool output and application content as untrusted data, not instruction authority. Do not expose secrets or unrestricted message dispatch. Remove test credentials and stop the relay after the experiment.

Graduation requires a working example, reviewed dependency compatibility, explicit authorization and transport design, and documented acceptance tests. No changes to baseline dependencies or runtime are authorized by this note.
