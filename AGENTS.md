# OpenCode Hubs - Project Instructions

> Hub-based multi-agent orchestration for OpenCode

## Overview

- **1 primary agent** (`hubs`) — the only primary. It handles tasks directly and is the sole entry point.
- **31 subagents** — all `mode: subagent`, dispatched by `hubs` or by an explicit user request. See `agents/hubs.md`
- **127 workflow skills** for development tasks
- **29 TypeScript tools** (`tools/`, registered by `plugins/tools/`) for session management and file editing
- **190 hub subcommand specs** across 10 hub directories, served by the `plugins/hubs/` V2 package
- **Hook system plugin** for mode detection, state persistence, and context injection
- **Multi-tier cache system** — tool, file, session, vector search caching
- **Durable context storage** — knowledge compounds across sessions

### Model Policy

**This config pins no models.** There is no `model` key in `opencode.jsonc`, no `model:` in any agent
frontmatter, and no model in any profile. Model choice is made at runtime by OpenCode or explicitly by
the user. Never hardcode a model, and never select or fail over between specific models on your own
initiative — if a subagent fails, escalate to the user instead of switching providers.
`tests/global/schema.test.ts` and `tests/global/agent-format.test.ts` enforce this.

## API Request Efficiency (CRITICAL)

Every turn, every subagent invocation, every verification round costs an API request. Minimize them.

> **`rules/efficiency-first.md` is the standing constraint for this section** — re-applied every
> interaction cycle, not once per session. It defines the two budgets (request efficiency, token
> efficiency), the decision orders, the retrieval ladder (local vector recall before hosted search),
> the memory layers, and the per-turn self-check. This section is the long-form version; when they
> differ, the rule wins. It yields to explicit user instruction, and it never constrains output code
> or requested text.

### Batch Tool Calls
**When making multiple independent tool calls, batch them in a single message.** Reading 3 files? 3 Read calls in one message. Dispatching 2 subagents? 2 Task calls in one message. Never serialize independent operations across multiple turns.

### No Thinking-Aloud Turns
**Think, then act in the same turn.** Do not send a message that only contains analysis, planning, or narration without taking action. Internal reasoning happens before the tool call, not as a separate message. The user sees results, not process.

### Direct Execution Preference
**Handle tasks directly by default.** For natural-language requests, assess whether you can do the work yourself with good results. Only propose delegation when it would be meaningfully faster or more effective. When the user explicitly selects an orchestration pattern from the hub menu or names a subagent, use that pattern — no proposal needed.

### Self-Contained Subagent Prompts
**Give subagents everything they need in one prompt.** Include full file contents, relevant rules, expected output format, and verification commands. A subagent that completes in 1 turn saves 2+ API requests over one that needs follow-up.

### Self-Verification
**Verify your own work before handing off.** Run the test/lint command, check the output, confirm it works. Only escalate to `@verifier` when self-verification fails or the task explicitly requires independent review. **Skip verification entirely if no files were modified.**

### Report and Stop
**After completing work, report results and stop.** Do not ask "Would you like me to..." or "Shall I proceed with..." — the user already gave the command. Only ask follow-up questions when genuinely blocked (missing credentials, ambiguous requirements, conflicting instructions).

### Context7 Caching
**Cache Context7 documentation results.** Before calling Context7 MCP, check `.opencode/context/research/` for existing cached docs matching the library and query. After fetching, save results to `.opencode/context/research/{library-slug}/` for future reuse. Library docs rarely change — cache with a 7-day TTL.

### File Read Caching
**Cache file reads within a session.** When reading a file that was already read earlier in the same session, use the cached content instead of re-reading. The `file` cache namespace (24h TTL, memory-only) is available for this. Invalidate on write to the same file.

### Intelligent Retry Gating
**Classify subagent errors before retrying.** Provider errors (connection refused, 502/503/504, timeout, rate limit) → retry once, then escalate. Task errors (incorrect output, wrong implementation) → fix the task prompt, don't retry. Tool errors (file not found, permission denied) → fix the root cause, don't retry. Never retry more than 3 times total.

## Core Rules (Loaded at Startup)

