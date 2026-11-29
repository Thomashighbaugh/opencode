import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "readme",
  description: "Rewrite README to match the current codebase, keeping its tone",
  reminder: "Update README with current codebase state.",
  skill: "readme-updater",

  detailedDescription: `Updates the README to reflect the current codebase state via the readme-updater skill. Scans:

- Agents, skills, tools, rules, commands, archetypes (each with agents/, rules/, skills/, tools/ subdirs), plugins.
- Project structure and configuration.
- Existing README content.

When documenting archetypes, note that each contains four subdirectories (agents/, rules/, skills/, tools/) — all four must be provisioned per-project: agents/ and rules/ go in opencode.jsonc, skills/ and tools/ are copied/linked into .opencode/.

Preserves the existing tone, links, and structure — it updates content, doesn't rewrite from scratch. Output is SEO-optimized and technically proficient.

Use when the codebase has changed significantly and the README is stale. For a README with no existing structure to preserve, use \`readme-craft\` instead.`,

  tools: TOOLS_LOADSKILL_BASH,
  relatedSkills: ["crafting-effective-readmes"],
  examples: [
    { input: "/copyedit-hub readme", approach: "Scans the repo, diffs the README against current state, updates stale sections in place while keeping tone and anchors." },
  ],
}

export default spec
