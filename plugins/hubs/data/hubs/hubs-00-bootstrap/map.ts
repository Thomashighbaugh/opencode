import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "map",
  "description": "Map a codebase for agents: stack and architecture, or AGENTS.md files",
  "reminder": "Pick a mapping mode.",
  "inline": true,
  "detailedDescription": "Map a codebase for agents: parallel stack, architecture and convention analysis, or hierarchical AGENTS.md files\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- codebase: Parallel agents map a brownfield codebase before setup\n- agents-md: Update root AGENTS.md and write one per directory explaining what is there",
  "modes": [
    {
      "id": "codebase",
      "label": "Map codebase",
      "description": "Parallel agents map a brownfield codebase before setup",
      "detail": "Maps an existing brownfield codebase before full init. Spawns parallel agents to analyze:\n\n- Stack detection (@stack-detector): languages, frameworks, tools.\n- Architecture (@architect): module structure, patterns, coupling.\n- Conventions (@convention-extractor): naming, file org, error handling, testing patterns.\n- Integration points: external services, APIs, databases.\n\nThe parallel agents produce a comprehensive codebase map that informs the subsequent setup phases. Use when taking over an existing codebase — you need to understand it before you can configure Hubs for it.\n\n## Relationship to setup --full Phase 6\n\nThis subcommand is a standalone subset of Phase 6 (Context Capture) from the `setup --full` pipeline. The difference:\n\n- `map-codebase` (standalone): Runs the parallel agent analysis only, outputs to state. Does NOT synthesize context files or upgrade agents. Use for one-off analysis.\n- `setup --full` Phase 6: Runs the same parallel agents, THEN synthesizes their output into .opencode/context/ files, THEN upgrades Phase 4 agent wrappers with deep project knowledge. Full integration.\n\nUse `map-codebase` when you want analysis without committing to a full setup. Use `setup --full` when you want the complete pipeline including agent upgrade."
    },
    {
      "id": "agents-md",
      "label": "AGENTS.md files",
      "description": "Update root AGENTS.md and write one per directory explaining what is there",
      "detail": "Updates the project's root AGENTS.md and recursively ensures every meaningful directory has its own AGENTS.md file that explains what lives there and why — the same role a README plays for a directory, but for the agent's navigation of the codebase.\n\nProcess:\n1. Scan the project root for meaningful directories (source, config, tests, scripts, tools, skills, agents, rules, plugins, etc.).\n2. Write or update the root AGENTS.md to describe the project as a whole and list top-level directories.\n3. For each meaningful subdirectory, write an AGENTS.md that documents:\n   - What the directory/module does\n   - Key files and their purposes\n   - Patterns and conventions used there\n   - Dependencies and relationships\n   - Testing approach (if applicable)\n4. Parent AGENTS.md files summarize; child AGENTS.md files detail. An agent reading any AGENTS.md gets context for that directory without needing to read the code.\n\nEach directory AGENTS.md serves the same purpose as a README in that location: it explains what is there and why, so anyone (human or agent) entering the directory understands its role in the project.\n\nUse when the codebase has grown enough that navigating it requires documentation at every level, or when onboarding new agents to a brownfield codebase.",
      "skill": "deepinit"
    }
  ],
  "tools": [
    "listAgents",
    "bash",
    "loadSkill"
  ],
  "rules": [
    "context-strategy",
    "file-operations"
  ],
  "relatedSkills": [
    "stack-recommender",
    "provision",
    "deepinit",
    "readme-updater"
  ]
}

export default spec
