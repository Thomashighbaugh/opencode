import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "naming",
  description: "Apply A/HC/LC naming conventions to variables, functions, files",
  reminder: "Review or fix identifier naming.",
  skill: "naming-cheatsheet",

  detailedDescription: `Applies the A/HC/LC naming pattern (Action, High Context, Low Context) to identifiers, using the naming-cheatsheet skill. Language-agnostic and applied per-language idiom, not imposed across languages.

The pattern: \`prefix? + action + highContext + lowContext\`, e.g. \`getUserMessages\`, \`hasUnreadNotifications\`, \`isPaymentEnabled\`. It covers:

- **Actions** — get/set, create/add, remove/delete, increment, update, refactor.
- **Predicates** — is/has/should, stated so the name reads true when the value is true.
- **Boolean traps** — names that read true for a false value.
- **Abbreviations** — kept only when the team already uses them.
- **Files and directories** — matched to the repo's existing convention, not renamed to the skill's preference.

Use when naming new symbols, or when reviewing a diff for consistency. It reviews and proposes; it renames only on request, because a rename is a cross-file change with its own risk.`,

  tools: TOOLS_LOADSKILL_BASH,
  relatedSkills: ["code-reviewer", "code-simplification"],
  examples: [
    { input: "/copyedit-hub naming src/utils/helpers.ts", approach: "Renames getUserDataInfo to getUser, flags isEnabled = false as a boolean trap, proposes parseInvoice over invoiceParser with a reason per change." },
  ],
  warnings: ["Renames are cross-file edits. Propose first, apply on request, and run tests after."],
}

export default spec
