---
title: "Config Integrity Test Suite"
type: entity
tags: [docs, testing, config-integrity]
created: 2026-05-01
updated: 2026-07-29
status: active
---


# Config Integrity Test Suite

## Overview

667 TypeScript eval tests (`vitest`) validating OpenCode Hubs configuration integrity — schema compliance, file existence, agent format, hub delegation, and per-project config inheritance. Runs in ~3s.

`npm test` — watch mode (development)  
`npm run test:run` — single run (CI)  
`npm run test:coverage` — single run with coverage report

## Test Structure

```
tests/
├── helpers/
│   ├── load-config.ts       # JSONC parser, config finder, global dir resolver
│   ├── resolve-refs.ts      # File ref resolver with global fallback chain
│   ├── legacy-skills.ts     # Shared allowlist of skills shipped without frontmatter
│   └── project-fixtures.ts  # Fixture loader for project-scoped tests
├── global/
│   ├── schema.test.ts       # opencode.jsonc key validity, deprecated detection
│   ├── file-integrity.test.ts  # Declared refs resolve to real, non-empty content
│   ├── agent-format.test.ts    # Agent frontmatter and prompt format
│   └── delegation.test.ts      # Hub subcommand delegation targets
├── tools/
│   ├── edit-tools.test.ts   # json/yaml/conf/regex/multi edit against real files
│   ├── artifacts.test.ts    # save/load/list/delete, name validation
│   ├── skill-tools.test.ts  # load-skill, run-skill-script, path safety
│   ├── state-tools.test.ts  # taskTodos, modeState, agentContext transitions
│   ├── agent-cache.test.ts  # hit/miss, file-hash invalidation
│   └── …                    # prompt-compiler, converters, scaffolder, routing docs
├── project/
│   ├── fixtures/sample-project/  # Minimal .opencode/ skeleton with overrides
│   └── resolution.test.ts       # config inheritance, global fallback
```

## CI

GitHub Actions (`.github/workflows/config-test.yml`) runs a two-job matrix:

| Job | Scope | Runs |
|-----|-------|------|
| `global-config` | Real global config (the repo itself) | `npm run test:run` |
| `project-config` | Project fixture tests only | `npx vitest run tests/project/` |

Fails on: invalid config keys, missing files, broken delegation targets, malformed agent definitions, config resolution errors.

## Writing Tests

- Tests go in `tests/global/` or `tests/project/` depending on scope
- Use `it.each` for parameterized test cases (see agent-format.test.ts)
- Import helpers from `tests/helpers/` for JSONC loading and path resolution
- Use `describe` blocks to organize by area
- Use `expect` matchers (vitest globals are enabled)
