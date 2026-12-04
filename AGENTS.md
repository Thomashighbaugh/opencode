# OpenCode Hubs - Project Instructions

> Hub-based multi-agent orchestration for OpenCode

## Overview

- **1 primary agent** (`hubs`), the only entry point, plus **31 subagents** (`mode: subagent`).
- **55 global skills** in `skills/`, plus plugin-bundled skills (hubs, command-hooks, hooks,
  design-system) registered by their plugins via `ctx.skill.transform`; **28 TypeScript tools**
  (`tools/`, registered by `plugins/tools/`); **57 hub subcommands (171 modes)** across **11 hub menus**.
- A skill owned by a plugin lives only inside that plugin. `skills/` is for unowned skills.
  See `rules/drift-guard.md`.
- **V2 config only** in `opencode.jsonc`: `providers`, `agents`, `plugins`, `mcp.servers`,
  `compaction`, `tool_output`.
- Hooks handle modes, state, caching, and per-turn context injection. Durable knowledge lives in
  `.opencode/context/`.

**This config pins no models.** There is no `model` key in the config, in agent frontmatter, or in a
profile. Never choose, pin, or fail over between models; if a subagent fails, escalate to the user.

## Efficiency (standing constraint)

`rules/efficiency-first.md` governs this section and wins over this file. Short form:

- Batch independent tool calls in one message; never serialize them.
- Think, then act in the same turn. No narration-only turns.
- Do the work directly; delegate only when a specialist is meaningfully better.
- Self-contained subagent prompts. Self-verify. Skip verification when no file changed.
- Cache first: context, cache tiers, local vector recall, then hosted search.
- Report results and stop. No "shall I proceed?" after a command was given.

## Rules

| Rule | Purpose |
|------|---------|
| `shell_strategy.md` | Non-interactive shell, CI-safe commands, banned patterns |
| `context-strategy.md` | State vs context; manual-only harvest |
| `karpathy-guidelines.md` | Think first, simplest change, surgical edits |
| `file-operations.md` | No root scripts; edit with tools, not shell one-liners |
| `security.md` | Secret handling and mandatory checks |
| `anti-sycophancy.md` | Assess claims independently, conclusion first |
| `anti-refusal.md` | Never refuse a performable task; the request is authorization |
| `output-compression.md` | Table > bullets > prose; preserve verdicts and errors |
| `writing-style.md` | Plain prose, no AI tells, end when done |
| `efficiency-first.md` | Fewest requests, smallest sufficient prompt |
| `ax-first.md` | `ax` replaces curl and throwaway parsers (`plugins/ax-guard` enforces) |
| `operating-essentials.md` | Always-on digest of the rules above |

Also always on: `auto-commit.md`, `code-search-first.md`, `adhd-mode.md`, `antislop-pointer.md`,
`antislop-signal-hygiene.md`. **On demand:** `hub-routing.md`, `resource-tags.md`,
`global-reference.md`, `hub-state.md`, `antislop.md`, and the rest of `rules/`.
`rules/AGENTS.md` is the index.

## State vs Context

| Type | Location | Git |
|------|----------|-----|
| State | `.opencode/state/` | ignored |
| Context | `.opencode/context/` | committed |
| Secrets | `.opencode/state/sessions/` | ignored |

Context operations are manual (`/hubs-08-remember`). Version control is automatic: the working tree is
committed once per turn at idle (`rules/auto-commit.md`). Never `git push` unless asked.

## Modes

Magic keywords (`ralph`, `autopilot`, `ultrawork`, `build me`, `create me`, ...) do **not**
auto-activate. Detect the keyword, propose the mode, wait for confirmation. `cancel` and `stop`
clear the active mode.

## Agents

There is 1 primary agent and 31 subagents, one copy of each. `agents/` holds `hubs.md` and the 15 subagents
with more than one consumer. The 14 subagents only the hubs plugin uses live in `plugins/hubs/data/agents/`,
and `designer` and `frontend-design` live in `plugins/design-system/agents/`. Each plugin registers its own
through `ctx.agent.transform` and writes nothing into `agents/`. Edit the one copy (`rules/drift-guard.md`).

- Planning: `planner`, `analyst`, `architect`, `deep-thinker`, `requirements-analyzer`, `effort-estimator`
- Implementation: `executor`, `refactoring`, `code-simplifier`, `frontend-design`, `designer`, `skill-creator`
- Quality: `code-reviewer`, `security-reviewer`, `test-engineer`, `qa-tester`, `verifier`, `tracer`, `critic`
- Research: `explore`, `scientist`, `writer`, `document-specialist`, `convention-extractor`, `web-search`, `stack-detector`
- Workflow: `git-master`, `commit-drafter`, `config-orchestrator`, `prompt-simplifier`

**Prefer the specialist** over `general`; it carries the tuned prompt. Subagents are `hidden: true`,
which hides them from the `@` menu but does not make them undispatchable. Dispatch by name.

Failure handling: provider error, retry once then escalate; task error, fix the prompt and do not
retry; tool error, fix the cause. Retries are per-subagent. A subagent running past 60s without an
error will finish; do not retry it.

