---
name: 06-deployment
description: Distribution and CI for this OpenCode configuration. There is no build artifact.
---

# Deployment and CI

Nothing is compiled, packaged or published. The repository is the deployment: OpenCode loads it from `~/.config/opencode/` (or wherever `OPENCODE_CONFIG_DIR` points).

## Distribution

- The config directory is the unit of distribution. A change is live once the files are on disk and the host reloads.
- Submodules under `external/` are separate repositories with their own history. Do not fold a submodule pointer bump into an unrelated commit.
- Never `git push` as part of an automated turn. Publishing is a deliberate act.

## CI

`.github/workflows/config-test.yml`, triggered on push and pull request to `main`:

| Job | Command |
|-----|---------|
| `global-config` | `npm run test:run` with `OPENCODE_CONFIG_DIR` set to the workspace, then a non-blocking `npm outdated` |
| `project-config` | `npx vitest run tests/project/` |

Node 24, `npm install --legacy-peer-deps`.

## Pre-merge checklist

1. `npm run test:run` passes.
2. `bun test plugins/hubs` passes when `plugins/hubs/` changed.
3. `npm run check-all` passes (agent format, config schema compliance).
4. `opencode.jsonc` still parses and its `references` paths resolve.
5. No secrets in the diff: no keys, tokens or `.env` contents.

## Known constraints

- Tests need `OPENCODE_CONFIG_DIR` pointing at the repo root.
- Bun-only suites cannot run under the CI job above; they run locally via `npm run test:bun`.
