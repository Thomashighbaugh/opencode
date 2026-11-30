import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "new",
  "description": "Create a skill, agent, rule, tool or command: quick, guided, or init dirs",
  "reminder": "Pick a creation mode.",
  "inline": true,
  "detailedDescription": "Create a config asset (skill, agent, rule, tool, command): quick add, full guided create, or initialize the asset directories\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- quick: Quick-add wizard — write a minimal resource of any type\n- full: Create a skill, rule, tool, command, or agent (type-gated)\n- init-dirs: Wizard — create resource dirs, scan inventory, choose actions",
  "modes": [
    {
      "id": "quick",
      "label": "Quick add",
      "description": "Quick-add wizard — write a minimal resource of any type",
      "detail": "Quick-add wizard. Prompts for the essentials and writes a minimal resource file. The fast path — for full creation with scripts, references, and validation use /hub-setup create instead.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup add rule`) or `--type=rule` to skip the gate.\n\nThen prompt for:\n\n- Name (kebab-case).\n- Description (one line — what it does).\n- Scope: user (`~/.config/opencode/`) or project (`.opencode/`).\n\nWrites the minimal file for the chosen type:\n\n| Type    | Minimal output                     |\n| ------- | ---------------------------------- |\n| skill   | `SKILL.md` with YAML frontmatter     |\n| rule    | `.opencode/rules/{name}.md`          |\n| tool    | `.opencode/tools/{name}.ts` stub      |\n| command | `.opencode/commands/{name}.md`        |\n| agent   | `agents/{name}.md`                   |\n\nUse when you have a simple resource to add quickly without the full creation workflow."
    },
    {
      "id": "full",
      "label": "Full create",
      "description": "Create a skill, rule, tool, command, or agent (type-gated)",
      "detail": "Full end-to-end creation workflow for any OpenCode resource type. Absorbs the former per-type creators (skill / agent / command / rule) into a single type-gated command.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup create skill`) or `--type=skill` to skip the gate.\n\n## Dispatch\n\nLoad and follow the creator for the chosen type:\n\n| Type    | Workflow                 | Output                                              |\n| ------- | ------------------------ | --------------------------------------------------- |\n| skill   | `skill-creator`          | `skills/{name}/SKILL.md` + bundled scripts/references |\n| rule    | `rule-generator`         | `.opencode/rules/{name}.md` (+ registration)         |\n| tool    | `tool-creator`           | `tools/{name}.ts` or `.opencode/tools/{name}.ts`     |\n| command | `opencode-command-creator` | `.opencode/commands/{name}.md`                       |\n| agent   | `opencode-agent-creator` | `agents/{name}.md`                                   |\n\nEach workflow: gather requirements → design structure → write → validate. For a quick, simple resource use /hub-setup add; to iterate an existing one use /hub-setup update.\n\nUse when creating a reusable resource that others (or future-you) will use."
    },
    {
      "id": "init-dirs",
      "label": "Init directories",
      "description": "Wizard — create resource dirs, scan inventory, choose actions",
      "detail": "Interactive setup wizard for resource directories.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skills   2. rules   3. tools   4. commands   5. agents\n\nPass the type inline (e.g. `/hub-setup setup agent`) or `--type=agent` to skip the gate. With no type given, steps run across all types.\n\nSteps:\n\n1. Create the resource directories if they don't exist (user + project scope).\n2. Scan the existing inventory in both scopes.\n3. Offer actions: add a new resource, list existing, scan the current conversation for opportunities, import a resource from a file/URL, or done.\n\nUse when first setting up a resource type for a project or user account."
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
    "tool-creator",
    "learner"
  ]
}

export default spec
