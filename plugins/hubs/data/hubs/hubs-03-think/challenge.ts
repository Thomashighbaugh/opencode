import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "challenge",
  "description": "Stress-test a plan or idea: grill, adversarial debate, or the ralplan gate",
  "reminder": "Pick a challenge method.",
  "inline": true,
  "detailedDescription": "Stress-test a plan or idea: grill, adversarial debate, or the ralplan gate\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- grill: Stress-test a plan with relentless one-at-a-time questioning\n- adversarial-debate: Spec validation via oppositional debate — proposer vs critics\n- ralplan: Consensus planning gate — validate plan is concrete enough to execute",
  "modes": [
    {
      "id": "grill",
      "label": "Grill",
      "description": "Stress-test a plan with relentless one-at-a-time questioning",
      "detail": "Relentless Socratic questioning that stress-tests a plan or design before implementation. The griller:\n\n1. Decomposes the plan into a decision tree.\n2. Walks down each branch one question at a time — not all at once. Each question resolves one decision before moving to the next.\n3. For each question, provides a recommended answer (the user can accept or override).\n4. Resolves dependencies between decisions: if decision B depends on A, A is resolved first.\n5. Surfaces hidden assumptions that would cause rework if discovered during implementation.\n\nThe output is a fully-stress-tested plan with every decision resolved and every assumption surfaced. Use before committing to implementation — especially for plans from /think-hub plan, /build-hub architecture, or any design that seems \"done\" but might hide assumptions.\n\n## Gatekeeping Question\n\nBefore grilling, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — what to grill?**\n> 1. Type a plan/topic inline (e.g. \"replace JWT auth with session cookies\")\n> 2. Select an existing plan file (list .opencode/state/ideation/*.md)\n> (or type a path)\n\nResolved answer is either the inline topic or `--plan=<file>`.",
      "skill": "grilling"
    },
    {
      "id": "adversarial-debate",
      "label": "Adversarial debate",
      "description": "Spec validation via oppositional debate — proposer vs critics",
      "detail": "Spec validation through structured adversarial debate:\n\n1. Proposer: presents the spec/design and argues it's sound.\n2. Security critic: argues the spec has security flaws (attack surface, auth gaps, injection, data exposure).\n3. Performance critic: argues the spec has performance flaws (N+1 queries, unbounded queries, missing indexes, scaling cliffs).\n4. Judge: weighs the arguments and produces a verdict — the spec passes, passes with conditions, or fails with specific issues to fix.\n\nThe debate is structured, not free-form. Each role has a mandate to find flaws in their domain. The judge prevents the proposer from dismissing valid criticisms.\n\nUse for high-stakes specs where a single perspective might miss critical flaws. The adversarial structure forces thorough examination.\n\n## Gatekeeping Question\n\nBefore debating, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — what to debate?**\n> 1. Type a topic/claim inline (e.g. \"our token rotation is secure\")\n> 2. Select an existing spec/design file (list *.md specs/designs)\n> (or type a path)\n\nResolved answer is either the inline topic or `--spec=<file>`."
    },
    {
      "id": "ralplan",
      "label": "Ralplan gate",
      "description": "Consensus planning gate — validate plan is concrete enough to execute",
      "detail": "Consensus planning gate that validates a plan is concrete enough to execute before any implementation begins. Multiple agents independently evaluate the plan's concreteness, then consensus is reached on whether it's ready.\n\nThe gate checks for: vague tasks (\"improve X\" without criteria), missing dependencies, unverified assumptions, undefined edge cases, and unclear acceptance criteria. If the plan fails the gate, the specific weaknesses are reported so the plan can be refined.\n\nUse after /think-hub plan (or any planning step) and before /orchestrate-hub. It's the quality gate between planning and execution — prevents executing a plan that's too vague to succeed. This is especially important for hub-to-hub handoffs where a vague plan would cause the executor to flounder.\n\n## Gatekeeping Question\n\nBefore validating, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — which plan to validate?**\n> 1. Select an existing plan file (list .opencode/state/ideation/*.md)\n> 2. Type a topic — generate the plan first via /think-hub plan\n> (or type a path)\n\nResolved answer maps to `--plan=<file>`.",
      "skill": "ralplan"
    }
  ],
  "tools": [
    "loadSkill",
    "bash",
    "listAgents"
  ],
  "relatedSkills": [
    "deep-interview",
    "self-consistency"
  ]
}

export default spec
