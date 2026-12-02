---
name: 02-testing
description: Test suites, commands and conventions for this OpenCode configuration.
---

# Testing Conventions

Two runners, split by what they can execute. Node-side suites run under Vitest; anything that requires Bun's runtime or the plugin API runs under `bun test`.

## Commands

| Command | What it runs |
|---------|--------------|
| `npm run test:run` | `vitest run`, the whole `tests/` tree |
| `npm test` | `vitest` in watch mode |
| `bun test plugins/hubs` | Hub package suite: registry, routing, legacy aliases, skill corpus |
| `npm run test:bun` | `bun test plugins/hubs/runtime/test/` |
| `npm run test:all` | Both runners |
| `npm run test:coverage` | Vitest with coverage |
| `npm run check-all` | Agent format check plus config schema compliance |

`OPENCODE_CONFIG_DIR` must point at the repo root for Vitest runs, which is how the suites locate the config:

```bash
OPENCODE_CONFIG_DIR=$PWD npx vitest run
```

## Layout

- `tests/global/` covers schema, agent format, delegation, feature inventory, prompt queue, knowledge plane and efficiency rules.
- `tests/plugins/` covers local plugin behaviour.
- `tests/project/` covers project-scoped configuration; CI runs this subset separately.
- `tests/agents/` holds fixtures.
- Per-plugin behavioural tests that need Bun live beside the package in `plugins/*/test/`.

## Naming

`*.test.ts` under `tests/`. Bun suites use `*.test.ts` beside the package. Describe blocks name the feature, not the file.

## What a test must prove

- Assert behaviour through the public surface (`hubMenu`, `route`, exported functions), not internal state.
- For routing changes, assert the resolved payload shape, not just that it does not throw.
- When a fixture mirrors a real file, read the real file rather than copying it, so drift fails the suite.

## Coverage

No threshold is enforced in config. The practical bar is: a change to `plugins/hubs/data/` ships with a test that would fail if the change were reverted.

## CI

`.github/workflows/config-test.yml` runs on push and pull request to `main`, Node 24, in two jobs: `global-config` (`npm run test:run`) and `project-config` (`npx vitest run tests/project/`).