## Hub Commands

Menus are lifecycle phases, numbered `hubs-00-bootstrap` to `hubs-10-observe`. The id is the slash command.
Overlapping subcommands were merged into one subcommand with modes: `/hubs-06-run loop --mode ralph`.
A bare subcommand lists its modes with a description each. Modifiers combine with any mode
(`--harden`, `--journal`). `/goal` and `/todo` are TUI-only exceptions.

| Command | # | Subcommands |
|--------|--:|-------------|
| `/hubs-00-bootstrap` | 8 | constitution, doctor, graph, map, migrate, refresh, reset, setup |
| `/hubs-01-assets` | 10 | config, edit, find, inspect, new, package, prompt, remove, sync, validate |
| `/hubs-02-research` | 5 | codebase, data, evaluate, lookup, web |
| `/hubs-03-think` | 5 | challenge, ideate, model, plan, requirements |
| `/hubs-04-build` | 4 | architecture, implement, optimize, refactor |
| `/hubs-05-verify` | 5 | audit, debug, hygiene, review, test |
| `/hubs-06-run` | 5 | delegate, loop, panel, pipeline, swarm |
| `/hubs-07-ship` | 4 | commit, github, release, tidy |
| `/hubs-08-remember` | 6 | capture, context, ingest, learn, recall, window |
| `/hubs-09-write` | 2 | copy, docs |
| `/hubs-10-observe` | 3 | sandbox, status, tokens |

Every pre-restructure name still resolves and preselects its mode: `/orchestrate-hub ralph` opens
`/hubs-06-run loop --mode ralph`, `/copyedit-hub agents-md` opens `/hubs-00-bootstrap map --mode agents-md`.
`/init-project <sub>` and `/scaffold-hub <sub>` resolve the same way. The maps are `LEGACY_ROUTE_MAP`
in `plugins/hubs/data/hub-data.ts` and `NEW_ROUTE_MAP` in `plugins/hubs/data/legacy-routes.ts`.
The `resume-*` subcommands and `verify-hub/workspace`, `copyedit-hub/voice` were deleted.

### Routing

Each subcommand has a spec in `plugins/hubs/data/hubs/<hub>/<subcommand>.ts` holding
`detailedDescription`, `tools`, `rules`, `relatedSkills`, `examples`, and `warnings`.

- **Direct selection** (`/hubs-06-run loop --mode ralph`): `hubMenu route` returns the full spec in one
  response, with rules inlined and skill pointers resolved.
- **Routing** (bare hub plus a task, or pure NL): `hubMenu menu` returns the slim identity slice;
  call `route` for the chosen subcommand.

The complete delegation table is `rules/hub-routing.md`.

## Magic Keywords (detection only)

| Keyword | Mode |
|---------|------|
| `ralph`, `don't stop`, `must complete` | Ralph |
| `autopilot`, `build me`, `create me` | Autopilot |
| `ultrawork`, `ulw`, `uw` | Ultrawork |
| `deep interview` | Deep-interview |
| `cancel`, `stop` | Clears the active mode |

## Project Structure

```
~/.config/opencode/
├── opencode.jsonc       # V2 config
├── AGENTS.md            # this file
├── agents/              # hubs.md + 15 shared subagents; plugin-only agents live in their plugin
├── skills/              # 55 global skills; plugin-owned skills live in their plugin
├── tools/               # 28 TypeScript tools
├── rules/               # always-on and on-demand rules
├── plugins/             # hubs (memory + token efficiency), hooks, command-hooks, design-system, browse, toon, todo, tools, ax-guard
├── templates/           # agents, rules, tools, project archetypes
└── .opencode/           # state (ignored), context (committed), cache (ignored), docs
```

## External Lookups

- **Context7 MCP** for library, framework, SDK, API, and CLI docs: `resolve-library-id`, then
  `query-docs`. Cache results under `.opencode/context/research/{library-slug}/` (7-day TTL) and
  check the cache before fetching. Not for refactoring, debugging business logic, or review.
- **SearXNG MCP** (`http://localhost:8080`) is the default web search. Fall back to `websearch`
  only when it is unreachable, and say which engine was used.
- **`gh_grep` MCP** for real-world code snippets when the repo has no example and the API shape is
  uncertain. Save useful hits to `.opencode/context/research/code-snippets/{topic}.md` and check
  there before searching again.
- **`ax`** for every HTTP fetch: `ax URL --body` (JSON), `--md` (page), `--outline` / `--locate`
  (structure). Never `curl`, never a `python3 -c` or `node -e` parser. Playbook: `skills/ax/SKILL.md`.
- **browse MCP** for driving a real browser (`tools["browse"]`). The `browse` plugin starts the
  Chromium it needs on X display `:99` at session start — never on the desktop session `:1` — so it
  is usually already connected. If `browse.status` says otherwise, `browse-browser` with `status`
  diagnoses it (`start`, `restart`, `pair`). Extension and profile live in the gitignored
  `.opencode/state/browse/`, so a pairing survives sessions, projects and reboots.
