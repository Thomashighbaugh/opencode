import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "find",
  "description": "Find assets locally or in registries and GitHub",
  "reminder": "Pick a search scope.",
  "inline": true,
  "detailedDescription": "Find assets locally or in registries and GitHub\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- local: Search resources by name, description, or content\n- registry: Discover resources from registries — skills, agents, rules, tools, commands",
  "modes": [
    {
      "id": "local",
      "label": "Local",
      "description": "Search resources by name, description, or content",
      "detail": "Searches resources by content, triggers, name, or description. Case-insensitive matching across all scopes (built-in, user, project). Results are ranked by relevance.\n\nThis searches resources already on disk. To discover *new* resources from external registries, use /hub-setup find.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skills   2. rules   3. tools   4. commands   5. agents   6. all\n\nPass the type inline (e.g. `/hub-setup search rule`) or `--type=all` to skip the gate. `all` is the default.\n\nUse to find a resource when you know roughly what it does but not its exact name."
    },
    {
      "id": "registry",
      "label": "Registries and GitHub",
      "description": "Discover resources from registries — skills, agents, rules, tools, commands",
      "detail": "Discovers *new* installable resources relevant to the project by searching registries. Absorbs the former `find-skills` / `find-agents` / `find-rules` / `find-tools` subcommands into one type-gated command.\n\nThis searches external registries. To search resources already on disk, use /hub-setup search.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skills   2. agents   3. rules   4. tools   5. commands\n\nPass the type inline (e.g. `/hub-setup find rules`) or `--type=rules` to skip the gate.\n\n## Dispatch\n\nLoad and follow the finder for the chosen type:\n\n| Type     | Finder skill    | Sources                                     | Install target |\n| -------- | --------------- | ------------------------------------------- | -------------- |\n| skills   | `find-skills`   | skills.sh, clawhub.ai, GitHub               | `.opencode/`    |\n| agents   | `find-agents`   | agent registries, GitHub                    | installed as skills |\n| rules    | `find-rules`    | GitHub, skills.sh, local template catalog   | `.opencode/rules/` |\n| tools    | `find-tools`    | GitHub, npm, local template catalog         | `.opencode/tools/` |\n| commands | `find-commands` | GitHub, skills.sh, local command packs      | `.opencode/commands/` |\n\nEach: search sources in parallel → security-scan top hits → present ranked recommendations with source reputation → user selects which to install.\n\nUse during /hub-setup setup/refresh or standalone to extend the project's resource set."
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "find-skills",
    "find-agents",
    "find-rules",
    "find-tools",
    "find-commands"
  ]
}

export default spec
