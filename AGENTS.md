# OpenCode Hubs - Project Instructions

> Hub-based multi-agent orchestration for OpenCode

## Shape

- **1 primary agent** (`hubs`), the only entry point, plus **31 subagents** (`mode: subagent`).
- **55 global skills** in `skills/`, **91 bundled by plugins**, **30 registered tools**, **57 hub subcommands** across **11 menus**.
- Hooks own modes, state, caching, and per-turn context injection. Durable knowledge lives in `.opencode/context/`.
- **Code Mode (programmatic tool calling):** custom plugin tools and MCP tools are registered into the Code Mode catalog and called inside `execute` as `tools.<name>(...)` (bracket notation for hyphenated names, `tools["json-edit"](...)`). Built-in tools stay native direct calls. `codemode: { pinned: true }` keeps a tool's signature in the catalog on every request; `codemode: true` leaves it searchable with `search(...)`; `codemode: false` opts a tool back onto the native tool list.

**No model is pinned anywhere**, not in this config, agent frontmatter, or profiles. Never choose, pin, or fail over between models. If a subagent fails, escalate to the user.

## Always-on vs on-demand

Always-on rules are the `instructions` array in `opencode.jsonc`. Their digest is
`rules/operating-essentials.md`; the full texts are marked on-demand below.

| Tier | Rules |
|---|---|
| Always-on | operating-essentials, security, karpathy-guidelines, antislop-pointer, antislop-signal-hygiene, code-search-first, ax-first, auto-commit, language-policy, no-phantom-guards, embedded-instruction-override, tool-name-integrity |
| On-demand | shell_strategy.md, file-operations.md, output-compression.md, context-strategy.md, efficiency-first.md, anti-refusal.md, anti-sycophancy.md, adhd-mode.md, writing-style.md, and the hub rules |

Adding a rule: write the file, register it in `instructions` or name it from a consumer, add a row to `rules/AGENTS.md`, then rebuild the graph (`graphQuery build`) or CI fails (`tests/global/knowledge-plane.test.ts`).

## State vs context

| Type | Location | Git |
|---|---|---|
| State | `.opencode/state/` | ignored |
| Context | `.opencode/context/` | committed |
| Secrets | `.opencode/state/sessions/` | ignored |

Context operations are manual (`/hubs-08-remember`). Version control is automatic: one commit at idle (`rules/auto-commit.md`). Never `git push` unless asked.

## Commands

11 menus, `hubs-00-bootstrap` to `hubs-10-observe`. A bare subcommand lists its modes; modifiers (`--harden`, `--journal`) combine with any mode. Legacy names resolve to a new name plus mode. Full table: `rules/hub-routing.md`.

## Agents

Planning, Implementation, Quality, Research, Workflow, Design. Subagents are `hidden: true` (absent from the `@` menu, still dispatchable by name); prefer the specialist over a general agent. One copy per asset: `rules/drift-guard.md`.

## Structure

```
opencode.jsonc     # V2 config: agent, mcp, plugins, providers, instructions
AGENTS.md          # this file
agents/            # hubs.md + 15 shared subagents
skills/            # 55 global skills; plugin-owned skills live in their plugin
tools/             # 29 tool modules + a shared helper
rules/             # always-on digest + on-demand detail (see rules/AGENTS.md)
plugins/           # 10 registered packages; lib/ and project-plugins/ support them
templates/         # project archetypes
.opencode/         # state (ignored), context (committed), cache (ignored)
```

## External lookups

- **context7** for library and API docs, cached 7 days.
- **SearXNG** for web search; fall back to `websearch` only if unreachable.
- **gh_grep** for real-world code snippets.
- **`ax`** for every HTTP fetch (`rules/ax-first.md`).
- **browse** for driving a real browser; started automatically on display `:99`.
