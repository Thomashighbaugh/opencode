import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "edit",
  "description": "Edit an existing asset interactively or through the creator workflow",
  "reminder": "Pick an edit mode.",
  "inline": true,
  "detailedDescription": "Edit an existing asset interactively or through the creator workflow\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- interactive: Interactively edit a resource's metadata or content\n- creator: Iterate an existing resource through the creator workflow",
  "modes": [
    {
      "id": "interactive",
      "label": "Interactive edit",
      "description": "Interactively edit a resource's metadata or content",
      "detail": "Edits an existing resource interactively. Finds it by name (searching user and project scopes), displays current values, and allows changing its metadata or body.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup edit agent`) or `--type=agent` to skip the gate.\n\nEditable per type:\n\n| Type    | Editable fields                                             |\n| ------- | ----------------------------------------------------------- |\n| skill   | description, triggers, content, name (renames the directory) |\n| rule    | description, body, tags, registration                        |\n| tool    | description, parameters, handler body                        |\n| command | description, argument hint, body                             |\n| agent   | description, model tier, mode, tools, prompt                 |\n\nWrites changes back to the resource file. Use to refine a resource after creation or when its purpose evolves."
    },
    {
      "id": "creator",
      "label": "Creator workflow",
      "description": "Iterate an existing resource through the creator workflow",
      "detail": "Updates an existing resource using the matching creator's iteration workflow:\n\n1. Read the current resource (content, metadata, bundled resources).\n2. Identify improvements (with user input or auto-detected).\n3. Apply changes (content updates, new sections, revised triggers/metadata).\n4. Validate the structure after changes.\n\nDifferent from /hub-setup edit (a simple field-by-field editor) — update uses the creator's structured workflow for more comprehensive changes.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup update skill`) or `--type=skill` to skip the gate.\n\nDispatch: skill → `skill-creator`, rule → `rule-generator`, tool → `tool-creator`, command → `opencode-command-creator`, agent → `opencode-agent-creator`."
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "skill-creator",
    "opencode-agent-creator",
    "opencode-command-creator",
    "rule-generator",
    "tool-creator"
  ]
}

export default spec
