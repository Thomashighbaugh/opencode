<!-- Parent: ../AGENTS.md -->

# hubs (V2 plugin package)

## Purpose

The hub menus as one OpenCode 2 plugin: subcommand routing, the vendored spec/rules/skill corpus,
the interactive picker, and a skills sidebar. Self-contained — nothing outside this directory is
required at runtime.

## Layout

| Path | Role |
| --- | --- |
| `index.ts` | Server part. Plain `{ id, setup }` object (no `@opencode/plugin` import). Registers skills via `ctx.skill.transform` and the `hubMenu` tool via `ctx.tool.transform`. |
| `tui.tsx` | TUI part. Per-hub slash commands + `ui.dialog.select` picker, `/hubs-settings`, and a `sidebar.content` panel with one block per hub menu. Left-click a hub row expands its subcommands inline; right-click opens the same picker dialog the MCP list uses. |
| `src/core.ts` | Registry + router. `route()` payloads match the V1 `hubMenu` tool; legacy `hub/sub` pairs resolve through `LEGACY_ROUTE_MAP`. |
| `tools/library/` | `hubDocs` document store: ingest/get/list/search/annotate/refresh/prune/migrate over `.opencode/context/library/`. Registered by `index.ts`; no separate plugin, no CLI, no network code. |
| `tools/loop/` | `loopContract` tool (start/check/attempt/verdict/status), the `fenceGuard` and `wallGuard` execute.before hooks, and `memory.ts`, which turns a settled contract into gotcha memories plus a `loop:<slug>` graph node and recalls earlier dead ends on start. |
| `src/loop.ts`, `src/tiers.ts`, `src/gate.ts`, `src/approvals.ts` | Pure core for loops: the contract and `decide()`, the path/command undo-tier table, the tier gate, and one-shot person approvals. |
| `src/skills.ts` | Vendored skill corpus, hub→skill mapping, token estimates, load-state extraction. |
| `src/agents.ts` | Vendored agents the subcommands delegate to, plus write-if-changed installation into the host `agents/` dir (`ctx.agent.transform` has no `add` in V2). |
| `data/` | Vendored: `hubs/**` (56 specs + registry), `hub-data.ts`, `legacy-routes.ts`, `state-utils.ts`, 11 `<hub>.ts` manifests, `rules/` (6 inlined rule files), `skills/` (64 cited skills), `agents/` (31 coupled agents). |
| `test/` | `bun test plugins/hubs` — registry, routing, legacy aliases, skill corpus, load parsing. |

## Invariants

- `src/` and `data/` import no OpenCode SDK — usable from a plugin, an MCP process, or a test.
- `route`, `status` and `resume` take the project root as an argument; `hubMenu` and the TUI picker pass `ctx.location.directory` on every call. `HUBS_PROJECT_ROOT` is only the fallback for callers without a root (scripts). It is process-global, so it cannot tell two projects in one host apart.
- Subcommand specs are canonical here, in `data/hubs/**`. Vendor copies of the six rules in `data/rules/` and the 64 cited skills live under `data/` — re-copy rather than edit in place.
- Payload parity is a hard requirement: `src/core.ts` must emit exactly what V1 `hubMenu route` emitted.

## Loop contracts

A loopContract fixes what "done" means before any code changes:

- green: checks that define done. { cmd, mustFailFirst: true } is a reproducing test that has to be seen failing first.
- fence: globs the loop may edit. fenceGuard rejects edit-family tool calls outside it. Paths under /tmp/opencode are exempt only when they are outside the project root.
- deadEnds: approaches already known to fail. On start, matching dead ends from memory.db are added.
- exit: defaults are 2 identical SAWs, 6 attempts, or 90 minutes. After that, the loop escalates to the user.

check runs the green checks and gates a green result on the undo tier of the changed files (src/tiers.ts):

| Tier | Needs |
| --- | --- |
| one-click | green |
| cleanup | green, a trace, and a @verifier verdict recorded after the last run (action=verdict by=verifier) |
| no-undo | green and a person: /hubs-approve loop <slug> in the TUI |

A path the table does not list counts as cleanup.

Publish commands (git push, npm/bun publish, gh release create, gh pr merge, gh repo delete) are blocked by wallGuard unless a person has granted a one-shot approval with /hubs-approve. An approval lasts 15 minutes and is used up by one command. Agents cannot write to .opencode/state/approvals/.

Known gap: the fence does not parse shell writes (>, tee, mv). It covers the edit-family tools only.

State lives in .opencode/state/loop/ (active.json plus <slug>.json). plugins/hooks/goal-turn.ts reads it as plain JSON to refuse [goal:complete] while a contract is open. This package imports nothing from outside it, so tools/loop/index.ts keeps its own shell-tool set instead of importing plugins/lib/tool-names.ts.

## V2 API notes

- Entrypoints resolve `<dir>/index` (server) and `<dir>/tui` (TUI) — `packages/plugin/src/host.ts`.
- Picker = `ui.dialog.select` with `search` + `actions`; MCP cannot render a chooser.
- A selected subcommand is submitted in two steps: the routed payload goes out as `ctx.client.session.synthetic({ text, description, delivery: "queue", resume: false })`, then `ctx.client.session.prompt({ text: <the user's task>, resume: true, delivery: "steer" })`. The model reads the spec; the transcript shows only the task. Hosts without `session.synthetic` fall back to a single prompt.
- `/hubs` and `/hubs-skills` were removed: the sidebar already shows menus and skills, and the index command only duplicated it. `/hubs-settings` and the per-hub commands remain.
- Agents cannot be registered by a plugin: `AgentEditor` exposes list/get/update/remove/default only. `installAgents()` writes the vendored files instead.
- Native skill mention insertion reuses the host `/skills` picker: dispatch `prompt.skills`, then `dialog.select.*`.

## Testing

```bash
bun test plugins/hubs
```

Runtime verification requires the V2 binary: `OPENCODE_DB=opencode-v2.db opencode2`.
