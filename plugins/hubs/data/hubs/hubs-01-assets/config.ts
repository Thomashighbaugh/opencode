import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "config",
  "description": "Edit opencode.jsonc directly or manage config through the orchestrator",
  "reminder": "Pick a config mode.",
  "inline": true,
  "detailedDescription": "Edit opencode.jsonc directly or manage config through the orchestrator\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- jsonc: Create or edit opencode.jsonc, validated against the live schema\n- orchestrator: Hand config orchestration to the config orchestrator",
  "modes": [
    {
      "id": "jsonc",
      "label": "opencode.jsonc",
      "description": "Create or edit opencode.jsonc, validated against the live schema",
      "detail": "Creates or modifies opencode.jsonc (or .opencode/opencode.jsonc for project scope) with mandatory schema validation against the canonical OpenCode schema.\n\n## Workflow\n\n1. **Load config skills** — loads `opencode-configure` and `opencode-config-workflow` for comprehensive config surface knowledge.\n\n2. **Elicit intent** — if the user hasn't specified exact changes, interview them to determine: scope (global vs project), what to change (model, provider, MCP, plugins, permissions, instructions, tools, etc.), and target values.\n\n3. **Apply changes** — edit the target config file using the loaded skills' guidance. Allowed keys per the schema: `$schema`, `shell`, `logLevel`, `server`, `command`, `skills`, `references`, `watcher`, `snapshot`, `plugin`, `share`, `autoupdate`, `disabled_providers`, `enabled_providers`, `model`, `small_model`, `default_agent`, `username`, `agent`, `provider`, `mcp`, `formatter`, `lsp`, `instructions`, `permission`, `tools`, `attachment`, `enterprise`, `tool_output`, `compaction`, `experimental`.\n\n4. **Fetch schema** — fetch `https://opencode.ai/config.json` and validate the final config against it.\n\n5. **Validate** — check for:\n   - Invalid keys (anything not in the allowed list above)\n   - Type mismatches (e.g. `model` should be string, not object)\n   - Missing required fields\n   - Broken plugin paths, MCP URL format, provider model references\n\n6. **Fix and re-validate** — if validation fails, fix the issues and re-validate. Loop until clean.\n\n7. **Report** — output a validation report showing which checks passed, what was fixed (if anything), and the final config diff.\n\n## MANDATORY\n\n**This subcommand MUST ALWAYS validate the final output against `https://opencode.ai/config.json` before reporting completion.** Do not skip this step even if the change seems trivial. Schema violations cause runtime errors that are hard to debug.",
      "skill": "opencode-configure"
    },
    {
      "id": "orchestrator",
      "label": "Config orchestrator",
      "description": "Hand config orchestration to the config orchestrator",
      "detail": "Delegates directly to the @config-orchestrator agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@config-orchestrator"
    }
  ],
  "tools": [
    "loadSkill",
    "bash"
  ],
  "relatedSkills": [
    "opencode-config-workflow"
  ],
  "warnings": [
    "Schema validation requires network access to https://opencode.ai/config.json — if offline, use cached schema from last fetch.",
    "Fetches the full config.json schema (~50KB) — avoid unnecessary repeated fetches within a session.",
    "Only modify one scope at a time (global or project). Mixed-scope edits in a single invocation risk cross-contamination."
  ]
}

export default spec
