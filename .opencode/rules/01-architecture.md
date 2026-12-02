---
name: 01-architecture
description: Repository layout and the hub-routing architecture of this OpenCode configuration.
---

# Architecture Overview

This repository *is* an OpenCode configuration. It is not an application: the artifacts are agents, skills, rules, tools and plugin packages that the OpenCode host loads.

## Directory Layout

```
opencode.jsonc        Top-level V2 config: providers, references, instructions, MCP
AGENTS.md             Binding project instructions
plugins/              OpenCode 2 plugin packages, auto-discovered
  hubs/               Router, vendored spec corpus, TUI picker
  hooks/              Lifecycle hooks (V2 adapter over V1 modules)
  design-system/      Design command surface + TUI
  todo/               Human todo list
  toon/               TOON compaction
  ax-guard/           Rejects curl in favour of ax
agents/               hubs (primary) plus 15 shared subagents (plugin-only agents live in their plugin)
skills/               Global skills, one directory per skill with SKILL.md
tools/                TypeScript tools registered by plugin packages
rules/                Always-on and on-demand behaviour rules
templates/            Project archetypes and scaffolds
tests/                Vitest suites (tests/global, tests/plugins, tests/project)
types/                Shared TypeScript shapes
.opencode/            Project-scoped config for this repo: context, rules, agents
```

## Hub routing

Eleven lifecycle menus, `hubs-00-bootstrap` through `hubs-10-observe`, carrying 56 subcommands. A subcommand spec lives at `plugins/hubs/data/hubs/<hub>/<subcommand>.ts` and holds the description, tools, rules, related skills and examples. `hubMenu` returns the spec for one subcommand; the TUI renders the picker and submits routed payloads as synthetic context so the transcript stays short.

Legacy names (`/hub-setup`, `/knowledge-hub`, `/orchestrate-hub`) resolve through `LEGACY_ROUTE_MAP` in `plugins/hubs/data/hub-data.ts` and `NEW_ROUTE_MAP` in `plugins/hubs/data/legacy-routes.ts`. Both maps are intentional; do not prune them.

## Layering

- `plugins/` may import from `plugins/`, `skills/` scripts and `tools/`. It must not import from `tests/`.
- `skills/` are self-contained instructions plus optional scripts; a skill never imports a plugin.
- `rules/` are prose only. No rule file contains executable logic.
- `tests/` imports whatever it needs; production code never imports `tests/`.

## Key dependencies

| Dependency | Purpose |
|------------|---------|
| `@opencode/plugin`, `@opencode/schema`, `@opencode/client` | Host plugin API and schema |
| `@opentui/react`, `@opentui/solid` | TUI rendering |
| `vitest` | Node-side test suites |
| `bun` | Runs the hub plugin tests and executes TypeScript directly |
| `better-sqlite3`, `@huggingface/transformers` | Vector index and local ONNX models |

There is no framework beyond the host API. No CSS, no bundler, no server.
