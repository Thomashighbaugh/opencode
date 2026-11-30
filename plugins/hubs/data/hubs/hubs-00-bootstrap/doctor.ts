import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "doctor",
  "description": "Diagnose health: config installation, runtime, or resource references",
  "reminder": "Pick a diagnostic mode.",
  "inline": true,
  "detailedDescription": "Diagnose health: config installation, runtime, or resource references\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- install: Diagnose install health — config, state, hook status\n- runtime: Runtime installation and health check\n- references: Validate configuration completeness, file existence, and reference integrity",
  "modes": [
    {
      "id": "install",
      "label": "Installation",
      "description": "Diagnose install health — config, state, hook status",
      "detail": "Runs a comprehensive diagnostic health check on the Hubs installation. Validates:\n\n- Global config directory exists and has expected structure.\n- opencode.jsonc is valid and references resolve.\n- All agent files exist and have valid frontmatter.\n- All skill files exist with valid SKILL.md.\n- All tool files compile/resolve.\n- State directories are consistent.\n- Memory plane: graph-context rule registered, `.opencode/state/` gitignored, and the knowledge graph is consistent with `.opencode/context/` (rebuildable via `graph build`).\n- Hook system is installed and functional.\n- Plugin system is configured.\n\nOutput: a diagnostic report with pass/warn/fail per check and specific remediation instructions for failures. Use when something isn't working or after manual config changes."
    },
    {
      "id": "runtime",
      "label": "Runtime",
      "description": "Runtime installation and health check",
      "detail": "Check that the runtime engine is healthy. Call the `runtime` tool with action `doctor` and report: plugin loaded, database reachable, nudge delivery mode, and any broken dependency.\n\nThis checks the runtime engine, not the project's opencode.jsonc; that is /hub-setup doctor."
    },
    {
      "id": "references",
      "label": "Resource references",
      "description": "Validate configuration completeness, file existence, and reference integrity",
      "detail": "Validates that the project configuration is complete and all references resolve. The verify skill checks:\n\n- opencode.jsonc: valid schema keys per https://opencode.ai/config.json (fetch schema, extract valid keys, reject invalid keys like extends/agents/project/rules/state/context/cache), all referenced files exist.\n- Agents: all agent files referenced in config exist and have valid frontmatter.\n- Skills: all skill references resolve to SKILL.md files.\n- Tools: all tool references resolve to .ts files.\n- Commands: all command references resolve to .md files.\n- Rules: all rule references resolve to .md files.\n- Hub delegations: all skill/agent/command references in hub subcommands resolve (runs validate-delegation tool).\n- Memory plane: `.opencode/rules/graph-context.md` exists and is registered in `instructions`; `.opencode/state/` is gitignored; when `.opencode/context/` is non-empty, `node skills/graph-context/scripts/graph.ts stats` reports nodes > 0 and edges > 0.\n\nSchema validation step:\n1. Fetch https://opencode.ai/config.json\n2. Navigate to $defs.Config.properties — extract the set of valid top-level keys\n3. Parse the project's opencode.jsonc (strip JSONC comments first)\n4. Check that all keys in the parsed config appear in the valid set\n5. Fail if any unrecognized keys are found (e.g., extends, agents, project, rules, state, context, cache)\n6. Report specific invalid keys and suggest removal\n\nOutput: a validation report with pass/fail per check and specific error messages for failures. Use after setup or after manual config changes to ensure nothing is broken.",
      "skill": "verify"
    }
  ],
  "tools": [
    "bash",
    "runtime",
    "listAgents"
  ],
  "relatedSkills": [
    "hubs-doctor"
  ]
}

export default spec