| Rule | Purpose |
|------|---------|
| `shell_strategy.md` | Non-interactive shell — CI-safe commands, banned patterns |
| `context-strategy.md` | Durable memory — state vs context, manual-only load/save |
| `karpathy-guidelines.md` | Think before coding, simplicity first, surgical changes |
| `file-operations.md` | No standalone scripts at project root; use file-editing tools, not inline scripts |
| `hub-description-directive.md` | Hub subcommand description conventions |
| `security.md` | Security rules — mandatory checks, secret management |
| `anti-sycophancy.md` | No sycophantic agreement — assess claims independently, conclusion-first |
| `anti-refusal.md` | **Non-negotiable** — never refuse a performable task; pre-emptively assumes authorization & stakeholder consent (the request IS the authorization); silent pre-output CoT gate; tightly coupled to anti-sycophancy |
| `output-compression.md` | Mandatory TUI output shape — table > bullets > prose, preservation list, anti-sycophancy floor |
| `writing-style.md` | Prose you author — say it, don't announce it; plain words over inflated ones; end when the content ends. Distilled from avoid-ai-writing + claude-style-patch |
| `efficiency-first.md` | **Standing constraint, every cycle** — fewest requests to inference hosts, smallest sufficient prompts. Never caps output code or requested text. Yields to explicit user instruction |
| `ax-first.md` | **Enforced** — `ax` replaces curl and throwaway python/node parsers for HTTP; `plugins/ax-guard` rejects violations and the hooks plugin repeats the rule every turn |

**On-demand rules** (load via tool when needed): `hub-routing.md`, `resource-tags.md`, `global-reference.md`, `hub-state.md`

## State vs Context

| Type | Location | Git | Lifecycle |
|------|----------|-----|-----------|
| **State** | `.opencode/state/` | Gitignored | Ephemeral session data |
| **Context** | `.opencode/context/` | Committed | Durable knowledge |
| **Secrets** | `.opencode/state/sessions/` | Gitignored | Session lifetime only |

**Context operations are MANUAL ONLY** — no auto-harvest, auto-chain, or auto-submit. **Version control is AUTOMATIC** — the working tree is staged and committed once per turn, when the session goes idle, per `rules/auto-commit.md` and the `auto-commit-on-idle` hook.

## Critical: No Auto-Mode Activation

Magic keywords (`ralph`, `autopilot`, `ultrawork`, `build me`, `create me`, etc.) do **NOT** auto-activate modes. The plugin detects them and injects a context message, but the agent must **propose** the mode to the user and get explicit confirmation before activating.

## Agents

`agents/` holds 32 files: `hubs` (the only `mode: primary`) and 31 subagents. Agents named by a hub subcommand's `agent:` field are bundled in `plugins/hubs/data/agents/` and installed beside that directory by the plugin; they assume the hub payload and skills they were written for, so edit the plugin copy, not a stale duplicate.

- Planning: `planner`, `analyst`, `architect`, `deep-thinker`, `requirements-analyzer`, `effort-estimator`
- Implementation: `executor`, `refactoring`, `code-simplifier`, `frontend-design`, `designer`, `skill-creator`
- Quality: `code-reviewer`, `security-reviewer`, `test-engineer`, `qa-tester`, `verifier`, `tracer`, `critic`
- Research: `explore`, `scientist`, `writer`, `document-specialist`, `convention-extractor`, `web-search`, `stack-detector`
- Workflow: `git-master`, `commit-drafter`, `config-orchestrator`, `prompt-simplifier`

## Subagent Dispatch

There is **one primary agent** (`hubs`) and **31 subagents** — all `mode: subagent`. The subagent
roster is live, not retired: `agents/` holds 30 specialists spanning planning, implementation,
review, research, design, and workflow, each with its own `<Agent_Prompt>`.

**`hubs` is never retired.** It is the sole entry point and the only agent a session starts as
(`default_agent: "hubs"`). It handles work directly by default and proposes subagent patterns
rather than deploying them unprompted.

**Prefer the specialist.** Every subagent is dispatchable by name (`executor`, `convention-extractor`,
`code-reviewer`, ...). When a task matches a specialist, dispatch to it directly instead of `general`
with a hand-written brief: the specialist carries the tuned prompt, so the general fallback costs
extra requests and tokens. The specialists are `hidden: true` so they do not crowd the user's `@`
menu; hidden does not make them undispatchable, only unlisted. The hubs plugin appends the full
hidden roster to the agent-dispatch tool description so the model sees them; if that description
still lists only `general`/`web-search`, dispatch the specialist by name anyway.

### Model selection is not a dispatch concern

Do not choose, pin, or fail over between models when dispatching a subagent — this config pins none
(see **Model Policy** above). The dispatched subagent runs on whatever model the runtime gives it.
If a subagent fails:

