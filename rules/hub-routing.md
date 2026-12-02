---
name: hub-routing
description: Hub routing model and the menu-to-subcommand delegation table.
---

# Hub Routing Model

> Regenerate the delegation table with the `gen-routing-docs` tool, or from `plugins/hubs/src/core.ts`
> under bun. Node cannot `require` the vendored TypeScript data modules, so a `node`/`npx tsx` run
> fails to resolve `./hub-data` — use bun.

## How Routing Works

The hub routing system has two modes, chosen based on whether the user has already specified a subcommand:

### 1. Direct Selection (no routing needed)

When the user invokes a hub WITH a subcommand — e.g. `/orchestrate-hub ralph` or `/git-hub commit` — routing is already done. The `hubMenu` tool's `route` action loads ONLY that one subcommand's full spec from `plugins/hubs/data/hubs/<hub>/<subcommand>.ts` and returns it in a single response:

- `detailedDescription` — the exhaustive pattern/action explanation (1-3 paragraphs)
- `tools` — which tools the subcommand uses
- `rulesContent` — rule files inlined into the response (no follow-up reads needed)
- `relatedSkillMeta` — pointers to related skills (name, path, description)
- `examples` — non-obvious usage examples
- `warnings` — cost/risk warnings

This eliminates the follow-up `loadSkill` and rule-read calls that the old model required. The model gets everything in one tool response.

### 2. Routing Required (bare hub or natural language)

When the user invokes a a bare hub command (`/orchestrate-hub` with a natural-language task) or uses pure natural language with no command, routing IS needed. In this case, the `menu` action returns the slim subcommand list (label + short description + reminder only — no `detailedDescription`). The model picks the right subcommand from the slim list, then calls `route` to get the full spec.

### What the Slim Menu Contains

Each hub manifest (`plugins/hubs/data/<hub>.ts`) imports only the identity slice from `plugins/hubs/data/hubs/<hub>/index.ts`:
- `label` — the subcommand name
- `description` — short description for the model's routing view
- `reminder` — terse reminder for the TUI menu UI
- delegation pointer (`skill` / `agent` / `command` / `inline`)

The full `detailedDescription`, `tools`, `rules`, `relatedSkills`, `examples`, and `warnings` stay in the per-subcommand spec files and are only loaded on direct selection.

## File Layout

```
plugins/hubs/
├── index.ts                # Server part — registers the hubMenu tool
├── src/core.ts             # Registry + router (hubNames, hubSummaries, hub, route)
└── data/
    ├── hub-data.ts         # Types, loaders, HUB_FILE_MAP, SUBCOMMAND_DIR_MAP, LEGACY_ROUTE_MAP
    ├── <hub>.ts             # Thin manifest (11 files) — identity slice only
    ├── legacy-routes.ts    # NEW_ROUTE_MAP: old hub/sub name -> new hub/sub#mode
    └── hubs/
        ├── hubs-00-bootstrap/      # 7 subcommands, modes inside each spec
        ├── hubs-01-assets/         # 10
        ├── hubs-02-research/       # 5
        ├── hubs-03-think/          # 5
        ├── hubs-04-build/          # 4
        ├── hubs-05-verify/         # 5
        ├── hubs-06-run/            # 5
        ├── hubs-07-ship/           # 4
        ├── hubs-08-remember/       # 6
        ├── hubs-09-write/          # 2
        ├── hubs-10-observe/       # 3
        └── spec-registry.json
```

Subcommand index.ts files are generated. After adding, moving, or renaming a spec, regenerate them
and rebuild the registry with bun plugins/hubs/scripts/build-spec-registry.ts.

## Legacy Routing

`LEGACY_ROUTE_MAP` in `plugins/hubs/data/hub-data.ts` maps the pre-split `oldHub/oldSub` keys onto their current
`newHub/newSub` home, so `/project commit` still resolves to `/git-hub commit`. Retired with no
redirect: `project/pt-review`, `project/pt-audit`, `project/pt-debt`, `project/pt-gain` (ponytail
pattern) and `orchestrate/deep` (duplicate of `ideation/deep-dive`).

The 2026-10 re-homing pass moved subcommands to the hub that owns their activity (e.g. `journal` →
`orchestrate-hub`, `sweep` → `verify-hub`, `tracer` → `verify-hub`, `scan` renamed `sec-scan`).
A later 2026-10 pass moved the architecture cluster (`arch-prep`, `architecture`, `modularity`) out
of `design-hub` — where "design" ambiguously spanned visual UI/UX and project architecture — into
`build-hub`, alongside `refactor`/`modernize`/`overhaul`.
Every vacated `<hub>/<sub>` key was added to `LEGACY_ROUTE_MAP`, so a saved `/knowledge-hub resume`
prompt still resolves.

## Loop Contracts

The hubs-06-run loop modes (ralph and others), the ultraqa skill, and harden Phases 2 and 3 run on a loopContract (see plugins/hubs/AGENTS.md). loopContract action=check decides when the loop exits: green ends it, escalate:* goes to the user, and gated means following gate.next (a @verifier verdict or /hubs-approve). A reviewer's approval does not end the loop by itself; it is recorded as a verdict.


