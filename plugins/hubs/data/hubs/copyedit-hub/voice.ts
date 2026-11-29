import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "voice",
  description: "Track characters, relationships, scenes, and themes across a story",
  reminder: "Writer memory for fiction projects.",
  skill: "writer-memory",

  detailedDescription: `Maintains an agentic memory system for long-form fiction, using the writer-memory skill. It records and recalls:

- **Characters** — names, roles, physical details, voice, what they want.
- **Relationships** — who knows whom, current state, what changed and when.
- **Scenes** — what happened, where, in what order.
- **Themes** — the through-lines a scene is serving.

The memory lives in a project-scoped store so a later chapter can query "what does Mara know about the brother" without re-reading the manuscript. It catches continuity errors: a character spelled two ways, a detail that contradicts an earlier scene, a relationship that regressed without a scene showing it.

Use when a manuscript has outgrown what its author can hold in memory, or before drafting a chapter that depends on earlier events.`,

  tools: TOOLS_LOADSKILL_BASH,
  rules: ["context-strategy"],
  examples: [
    { input: "/copyedit-hub voice register chapter 3 and check continuity", approach: "Records the new scenes, then reports: one name spelled two ways, and a scene where a character references a letter that chapter 1 says was burned." },
  ],
  warnings: ["Stores character and plot data in project state. Keep the store out of any publishable manuscript diff."],
}

export default spec
