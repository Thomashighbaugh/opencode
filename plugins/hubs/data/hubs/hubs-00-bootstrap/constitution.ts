import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "constitution",
  "description": "Project governance — code, UX, performance, security principles",
  "reminder": "Establish project governance principles.",
  "inline": true,
  "detailedDescription": "Establishes project governance principles — a \"constitution\" that subsequent work must comply with. Covers:\n\n- Code quality principles: complexity limits, duplication thresholds, coverage minimums.\n- UX principles: accessibility standards, performance budgets, interaction patterns.\n- Performance principles: response time targets, query complexity limits, bundle size limits.\n- Security principles: auth requirements, data handling rules, dependency vetting.\n\nThe constitution is saved as a durable artifact (.opencode/context/decisions.md or a dedicated governance doc). Subsequent /orchestrate-hub spec-driven and /orchestrate-hub work references the constitution as constraints.\n\nUse at the start of a project (or a major reset) to establish non-negotiable principles before features are built. Prevents the \"we should have decided that earlier\" problem.",
  "tools": [
    "bash"
  ],
  "rules": [
    "security"
  ],
  "relatedSkills": [
    "adr-skill"
  ]
}

export default spec
