# Architecture

How this OpenCode configuration is put together, and how its parts reach each other.

Scope: the user-scoped config at `~/.config/opencode`. It applies to every project opened with it unless a project supplies its own `.opencode/` config.

## 1. Layer map

```mermaid
flowchart TB
  subgraph Entry["Entry layer"]
    CFG["opencode.jsonc<br/>V2 config: agent, mcp, plugins, providers"]
    AG["AGENTS.md<br/>root operating instructions"]
    RULES["rules/ 36 files<br/>17 always-on via instructions<br/>19 on-demand"]
  end

  subgraph Agents["Agents"]
    HUBS["agents/hubs.md<br/>the only primary agent"]
    SHARED["agents/ 15 subagents<br/>shared consumers"]
    PSUB["plugin subagents 16<br/>hubs 14 + design-system 2"]
  end

  subgraph Routing["Hub routing"]
    MENU["hubMenu tool<br/>list / menu / route / status"]
    SPEC["plugins/hubs/data/hubs/**/*.ts<br/>69 subcommand specs, 11 menus"]
    LEGACY["legacy-route map<br/>old names preselect a mode"]
  end

  subgraph Plugins["Plugins: 10 registered"]
    HOOKS["plugins/hooks<br/>system.transform, permission.ask,<br/>tool hooks, session hooks"]
    REG["plugins/tools<br/>registers tools/*.ts"]
    CMDP["plugins/command-hooks"]
    HUBP["plugins/hubs<br/>memory + token efficiency"]
    GUARDS["plugins/ax-guard<br/>plugins/env-protection"]
    TOONP["plugins/toon"]
    TODOP["plugins/todo"]
    DSP["plugins/design-system"]
    BRW["plugins/browse<br/>Chromium on :99"]
  end

  subgraph Capabilities["Capabilities"]
    SKILLS["skills/ 55<br/>incl. plugin-bundled"]
    TOOLF["tools/ 30 TS modules"]
    MCPS["MCP servers<br/>context7, searxng, gh_grep, browse"]
    PROV["providers<br/>model routing, no pinned models"]
  end

  subgraph Knowledge["Knowledge and memory"]
    CTX[".opencode/context<br/>committed: decisions, patterns,<br/>research, frameworks"]
    STATE[".opencode/state<br/>gitignored: modes, caches,<br/>sessions, graph"]
    GRAPH["graph.db<br/>nodes + edges"]
    CODE["codesearch index<br/>chunked source"]
  end

  subgraph Quality["Quality gates"]
    TESTS["tests/ 25 vitest files<br/>972 assertions"]
    DOCTOR["npm run doctor<br/>check-agents + check-schema"]
    VALID["validate-delegation tool"]
    CI["GitHub Actions<br/>Config Test Suite"]
  end

  CFG --> AG
  CFG --> RULES
  CFG --> HUBS
  CFG --> Plugins
  CFG --> MCPS
  CFG --> PROV

  HUBS --> MENU
  HUBS --> SHARED
  HUBS --> PSUB
  MENU --> SPEC
  MENU --> LEGACY
  SPEC --> SKILLS
  SPEC --> SHARED
  SPEC --> PSUB

  REG --> TOOLF
  HOOKS --> RULES
  HOOKS --> STATE
  HOOKS --> GRAPH
  HOOKS --> CODE
  HUBP --> GRAPH
  HUBP --> CODE
  HUBP --> CTX
  GUARDS --> HOOKS
  BRW --> MCPS
  DSP --> PSUB

  SKILLS --> TOOLF
  TOOLF --> STATE
  TOOLF --> CTX
  TESTS --> CFG
  TESTS --> SPEC
  TESTS --> GRAPH
  CI --> TESTS
  DOCTOR --> CFG
  VALID --> SPEC
```

## 2. Turn lifecycle

What actually runs when you send a message.

```mermaid
flowchart LR
  U["user message"] --> P["prompt hook<br/>captures text,<br/>detects modes"]
  P --> ST["system.transform<br/>queued context, goal,<br/>ADHD shaping, efficiency,<br/>operating guard,<br/>vector recall"]
  ST --> M["model call<br/>provider from config"]
  M --> TC["tool call"]
  TC --> G{"guard plugins"}
  G -->|"curl or throwaway parser"| X["ax-guard rejects<br/>directs to ax"]
  G -->|"allowed"| EX["tool executes"]
  EX --> POST["tool.after<br/>cache + vectorize<br/>file.edited"]
  POST --> M
  M --> DONE["finish"]
  DONE --> IDLE["session.idle<br/>auto-commit one commit,<br/>goal continuation"]
```

## 3. Hub routing

`hubMenu` is the routing table. It is not a prompt convention, it is a tool that returns the subcommand spec.

