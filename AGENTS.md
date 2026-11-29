# OpenCode Hubs - Project Instructions

> Hub-based multi-agent orchestration for OpenCode

## Overview

- **1 primary agent** (`hubs`), the only entry point, plus **31 subagents** (`mode: subagent`).
- **74 global skills** in `skills/`, plus plugin-bundled skills (hubs, command-hooks, hooks,
  design-system) registered by their plugins via `ctx.skill.transform`; **30 TypeScript tools**
  (`tools/`, registered by `plugins/tools/`); **190 hub subcommand specs** across **10 hub menus**.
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

Context operations are manual (`/knowledge-hub`). Version control is automatic: the working tree is
committed once per turn at idle (`rules/auto-commit.md`). Never `git push` unless asked.

## Modes

Magic keywords (`ralph`, `autopilot`, `ultrawork`, `build me`, `create me`, ...) do **not**
auto-activate. Detect the keyword, propose the mode, wait for confirmation. `cancel` and `stop`
clear the active mode.

## Agents

`agents/` holds `hubs.md` plus 31 subagents. Agents named in a hub spec's `agent:` field live in
`plugins/hubs/data/agents/` and are installed by the plugin; edit the plugin copy, not a duplicate.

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

Menus carry a `-hub` suffix so they never collide with built-in slash commands (`/git`, `/plan`,
`/build`). Three deliberate exceptions: `/hub-setup` (the first command a newcomer types), `/goal`
and `/todo` (TUI-only).

| Command | # | Subcommands |
|--------|--:|-------------|
| `/hub-setup` | 29 | add, config-orchestrator, config, create, detect, doctor, edit, find-assets, find, info, init-resources, list, map-codebase, migrate-v2, package, prompt-simplifier, provision, recommend, refresh, remove, reset, scan, setup-status, setup, sync, tag, update, validate, verify |
| `/knowledge-hub` | 20 | capture, compact, compress, consolidate-telemetry, consume, context, context-audit, diff, expand, export, graph, memory, prune, recall, resume-memory, resume-memory-lean, secondbrain, session, vectorize, yt-transcript |
| `/research-hub` | 15 | analyst, analyze-patterns, compare, competitive-analysis, convention-extractor, deep-research, document-specialist, explore, extract-standards, library-docs, research, scientist, sciomc, tech-eval, web-research |
| `/think-hub` | 33 | adversarial-debate, bottom-up, brainstorm, cleanroom, constitution, ddd, decomposition, deep-dive, deep-thinker, double-diamond, effort-estimator, event-storming, grill, impact-mapping, improvements, deep, jtbd, lean-canvas, opro, plan-execute, plan-status, plan, pwf, ralplan, refine, requirements-analyzer, resume-thinking, rpikit, spark, spiral, story-mapping, top-down, tree-of-thoughts |
| `/build-hub` | 13 | arch-prep, architecture, brownfield, cleanup, executor, modernize, modularity, optimize, overhaul, pipeline, refactor, simplify, vibe-code |
| `/verify-hub` | 23 | antislop-audit, audit, code-review, converge, create-tests, critic, debugger, deep-bug-hunt, insights, organize, purge, qa-tester, retrospect, review, sandbox, sec-scan, security-reviewer, self-improve, sweep, tdd, test-engineer, tracer, workspace |
| `/orchestrate-hub` | 29 | autopilot, cc10x, ccg, consensus, delegate, devin, evolutionary, gastown, gsd, harden, hive-plan, hive, journal, maestro, metaswarm, pair, ralph, react, remediate, resume-orchestration, ruflo, run-status, self-assess, spec-driven, state-machine, subagent-driven, swarm, team, ultrawork |
| `/git-hub` | 9 | archive, commit, commit-drafter, gh, git-cleanup, git-master, git-stage-thread, pr, release |
| `/copyedit-hub` | 11 | agents-md, changelog, comms, copywrite, docs, humanize, naming, readme, readme-craft, voice, writer |
| `/runtime-hub` | 8 | runtime-doctor, runtime-flags, runtime-status, token-use-audit, token-use-coach, token-use-report, token-use-route, token-use-savings |

Old names still resolve through `LEGACY_ROUTE_MAP` in `plugins/hubs/data/hub-data.ts`:
`/init-project <sub>` and `/scaffold-hub <sub>` both route to `/hub-setup <sub>`.

### Routing

Each subcommand has a spec in `plugins/hubs/data/hubs/<hub>/<subcommand>.ts` holding
`detailedDescription`, `tools`, `rules`, `relatedSkills`, `examples`, and `warnings`.

- **Direct selection** (`/orchestrate-hub ralph`): `hubMenu route` returns the full spec in one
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
├── agents/              # hubs.md + 31 subagents
├── skills/              # 74 global skills; plugin-owned skills live in their plugin
├── tools/               # 30 TypeScript tools
├── rules/               # always-on and on-demand rules
├── plugins/             # hubs (memory + token efficiency), hooks, command-hooks, design-system, toon, todo, tools, ax-guard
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
