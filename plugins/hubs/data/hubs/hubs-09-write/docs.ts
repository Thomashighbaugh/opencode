import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "docs",
  "description": "Write documentation: README rewrite, new README, or technical writing",
  "reminder": "Pick a documentation mode.",
  "inline": true,
  "detailedDescription": "Write documentation: README rewrite, new README, or technical writing\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- readme-rewrite: Rewrite README to match the current codebase, keeping its tone\n- readme-new: Write a README from scratch for a given audience and project type\n- technical: Technical documentation writer — pass instructions to @writer",
  "modes": [
    {
      "id": "readme-rewrite",
      "label": "Rewrite README",
      "description": "Rewrite README to match the current codebase, keeping its tone",
      "detail": "Updates the README to reflect the current codebase state via the readme-updater skill. Scans:\n\n- Agents, skills, tools, rules, commands, archetypes (each with agents/, rules/, skills/, tools/ subdirs), plugins.\n- Project structure and configuration.\n- Existing README content.\n\nWhen documenting archetypes, note that each contains four subdirectories (agents/, rules/, skills/, tools/) — all four must be provisioned per-project: agents/ and rules/ go in opencode.jsonc, skills/ and tools/ are copied/linked into .opencode/.\n\nPreserves the existing tone, links, and structure — it updates content, doesn't rewrite from scratch. Output is SEO-optimized and technically proficient.\n\nUse when the codebase has changed significantly and the README is stale. For a README with no existing structure to preserve, use `readme-craft` instead.",
      "skill": "readme-updater"
    },
    {
      "id": "readme-new",
      "label": "New README",
      "description": "Write a README from scratch for a given audience and project type",
      "detail": "Writes a README from nothing, using the crafting-effective-readmes skill. Where `readme` updates an existing file in place, this selects a structure for the audience and project type:\n\n- **Library / package** — install, quickstart, API surface, compatibility.\n- **Application / service** — what it does, how to run it, configuration, deployment.\n- **Tool / CLI** — usage, flags, examples, exit behaviour.\n- **Internal / monorepo package** — purpose, ownership, how it fits the other packages.\n\nIt matches heading order and depth to the audience (end user vs contributor vs maintainer) and avoids the generic badge-and-bullet template when the project does not warrant one.\n\nUse when there is no README, or the existing one is structural rubble that `readme` would only decorate.",
      "skill": "crafting-effective-readmes"
    },
    {
      "id": "technical",
      "label": "Technical writing",
      "description": "Technical documentation writer — pass instructions to @writer",
      "detail": "Delegates directly to the @writer agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@writer"
    }
  ],
  "tools": [
    "loadSkill",
    "bash"
  ],
  "relatedSkills": [
    "crafting-effective-readmes",
    "readme-updater"
  ]
}

export default spec
