---
name: drift-guard
description: Keep plugin-owned skills inside their plugin; never mirror them into the global skills directory.
---

# Drift Guard

Plugins are modular and independent. A skill that ships with a plugin lives **only**
inside that plugin and is registered by it (`ctx.skill.transform`). Do not copy it
into `skills/`, and do not symlink across plugin boundaries.

`skills/` is for skills that no plugin owns. Plugin-bundled skills are still
discoverable and loadable by name because the plugin registers them at startup.

## Rules

1. One owner per skill. `plugins/<name>/skills/<id>/SKILL.md` or
   `plugins/hubs/data/skills/<id>/SKILL.md`, never both that and `skills/<id>/`.
2. No symlinks under `skills/` or between plugin directories.
3. When two plugins genuinely need the same skill, keep real copies, list the pair
   below, update both in the same change, and let the drift test enforce equality.
4. When editing a plugin-bundled skill, edit the plugin copy. There is no global copy
   to keep in sync.

## Agents

An agent used only by one plugin lives only in that plugin. An agent with more than one consumer lives only in `agents/`. There is one copy of each, so nothing can drift.

| Owner | Source | Agents |
|-------|--------|--------|
| hubs | `plugins/hubs/data/agents/` | `analyst`, `config-orchestrator`, `convention-extractor`, `effort-estimator`, `explore`, `git-master`, `prompt-simplifier`, `requirements-analyzer`, `security-reviewer`, `skill-creator`, `stack-detector`, `test-engineer`, `tracer`, `web-search` |
| design-system | `plugins/design-system/agents/` | `designer`, `frontend-design` |
| shared | `agents/` | `hubs`, `architect`, `code-reviewer`, `code-simplifier`, `commit-drafter`, `critic`, `debugger`, `deep-thinker`, `document-specialist`, `executor`, `planner`, `qa-tester`, `refactoring`, `scientist`, `verifier`, `writer` |

A plugin registers its agents at setup with `ctx.agent.transform` (`editor.update` creates an agent when the id is new). It writes nothing into `agents/`. The host discovers `agents/*.md` itself, and those files are tracked in git.

## Declared cross-plugin copies

| Copy A | Copy B | Why |
|--------|--------|-----|
| `plugins/hubs/data/skills/antislop-ui/` | `plugins/design-system/skills/antislop-ui/` | Hubs audits use it; design-system must stay self-contained. |

## Enforcement

`tests/global/feature-package.test.ts` fails when:

- a skill exists in `skills/` and in a plugin skill directory (unless declared above),
- anything under `skills/` is a symlink,
- a declared pair differs.