## Delegation Table (56 subcommands)

Modes are chosen with `--mode <id>`; `+x` entries are modifiers (`--x`).

| Hub | Subcommand | Delegation | Modes |
|-----|------------|------------|-------|
| `hubs-00-bootstrap` | `constitution` | inline |  |
| `hubs-00-bootstrap` | `doctor` | inline | install, runtime, references |
| `hubs-00-bootstrap` | `map` | inline | codebase, agents-md |
| `hubs-00-bootstrap` | `migrate` | hubs-setup |  |
| `hubs-00-bootstrap` | `refresh` | init-project |  |
| `hubs-00-bootstrap` | `reset` | inline |  |
| `hubs-00-bootstrap` | `setup` | inline | detect, recommend, provision, full, status |
| `hubs-01-assets` | `config` | inline | jsonc, orchestrator |
| `hubs-01-assets` | `edit` | inline | interactive, creator |
| `hubs-01-assets` | `find` | inline | local, registry |
| `hubs-01-assets` | `inspect` | inline | list, inventory, one |
| `hubs-01-assets` | `new` | inline | quick, full, init-dirs |
| `hubs-01-assets` | `package` | inline |  |
| `hubs-01-assets` | `prompt` | inline | simplify, opro |
| `hubs-01-assets` | `remove` | inline |  |
| `hubs-01-assets` | `sync` | inline |  |
| `hubs-01-assets` | `validate` | inline | structure, tags |
| `hubs-02-research` | `codebase` | inline | search, patterns, conventions, style-guide |
| `hubs-02-research` | `data` | @scientist |  |
| `hubs-02-research` | `evaluate` | inline | compare, tech, competitive |
| `hubs-02-research` | `lookup` | inline | library, external |
| `hubs-02-research` | `web` | inline | quick, multi, report, parallel |
| `hubs-03-think` | `challenge` | inline | grill, adversarial-debate, ralplan |
| `hubs-03-think` | `ideate` | inline | brainstorm, spark, refine, double-diamond, tree-of-thoughts, thinking-partner |
| `hubs-03-think` | `model` | inline | ddd, event-storming, top-down, bottom-up, cleanroom |
| `hubs-03-think` | `plan` | inline | interview, decomposition, spiral, rpikit, pwf, estimate, status |
| `hubs-03-think` | `requirements` | inline | interview, analyze, gap-analysis, jtbd, story-mapping, impact-mapping, lean-canvas |
| `hubs-04-build` | `architecture` | inline | friction, boundaries, prep |
| `hubs-04-build` | `implement` | inline | direct, prose-to-app, existing |
| `hubs-04-build` | `optimize` | inline |  |
| `hubs-04-build` | `refactor` | inline | restructure, simplify, modernize, deslop, naming |
| `hubs-05-verify` | `audit` | inline | health, security-scan, improvements, overhaul, convergence |
| `hubs-05-verify` | `debug` | inline | root-cause, trace, trace-then-spec |
| `hubs-05-verify` | `hygiene` | inline | gitignore, stale-runs, duplicates |
| `hubs-05-verify` | `review` | inline | changes, code, critic, security, bugs, slop |
| `hubs-05-verify` | `test` | inline | strategy, generate, tdd, qa |
| `hubs-06-run` | `delegate` | inline | delegate, cc10x, status; +harden, +journal |
| `hubs-06-run` | `loop` | inline | ralph, react, self-assess, evolutionary, autopilot, devin; +harden, +journal |
| `hubs-06-run` | `panel` | inline | consensus, ccg, pair; +harden, +journal |
| `hubs-06-run` | `pipeline` | inline | stages, maestro, gsd, spec-driven, state-machine, gastown, plan-execute; +harden, +journal |
| `hubs-06-run` | `swarm` | inline | team, swarm, hive, hive-plan, ruflo, metaswarm, ultrawork, subagent-driven; +harden, +journal |
| `hubs-07-ship` | `commit` | inline | draft, atomic, conventional, stage-thread |
| `hubs-07-ship` | `github` | inline | pr, ci-fix, raw |
| `hubs-07-ship` | `release` | inline | full, notes |
| `hubs-07-ship` | `tidy` | inline | branches, cleanup |
| `hubs-08-remember` | `capture` | inline | session, capture, memory, telemetry |
| `hubs-08-remember` | `context` | inline | harvest, audit, diff, export, graph, prune, kb-init |
| `hubs-08-remember` | `ingest` | inline | file, youtube |
| `hubs-08-remember` | `learn` | inline | retrospect, insights, promote |
| `hubs-08-remember` | `recall` | inline | search, reindex |
| `hubs-08-remember` | `window` | inline | compact, compress, expand |
| `hubs-09-write` | `copy` | inline | marketing, humanize, comms |
| `hubs-09-write` | `docs` | inline | readme-rewrite, readme-new, technical |
| `hubs-10-observe` | `sandbox` | inline |  |
| `hubs-10-observe` | `status` | inline | live, flags, breakdown |
| `hubs-10-observe` | `tokens` | inline | audit, coach, savings, route |
