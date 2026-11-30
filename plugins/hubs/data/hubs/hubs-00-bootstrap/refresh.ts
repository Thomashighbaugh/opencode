import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "refresh",
  "description": "Re-detect the stack and re-provision, preserving manual edits",
  "reminder": "Defaults to full refresh (all 9 phases). Pass --standard for phases 0-5 + 8 only.",
  "skill": "init-project",
  "phases": "0-8 (merge)",
  "detailedDescription": "Updates an existing project configuration without losing manual edits. Defaults to **full refresh** (all 9 phases, merge mode). Pass `--standard` to limit to phases 0-5 + 8.\n\n**Standard refresh**: Re-runs phases 0-5 + 8 in merge mode. Re-detects the stack, merges new recommendations, re-provisions agents/skills/tools/rules (preserving manual edits), regenerates docs, and verifies.\n\n**Full refresh** (default): Re-runs all 9 phases (0-8) in merge mode. In addition to the standard behavior, it re-runs Phase 6 (deep codebase mapping via parallel agents, context synthesis, agent upgrade) and Phase 7 (routing integration validation) — preserving existing context and manual edits while refreshing the deep analysis. Adds 5-15 minutes.\n\nPass `--standard` to skip the deep mapping and integration validation phases. Pass `--force` to overwrite generated sections completely (still preserves MANUAL blocks).\n\n## References Sync (always runs)\n\nAfter Phase 3 (Configuration), ensure the project's `.opencode/opencode.jsonc` has a `references` key configured per https://opencode.ai/docs/references/:\n\n1. **Context reference**: Ensure a `references.context` entry exists pointing to `./.opencode/context` (local path reference) so the durable knowledge base is accessible to agents. Example:\n   ```jsonc\n   \"references\": {\n     \"context\": {\n       \"path\": \"./.opencode/context\",\n       \"description\": \"Durable project knowledge base — decisions, patterns, research, frameworks, and theory.\"\n     }\n   }\n   ```\n\n2. **Git repository references**: Scan all files in `.opencode/context/` for GitHub repository URLs matching `github.com/owner/repo`. For each substantive project reference (not gists, not forks, not passing mentions), ensure a `references` entry exists with:\n   - `repository` set to `owner/repo` (GitHub shorthand)\n   - `description` explaining when an agent should use it\n   - Deduplicate variant names to the primary repo\n   - If `references` already exists, merge new entries without removing existing ones\n   - Only add repos that are substantive project references — skip gists, forks, and casual mentions\n\n3. **Validate**: After adding references, verify the `opencode.jsonc` still passes schema validation (the `references` key is a valid top-level key per the OpenCode config schema).\n\n## Phases (all run in merge mode)\n\n| Phase | Name | Standard | Full | Merge Behavior |\n|-------|------|---------|--------|----------------|\n| 0 | Verify Hubs | ✓ | ✓ | Check global health |\n| 1 | Detection | ✓ | ✓ | Re-detect stack, diff against last fingerprint, report changes |\n| 2 | Planning | ✓ | ✓ | Merge new recommendations with existing config |\n| 3 | Configuration | ✓ | ✓ | Merge new fields into opencode.jsonc, don't remove user-set values. Validate merged config against schema (fetch https://opencode.ai/config.json, reject invalid keys like extends/agents/project/rules/state/context/cache). **Then run References Sync (see above).** |\n| 4 | Provisioning | ✓ | ✓ | Add new agents/skills/tools/rules, preserve manually edited ones, flag stale resources. Also (re)ensure the **memory plane**: `graph-context.md` rule, `graph.db` bootstrap, `.opencode/state/` gitignore |\n| 5 | Documentation | ✓ | ✓ | Update generated AGENTS.md sections, preserve `<!-- MANUAL -->` blocks |\n| 6 | Context Capture | — | ✓ | Re-spawn parallel agents, diff context against existing, update changed sections only. Then run `graph build` to fold new/changed context into the knowledge graph |\n| 7 | Routing & Integration | — | ✓ | Validate all cross-references, fix broken ones, generate updated integration report. Validate memory-plane health (`graph stats` shows nodes/edges when context is non-empty) |\n| 8 | Verification | ✓ | ✓ | Final health check + diff report showing what changed |\n\n## What full refresh adds\n\n- **Deep codebase re-mapping**: Re-spawns @architect, @convention-extractor, @explore to analyze the current codebase state. If the codebase has evolved (new modules, refactored architecture, changed conventions), the context files are updated to reflect the new reality.\n- **Context diff**: Existing context files in .opencode/context/ are diffed against new analysis. Changed sections are updated; unchanged sections are preserved. Manual additions (marked with `<!-- MANUAL -->`) are never overwritten.\n- **Agent re-upgrade**: Phase 4 agent wrappers are re-upgraded with the refreshed deep context. If agents were manually edited since last setup, those edits are preserved in MANUAL blocks and the context sections are updated around them.\n- **Integration re-validation**: Phase 7 validates all cross-references, fixes broken extends paths, registers new skills/rules, and generates an updated integration report.\n\n## When to choose full refresh\n\n- **Codebase has evolved significantly** — new modules, major refactors, architectural changes since last init\n- **New conventions adopted** — team changed naming patterns, error handling style, testing approach\n- **New dependencies added** — want context files to reflect new libraries and their integration patterns\n- **Context feels stale** — agents are giving generic advice that doesn't match the current codebase\n- **After a merger/acquisition** — codebase absorbed another project, need to re-map the combined architecture\n\n## When standard refresh is sufficient\n\n- **Minor dependency updates** — a few new packages, no architectural changes\n- **Config drift fix** — opencode.jsonc needs syncing, no codebase changes\n- **Global resource update** — new skills/agents available, want to pull in recommendations\n- **Quick health check** — just verify everything is still valid\n\n## Merge Mode Rules\n\nAll phases run in merge mode:\n1. **Read existing** — parse current config, agents, context, AGENTS.md\n2. **Diff** — compare current state vs new analysis\n3. **Preserve manual edits** — keep `<!-- MANUAL -->` blocks in all files\n4. **Update generated sections** — refresh auto-generated content with new data\n5. **Add new resources** — new agents/skills/tools/rules from new recommendations\n6. **Flag stale resources** — resources that no longer match the detected stack are flagged (not deleted)\n7. **Report changes** — summary of what was added, updated, flagged as stale\n\nSafe to run on existing setups — it won't destroy manual work.",
  "tools": [
    "loadSkill",
    "listAgents",
    "bash",
    "modeState"
  ],
  "relatedSkills": [
    "stack-recommender",
    "provision",
    "deepinit",
    "hubs-doctor",
    "opencode-config"
  ],
  "examples": [
    {
      "input": "/hub-setup refresh",
      "approach": "Defaults to full refresh — merge mode, all 9 phases. Phase 0: doctor passes. Phase 1: re-detect stack, diff against last fingerprint — new dependency 'zod' found. Phase 2: merge new recommendations. Phase 3: add zod-related skills to opencode.jsonc. Phase 4: provision new agent wrapper for validation, preserve existing manually-edited agents. Phase 5: update AGENTS.md file tables. Phase 6: re-spawn @architect, @convention-extractor, @explore to re-map the codebase and diff context. Phase 7: validate all extends paths, register new skills, fix broken refs. Phase 8: verify + full integration report with change diff."
    },
    {
      "input": "/hub-setup refresh --standard",
      "approach": "Limits refresh to phases 0-5 + 8. Skips Phase 6 deep codebase re-mapping and Phase 7 routing integration validation. Phase 0: doctor passes. Phase 1: re-detect stack — new dependency 'zod' found. Phase 2: merge new recommendations. Phase 3: add zod-related skills to opencode.jsonc. Phase 4: provision new agent wrapper, preserve existing manually-edited agents. Phase 5: update AGENTS.md file tables. Phase 8: verify + diff report."
    },
    {
      "input": "/hub-setup refresh --full",
      "approach": "Explicitly forces full refresh (all 9 phases, merge mode). Same as the default, but makes the mode explicit for scripted/repeat invocations."
    },
    {
      "input": "/hub-setup refresh --force",
      "approach": "Merge safety checks skipped. Overwrites generated sections completely (still preserves MANUAL blocks). Use when context is badly stale and you want a clean regeneration of all auto-generated content without losing manual additions."
    }
  ],
  "warnings": [
    "Full refresh is now the default (all 9 phases). Expect 5-15 minutes depending on codebase size due to 3 parallel agent dispatches + context synthesis + agent re-upgrade. Pass --standard for the faster phases 0-5 + 8 path.",
    "Phase 6 in refresh mode diffs new analysis against existing context. If existing context files have no MANUAL blocks, they are fully overwritten. Add <!-- MANUAL --> tags to preserve custom sections.",
    "Agent re-upgrade in Phase 6 preserves MANUAL blocks in agent wrappers but overwrites auto-generated context sections. If you manually edited the auto-generated sections of an agent, those edits will be lost — use --force to skip all safety or add MANUAL blocks.",
    "Stale resources (agents/skills/tools that no longer match the detected stack) are flagged, NOT deleted. Review and remove manually if no longer needed."
  ]
}

export default spec