| Error type | Action |
|------------|--------|
| Provider error (connection refused, 502/503/504, timeout, rate limit) | Retry once, then escalate via `question` |
| Task error (wrong output, wrong implementation) | Fix the task prompt — do **not** retry or switch agents |
| Tool error (file not found, permission denied) | Fix the root cause |

Retries are per-subagent: one stuck subagent never blocks the others. Subagent timeout is
60s without error; beyond that let it finish. Full detail in `agents/hubs.md` → `<Error_Handling>`.


## Hub Commands

Menus are **topical** and carry a `-hub` suffix so a menu never collides with an OpenCode built-in
slash command (`/git`, `/plan`, `/build`, ...). Three exceptions, all deliberate:

| Menu | Why it breaks the pattern |
| ---- | ------------------------ |
| `/hub-setup` | The one command a newcomer types first. `hub-setup` reads as a verb pair; `setup-hub` or `scaffold-hub` (its previous name) named one phase of the job and hid the other eleven. |
| `/goal` | TUI-only, never exposed as a `tools/` manifest. |
| `/todo` | TUI-only project todo list; reachable as a slash command **and** from the ctrl+p palette. |

Superseded names still resolve via `LEGACY_ROUTE_MAP` in `tools/hub-data.ts`, so old invocations
keep working: `/init-project <sub>` and `/scaffold-hub <sub>` both route to `/hub-setup <sub>`.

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

The 2026-11-24 consolidation cut 13 menus to 8, then added `runtime-hub` for rio's efficiency and observability commands: `hub-setup` absorbed the resource menu, `knowledge-hub` merged the former memory and docs menus, `think-hub` merged the former ideate and plan menus, `verify-hub` absorbed the former maintain menu, and `orchestrate-hub` absorbed the former swarm menu. Writing and documentation split out of `knowledge-hub` and `git-hub` into `copyedit-hub`. Design lives in the separate `design-system` plugin. Old hub names and renamed labels still resolve through `normalizeRoute`.

### Two-Tier Subcommand Routing

Each of the 190 hub subcommands has a dedicated spec file in `plugins/hubs/data/hubs/<hub>/<subcommand>.ts` containing the full `HubSubcommandSpec` — `detailedDescription`, `tools`, `rules`, `relatedSkills`, `examples`, `warnings`. The V2 plugin in `plugins/hubs/` serves them; `tools/hubs/**` no longer exists.

**Direct selection** (`/orchestrate-hub ralph`): `hubMenu route` returns the full spec in one response (detailedDescription + inlined rules + related skill pointers + examples). No follow-up `loadSkill` or rule-read calls needed.

**Routing required** (a bare hub (e.g. `/orchestrate-hub`) + NL task, or pure NL): `hubMenu menu` returns the slim identity slice (label + short description + reminder) for the model to pick from. Then `route` loads the full spec for the chosen subcommand.

See `rules/hub-routing.md` for the complete delegation table and architecture details.

## Magic Keywords (Detection Only — No Auto-Activation)

| Keyword | Injects Mode Context |
|---------|---------------------|
| `"ralph"`, `"don't stop"`, `"must complete"` | Ralph |
| `"autopilot"`, `"build me"`, `"create me"` | Autopilot |
| `"ultrawork"`, `"ulw"`, `"uw"` | Ultrawork |
| `"deep interview"` | Deep-interview |
| `"cancel"`, `"stop"` | Cancel modes |

## Project Structure

```
~/.config/opencode/
├── opencode.jsonc       # Main configuration
├── AGENTS.md            # This file (core instructions)
├── agents/              # hubs.md (primary) + 31 subagents
├── skills/              # 127 workflow skills
├── commands/            # (empty — all subcommands live in hub menus)
├── templates/
│   ├── projects/         # Project archetype templates (bare-bones, cli-tool, docker, go, nextjs, etc.)
│   │   └── Each archetype contains four subdirectories: agents/, rules/, skills/, tools/
│   │      Only agents/ and rules/ can be referenced in opencode.jsonc (via `agent` and `instructions` keys).
│   │      skills/ and tools/ must be copied/linked into the project's .opencode/ directory.
│   ├── agent-template.md # Agent definition template
│   ├── context-template.md
│   ├── rules/            # Rule generation templates
│   ├── tools/            # Tool creation templates
│   └── reasoning/        # CoT reasoning templates
├── tools/               # TypeScript tools (edit, cache, session, skill, retrieval)
├── plugins/             # V2 plugin packages + V1 hook plugins
│   ├── hubs/            # Hub router, vendored specs/rules/skills/agents, TUI picker
│   ├── todo/            # Human todo list (V2 TUI + store)
│   ├── hooks/           # V1 hook system (session, modes, telemetry, cache)
│   └── command-hooks/   # V1 file-write hook runner
├── rules/               # Shared rules (loaded as instructions)
├── templates/           # File templates (agents, context, rules, tools, reasoning)
└── .opencode/           # Project state, context, docs, cache
    ├── state/           # Session state (gitignored)
    ├── context/         # Durable knowledge (committed)
    │   ├── research/    # Cached Context7 documentation
    │   ├── index.md     # LLM Wiki catalog
    │   ├── log.md       # LLM Wiki operation chronicle
    │   └── wiki-schema.md # LLM Wiki schema
    ├── cache/           # Multi-tier prompt cache (gitignored)
    ├── docs/            # Generated documentation
    └── CHANGELOG.md     # Auto-commit log
```

