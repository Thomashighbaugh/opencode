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

Each hub manifest (`plugins/hubs/data/hub-<name>.ts`) imports only the identity slice from `plugins/hubs/data/hubs/<name>/index.ts`:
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
    ├── hub-<name>.ts       # Thin manifest (9 files) — identity slice only
    └── hubs/
        ├── hub-setup/        # 29 specs + index.ts
        ├── knowledge-hub/    # 24
        ├── research-hub/     # 15
        ├── think-hub/        # 33
        ├── build-hub/        # 13
        ├── verify-hub/       # 23
        ├── orchestrate-hub/  # 29
        ├── git-hub/          # 10
        ├── runtime-hub/      #  8
        └── spec-registry.json


Subcommand index.ts files are generated. After adding, moving, or renaming a spec, regenerate them
and rebuild the registry with bun plugins/hubs/scripts/build-spec-registry.ts.```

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

## Delegation Table (190 subcommands)

| Menu | Subcommand | Delegation |
|------|-----------|------------|
| `hub-setup` | `add` | inline |
| `hub-setup` | `config-orchestrator` | @config-orchestrator |
| `hub-setup` | `config` | opencode-configure |
| `hub-setup` | `create` | inline |
| `hub-setup` | `detect` | stack-detector |
| `hub-setup` | `doctor` | inline |
| `hub-setup` | `edit` | inline |
| `hub-setup` | `find-assets` | inline |
| `hub-setup` | `find` | inline |
| `hub-setup` | `info` | inline |
| `hub-setup` | `init-resources` | inline |
| `hub-setup` | `list` | inline |
| `hub-setup` | `map-codebase` | inline |
| `hub-setup` | `migrate-v2` | hubs-setup |
| `hub-setup` | `package` | inline |
| `hub-setup` | `prompt-simplifier` | @prompt-simplifier |
| `hub-setup` | `provision` | project-config-composer |
| `hub-setup` | `recommend` | stack-recommender |
| `hub-setup` | `refresh` | init-project |
| `hub-setup` | `remove` | inline |
| `hub-setup` | `reset` | inline |
| `hub-setup` | `scan` | inline |
| `hub-setup` | `setup-status` | inline |
| `hub-setup` | `setup` | init-project |
| `hub-setup` | `sync` | inline |
| `hub-setup` | `tag` | tag-resources |
| `hub-setup` | `update` | inline |
| `hub-setup` | `validate` | inline |
| `hub-setup` | `verify` | verify |
| `knowledge-hub` | `capture` | remember |
| `knowledge-hub` | `compact` | inline |
| `knowledge-hub` | `compress` | inline |
| `knowledge-hub` | `consolidate-telemetry` | inline |
| `knowledge-hub` | `consume` | inline |
| `knowledge-hub` | `context` | inline |
| `knowledge-hub` | `context-audit` | inline |
| `knowledge-hub` | `diff` | inline |
| `knowledge-hub` | `expand` | inline |
| `knowledge-hub` | `export` | inline |
| `knowledge-hub` | `graph` | graph-thinking |
| `knowledge-hub` | `memory` | remember |
| `knowledge-hub` | `prune` | inline |
| `knowledge-hub` | `recall` | inline |
| `knowledge-hub` | `resume-memory` | inline |
| `knowledge-hub` | `resume-memory-lean` | inline |
| `knowledge-hub` | `secondbrain` | inline |
| `knowledge-hub` | `session` | inline |
| `knowledge-hub` | `vectorize` | inline |
| `knowledge-hub` | `yt-transcript` | wiki |
| `research-hub` | `analyst` | @analyst |
| `research-hub` | `analyze-patterns` | inline |
| `research-hub` | `compare` | inline |
| `research-hub` | `competitive-analysis` | inline |
| `research-hub` | `convention-extractor` | @convention-extractor |
| `research-hub` | `deep-research` | inline |
| `research-hub` | `document-specialist` | @document-specialist |
| `research-hub` | `explore` | @explore |
| `research-hub` | `extract-standards` | code-standards-extractor |
| `research-hub` | `library-docs` | inline |
| `research-hub` | `research` | inline |
| `research-hub` | `scientist` | @scientist |
| `research-hub` | `sciomc` | sciomc |
| `research-hub` | `tech-eval` | inline |
| `research-hub` | `web-research` | inline |
| `think-hub` | `adversarial-debate` | inline |
| `think-hub` | `bottom-up` | inline |
| `think-hub` | `brainstorm` | inline |
| `think-hub` | `cleanroom` | inline |
| `think-hub` | `constitution` | inline |
| `think-hub` | `ddd` | inline |
| `think-hub` | `decomposition` | inline |
| `think-hub` | `deep-dive` | deep-dive |
| `think-hub` | `deep-thinker` | deep-thinker |
| `think-hub` | `double-diamond` | inline |
| `think-hub` | `effort-estimator` | @effort-estimator |
| `think-hub` | `event-storming` | inline |
| `think-hub` | `grill` | grilling |
| `think-hub` | `impact-mapping` | inline |
| `think-hub` | `improvements` | inline |
| `think-hub` | `deep` | deep-interview |
| `think-hub` | `jtbd` | inline |
| `think-hub` | `lean-canvas` | inline |
| `think-hub` | `opro` | opro |
| `think-hub` | `plan-execute` | plan-execute |
| `think-hub` | `plan-status` | inline |
| `think-hub` | `plan` | plan |
| `think-hub` | `pwf` | inline |
| `think-hub` | `ralplan` | ralplan |
| `think-hub` | `refine` | idea-refine |
| `think-hub` | `requirements-analyzer` | @requirements-analyzer |
| `think-hub` | `resume-thinking` | inline |
| `think-hub` | `rpikit` | inline |
| `think-hub` | `spark` | inline |
| `think-hub` | `spiral` | inline |
| `think-hub` | `story-mapping` | inline |
| `think-hub` | `top-down` | inline |
| `think-hub` | `tree-of-thoughts` | tree-of-thoughts |
| `build-hub` | `arch-prep` | architect |
| `build-hub` | `architecture` | improve-codebase-architecture |
| `build-hub` | `brownfield` | brownfield |
| `build-hub` | `cleanup` | ai-slop-cleaner |
| `build-hub` | `executor` | @executor |
| `build-hub` | `modernize` | code-simplification |
| `build-hub` | `modularity` | architect |
| `build-hub` | `optimize` | inline |
| `build-hub` | `overhaul` | overhaul |
| `build-hub` | `pipeline` | inline |
| `build-hub` | `refactor` | code-simplification |
| `build-hub` | `simplify` | code-simplification |
| `build-hub` | `vibe-code` | vibe-code |
| `verify-hub` | `antislop-audit` | inline |
| `verify-hub` | `audit` | inline |
| `verify-hub` | `code-review` | code-reviewer |
| `verify-hub` | `converge` | inline |
| `verify-hub` | `create-tests` | inline |
| `verify-hub` | `critic` | @critic |
| `verify-hub` | `debugger` | @debugger |
| `verify-hub` | `deep-bug-hunt` | inline |
| `verify-hub` | `insights` | insights |
| `verify-hub` | `organize` | file-organizer |
| `verify-hub` | `purge` | inline |
| `verify-hub` | `qa-tester` | @qa-tester |
| `verify-hub` | `retrospect` | inline |
| `verify-hub` | `review` | inline |
| `verify-hub` | `sandbox` | inline |
| `verify-hub` | `sec-scan` | inline |
| `verify-hub` | `security-reviewer` | @security-reviewer |
| `verify-hub` | `self-improve` | self-improvement |
| `verify-hub` | `sweep` | inline |
| `verify-hub` | `tdd` | inline |
| `verify-hub` | `test-engineer` | @test-engineer |
| `verify-hub` | `tracer` | @tracer |
| `verify-hub` | `workspace` | inline |
| `orchestrate-hub` | `autopilot` | autopilot |
| `orchestrate-hub` | `cc10x` | inline |
| `orchestrate-hub` | `ccg` | ccg |
| `orchestrate-hub` | `consensus` | inline |
| `orchestrate-hub` | `delegate` | opencode-delegate |
| `orchestrate-hub` | `devin` | inline |
| `orchestrate-hub` | `evolutionary` | inline |
| `orchestrate-hub` | `gastown` | inline |
| `orchestrate-hub` | `gsd` | inline |
| `orchestrate-hub` | `harden` | harden |
| `orchestrate-hub` | `hive-plan` | inline |
| `orchestrate-hub` | `hive` | hive-methodology |
| `orchestrate-hub` | `journal` | inline |
| `orchestrate-hub` | `maestro` | inline |
| `orchestrate-hub` | `metaswarm` | inline |
| `orchestrate-hub` | `pair` | inline |
| `orchestrate-hub` | `ralph` | ralph |
| `orchestrate-hub` | `react` | inline |
| `orchestrate-hub` | `remediate` | inline |
| `orchestrate-hub` | `resume-orchestration` | inline |
| `orchestrate-hub` | `ruflo` | inline |
| `orchestrate-hub` | `run-status` | inline |
| `orchestrate-hub` | `self-assess` | self-improve |
| `orchestrate-hub` | `spec-driven` | inline |
| `orchestrate-hub` | `state-machine` | inline |
| `orchestrate-hub` | `subagent-driven` | subagent-driven-development |
| `orchestrate-hub` | `swarm` | swarm |
| `orchestrate-hub` | `team` | team |
| `orchestrate-hub` | `ultrawork` | ultrawork |
| `git-hub` | `archive` | inline |
| `git-hub` | `commit` | conventional-commit |
| `git-hub` | `commit-drafter` | @commit-drafter |
| `git-hub` | `gh` | github-ops |
| `git-hub` | `git-cleanup` | inline |
| `git-hub` | `git-master` | @git-master |
| `git-hub` | `git-stage-thread` | inline |
| `git-hub` | `pr` | github-ops |
| `git-hub` | `release` | inline |
| `copyedit-hub` | `agents-md` | deepinit |
| `copyedit-hub` | `changelog` | changelog-generator |
| `copyedit-hub` | `comms` | professional-communication |
| `copyedit-hub` | `copywrite` | antislop-copywriting |
| `copyedit-hub` | `docs` | deepinit |
| `copyedit-hub` | `humanize` | humanizer |
| `copyedit-hub` | `naming` | naming-cheatsheet |
| `copyedit-hub` | `readme` | readme-updater |
| `copyedit-hub` | `readme-craft` | crafting-effective-readmes |
| `copyedit-hub` | `voice` | writer-memory |
| `copyedit-hub` | `writer` | @writer |
| `runtime-hub` | `runtime-doctor` | inline |
| `runtime-hub` | `runtime-flags` | inline |
| `runtime-hub` | `runtime-status` | inline |
| `runtime-hub` | `token-use-audit` | inline |
| `runtime-hub` | `token-use-coach` | inline |
| `runtime-hub` | `token-use-report` | inline |
| `runtime-hub` | `token-use-route` | inline |
| `runtime-hub` | `token-use-savings` | inline |
