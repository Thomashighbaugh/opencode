import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "inspect",
  "description": "List assets, scan the inventory, or show one resource",
  "reminder": "Pick an inspection mode.",
  "inline": true,
  "detailedDescription": "List assets, scan the inventory, or show one resource\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- list: List resources by scope with quality and usage stats\n- inventory: Fast non-interactive inventory of all resource scopes\n- one: Show a resource's full frontmatter and content",
  "modes": [
    {
      "id": "list",
      "label": "List",
      "description": "List resources by scope with quality and usage stats",
      "detail": "Lists available resources organized by scope.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skills   2. rules   3. tools   4. commands   5. agents   6. all\n\nPass the type inline (e.g. `/hub-setup list rules`) or `--type=rules` to skip the gate. `all` lists every type.\n\nScopes:\n\n1. Built-in (`~/.config/opencode/skills/` etc.): the bundled set (read-only).\n2. User (`~/.config/opencode/`): resources created or installed at user scope.\n3. Project (`.opencode/`): project-specific resources.\n\nEach resource is listed with: name, description, scope, and any quality/usage stats. Output is a table for easy scanning.\n\nUse to see what is available and in which scope."
    },
    {
      "id": "inventory",
      "label": "Inventory scan",
      "description": "Fast non-interactive inventory of all resource scopes",
      "detail": "Quick non-interactive inventory scan. No interaction — just a summary. Use for a fast overview without the full /hub-setup list detail.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skills   2. rules   3. tools   4. commands   5. agents   6. all\n\nPass the type inline (e.g. `/hub-setup scan tools`) or `--type=all` to skip the gate. `all` is the default.\n\nReports per type and scope:\n\n- Built-in resources: count + path.\n- User resources: count + path.\n- Project resources: count + path.\n- Plugin skill categories (if installed): counts per category."
    },
    {
      "id": "one",
      "label": "One resource",
      "description": "Show a resource's full frontmatter and content",
      "detail": "Shows detailed information about a specific resource. Finds it by name, parses its metadata, and displays the full picture.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup info tool`) or `--type=tool` to skip the gate.\n\nDisplays:\n\n- Name, description, triggers/metadata, scope.\n- Full content (workflow, steps, heuristics, examples).\n- Any bundled resources (scripts, references).\n- Quality/usage stats where available.\n\nUse to inspect a resource before using it or to verify its content after editing."
    }
  ],
  "tools": [
    "bash",
    "skill-categories"
  ]
}

export default spec