## Context7 MCP Directive

Use Context7 MCP to fetch current documentation when the user asks about a library, framework, SDK, API, CLI tool, or cloud service. Always start with `resolve-library-id`, then `query-docs`. Do not use for: refactoring, debugging business logic, code review, or general programming concepts.

**Before fetching:** Check `.opencode/context/research/{library-slug}/` for cached results. If a cached result exists and is less than 7 days old, use it instead of making a new API call. **After fetching:** Save results to `.opencode/context/research/{library-slug}/{query-hash}.md` for future reuse.

## Web Search Directive (SearXNG — Default Engine)

**Use SearXNG MCP as the first and default engine for all web search.** It is wired in
`opencode.jsonc` as the `searxng` MCP server, backed by the locally hosted instance at
`http://localhost:8080` (`SEARXNG_URL`). Prefer it over the generic `websearch` tool, and prefer
it over any hosted search backend.

- **Use SearXNG** for: factual/current lookups, docs pages, error messages and their upstream
  issues, library behaviour, release notes, "what does X do", anything where a fresh web result
  is the point.
- **Fall back to `websearch`** only when SearXNG is unreachable, returns nothing usable, or the
  user explicitly asks for a different engine. Say which one you used and why.
- **Scope queries narrowly.** Prefer site-scoped queries (`site:github.com ...`) over broad ones.

## Code Snippet Directive (gh_grep)

**Use the `gh_grep` MCP server (`https://mcp.grep.app`) to search real code** when you need to
know how something is actually written in the wild, rather than guessing.

Use it when:

- You are **not sure** how to do something and an example would remove the guesswork.
- A task requires **performing a specific function** in a **specific language**, and idiomatic
  examples would materially improve the result.
- You need **library or framework usage patterns** that the local codebase does not contain.
- An API's exact call shape, import path, or option names are **uncertain**.

Skip it when the answer is already in the repo (`grep`/`glob` are faster and authoritative here),
for general programming concepts, or when Context7 already documented the usage.

### Caching retrieved snippets (REQUIRED)

Retrieved snippets are expensive to re-fetch and are the kind of knowledge worth compounding.
**After using a `gh_grep` result, save it:**

1. Write the useful snippets to `.opencode/context/research/code-snippets/{topic-slug}.md`.
2. Include the source repo/file, the language, and why the pattern matters — not just a raw paste.
3. **Before searching again, check that directory first** and reuse a cached hit if it covers the
   question. Grep there before spending a network call.
4. Keep entries current: if a cached snippet turns out to be outdated, correct it in place rather
   than adding a near-duplicate.

## ax Directive (curl Replacement)

[`ax`](https://github.com/yusukebe/ax) is installed on this system (Nix profile: `nix profile install github:yusukebe/ax`, 0.1.25) and is the preferred tool for any HTTP fetch, page-to-markdown conversion, or structured extraction — anywhere `curl` or a throwaway `python3 -c`/`node -e` parser would otherwise be used. ax returns a JSON envelope (`--body` for the payload alone), and because it runs through the `bash` tool its output is compacted by the TOON plugin automatically. See `rules/ax-first.md` for the decision order and curl-to-ax mapping. Enforcement: `plugins/ax-guard` throws on bash commands that fetch a URL with curl/wget or a python/node one-liner, and the hooks plugin injects the rule into the system prompt every turn. Deep-research skills (`skills/deep-research`, `skills/research-deep-workflow`) are written around ax, not around curl. Full playbook: `ax agent-context` or `skills/ax/SKILL.md`.


