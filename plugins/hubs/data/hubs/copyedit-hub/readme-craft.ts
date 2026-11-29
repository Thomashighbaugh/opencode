import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "readme-craft",
  description: "Write a README from scratch for a given audience and project type",
  reminder: "Author a README from scratch.",
  skill: "crafting-effective-readmes",

  detailedDescription: `Writes a README from nothing, using the crafting-effective-readmes skill. Where \`readme\` updates an existing file in place, this selects a structure for the audience and project type:

- **Library / package** — install, quickstart, API surface, compatibility.
- **Application / service** — what it does, how to run it, configuration, deployment.
- **Tool / CLI** — usage, flags, examples, exit behaviour.
- **Internal / monorepo package** — purpose, ownership, how it fits the other packages.

It matches heading order and depth to the audience (end user vs contributor vs maintainer) and avoids the generic badge-and-bullet template when the project does not warrant one.

Use when there is no README, or the existing one is structural rubble that \`readme\` would only decorate.`,

  tools: TOOLS_LOADSKILL_BASH,
  relatedSkills: ["readme-updater"],
  examples: [
    { input: "/copyedit-hub readme-craft for a CLI tool aimed at developers", approach: "Picks the tool structure: one-line purpose, install, usage with real flags, examples, exit codes. No badge wall." },
  ],
}

export default spec
