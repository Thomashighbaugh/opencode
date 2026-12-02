---
name: 03-naming
description: File, directory, identifier and slug naming conventions for this OpenCode configuration.
---

# Naming Conventions

## Files and directories

| Artifact | Convention | Example |
|----------|------------|---------|
| Hub menu directory | `hubs-<NN>-<phase>` | `plugins/hubs/data/hubs/hubs-06-run/` |
| Hub manifest | `<hub>.ts` | `plugins/hubs/data/hubs-06-run.ts` |
| Subcommand spec | lowercase, single word or kebab | `delegate.ts`, `spec-registry.json` |
| Subcommand label | kebab-case verb or noun | `loop`, `panel`, `commit` |
| Modes | kebab-case id | `--mode ralph`, `--mode self-assess` |
| Plugin package | kebab-case | `plugins/ax-guard/` |
| Tool | kebab-case | `tools/document-convert.ts` |
| Skill | kebab-case directory with `SKILL.md` inside | `skills/find-agents/SKILL.md` |
| Agent | lowercase, no suffix | `agents/code-reviewer.md` |
| Rule | numbered when ordered, otherwise kebab | `rules/00-typescript-conventions.md` |
| Test | `<subject>.test.ts` | `tests/global/delegation.test.ts` |

Two-digit padding is load-bearing: `hubs-00` through `hubs-10` sorts in lifecycle order. Never use a single digit.

## Identifiers

- Functions: camelCase, verb first (`resolveRoute`, `loadSubcommandSpec`).
- Types and interfaces: PascalCase (`HubSubcommand`, `PromptInput`).
- Constants: UPPER_SNAKE_CASE (`HUB_FILE_MAP`, `LEGACY_ROUTE_MAP`).
- Booleans: assertion form (`hasState`, `canResume`).
- Private helpers inside a plugin: camelCase, not exported.

## Slugs and IDs

- Tool names, skill ids and agent names are kebab-case and are the public contract. Renaming one is a breaking change; add an alias instead.
- Hub ids are slash commands. Changing an id requires adding the old name to the legacy maps.
- Mode ids are passed as `--mode <id>` and must not contain spaces or underscores.

## Prose

- Rule and skill filenames read as nouns; headings read as statements.
- No em dashes in authored text. Use a comma, colon or parentheses.