| Step | What happens |
|---|---|
| `/hubs-06-run loop --mode ralph` | The command id resolves to a hub and subcommand. |
| `hubMenu route` | Returns `detailedDescription`, `tools`, `rules`, `relatedSkills`, `examples`, `warnings` for that subcommand, with the rules inlined. |
| Bare hub plus a task | `hubMenu menu` returns the slim identity slice first; `route` is called once the subcommand is chosen. |
| Old name, for example `/orchestrate-hub ralph` | `LEGACY_ROUTE_MAP` maps it onto the new name and preselects the mode. |
| Spec files | `plugins/hubs/data/hubs/<hub>/<subcommand>.ts`, 69 files across 11 menus, 171 modes. |

The specs are the source of truth. `validate-delegation` fails if a spec names a skill, agent, command or tool that does not resolve.

## 4. Component contracts

### Config (`opencode.jsonc`)

V2 shape only: `default_agent`, `mcp.servers`, `instructions`, `references`, `providers`, `plugins`, `formatter`, `lsp`. No `model` key anywhere, in the config, in agent frontmatter, or in a profile. Model choice is runtime.

### Agents

One primary (`agents/hubs.md`) plus 31 subagents: 15 shared in `agents/`, 14 hubs-only in `plugins/hubs/data/agents/`, and 2 design agents in `plugins/design-system/agents/`. Each plugin registers its own agents through `ctx.agent.transform`. No copies: `rules/drift-guard.md`.

Subagents are `hidden: true`, which removes them from the `@` menu but not from dispatch.

### Rules

Two tiers:

- **Always-on** (17 files plus `AGENTS.md`): listed in `opencode.jsonc` `instructions`. Cost is paid every turn, so these hold only what must never be missed.
- **On-demand** (19 files): referenced by the skill or agent that needs them. A rule with no referrer is a dead file, and `tests/global/feature-package.test.ts` fails when one appears.

`rules/AGENTS.md` is the index, not an instruction file.

### Plugins and hooks

`plugins/hooks` is the injection point for anything that must survive context dilution: the per-turn `<efficiency>`, `<adhd_mode>` and `<operating-guard>` blocks, goal state, queued context, and vector recall. `permission.ask` auto-approves a small read-only bash allowlist; everything else is allowed by the base policy.

### Tools and skills

`tools/` holds TypeScript tool modules; `plugins/tools` registers them. `skills/` holds 55 skills, some bundled inside the plugin that owns them, which register through `ctx.skill.transform`. Skills with executable steps keep their scripts under `skills/<name>/scripts/`.

### Memory

| Store | Location | Lifetime |
|---|---|---|
| Context | `.opencode/context/` | committed, manual writes |
| State | `.opencode/state/` | gitignored, machine-local |
| Graph | `.opencode/state/vector/graph.db` | rebuilt, hybrid recall |
| Code search | `.opencode/state/vector/codesearch/` | mtime-invalidated |
| Session memory | plugin runtime | per session |

Writes to context are manual (`/hubs-08-remember`). The graph rebuild is incremental and keyed on source signatures.

### External services

| Service | Use |
|---|---|
| context7 | library and API docs, cached 7 days |
| searxng | web search, default engine |
| gh_grep | real-world code snippets |
| browse | real browser, Chromium on display `:99` |
| `ax` | every HTTP fetch |

## 5. Invariants

1. **One copy of every asset.** A plugin-owned skill or agent lives in its plugin, never duplicated into `skills/` or `agents/`.
2. **Every registered rule exists as a graph node.** `tests/global/knowledge-plane.test.ts` enforces it; adding a rule to `instructions` without rebuilding the graph fails CI.
3. **Instructions load at session start.** A running session never sees a new rule. Per-turn behaviour has to go through `plugins/hooks`.
4. **No permission gate exists.** Base policy is allow-all, with an ask-guard on `.env` reads only. A claim that a guard blocked a call is wrong.
5. **Shell is non-interactive.** No TTY. Interactive flags hang.
6. **Commit at idle, never push.** One commit per turn, mechanical message.

## 6. Where to change what

| Change | File |
|---|---|
| Add an MCP server | `opencode.jsonc` → `mcp.servers` |
| Add an always-on rule | `rules/<name>.md`, then `opencode.jsonc` `instructions` and `rules/AGENTS.md`, then rebuild the graph |
| Add a subcommand | `plugins/hubs/data/hubs/<hub>/<subcommand>.ts` plus the menu entry |
| Change per-turn injection | `plugins/hooks/hooks.ts`, `experimental.chat.system.transform` |
| Add a tool | `tools/<name>.ts` |
| Add a skill | `skills/<name>/SKILL.md`, or inside the owning plugin |
| Change routing docs | `rules/hub-routing.md`, generated by `gen-routing-docs` |

## 7. Verification

| Gate | Command |
|---|---|
| Full suite | `npm run test:run` |
| Agent format and schema | `npm run doctor` |
| Delegation targets resolve | `validate-delegation validate` |
| CI | Config Test Suite on push and pull request |
| Graph freshness | `graphQuery stats`, rule count must match `instructions` |
