import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "requirements",
  "description": "Define requirements: interview, analysis, JTBD, story or impact mapping",
  "reminder": "Pick a requirements method.",
  "inline": true,
  "detailedDescription": "Define requirements: interview, analysis, gap analysis, jobs to be done, story mapping, impact mapping, or lean canvas\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- interview: Socratic interview with ambiguity gating — crystallize vague requirements\n- analyze: Hand feature requirements analysis to the specialist\n- gap-analysis: Strategic analyst — pass instructions directly to @analyst\n- jtbd: Jobs-to-be-done — frame requirements around customer functional jobs\n- story-mapping: User story mapping — journey spine with release prioritization\n- impact-mapping: Goal mapping — trace deliverables to business impact\n- lean-canvas: Lean business model — problem, solution, metrics, competitive advantage",
  "modes": [
    {
      "id": "interview",
      "label": "Interview",
      "description": "Socratic interview with ambiguity gating — crystallize vague requirements",
      "detail": "Socratic interview that interrogates every ambiguity in a vague request until requirements are concrete enough to implement without rework. Mathematical ambiguity gating: the interview won't conclude until an ambiguity score drops below a threshold.\n\nThe interviewer asks one question at a time, walks down each branch of the decision tree, and provides recommended answers to reduce user burden. Questions cover: scope boundaries, edge cases, error handling, integration points, non-functional requirements, and success criteria.\n\nUse when a request is vague (\"make the app better\", \"improve performance\", \"add reporting\") and you need to crystallize it into concrete, implementable requirements before planning. The interview output is a requirements document that feeds into /think-hub plan or /orchestrate-hub patterns.",
      "skill": "deep-interview"
    },
    {
      "id": "analyze",
      "label": "Analyze",
      "description": "Hand feature requirements analysis to the specialist",
      "detail": "Delegates directly to the @requirements-analyzer agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@requirements-analyzer"
    },
    {
      "id": "gap-analysis",
      "label": "Gap analysis",
      "description": "Strategic analyst — pass instructions directly to @analyst",
      "detail": "Delegates directly to the @analyst agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@analyst"
    },
    {
      "id": "jtbd",
      "label": "Jobs to be done",
      "description": "Jobs-to-be-done — frame requirements around customer functional jobs",
      "detail": "Jobs-to-be-Done framework: frames requirements around what the customer is trying to accomplish (the \"job\"), not features. A job is the progress a person is trying to make in a particular circumstance.\n\nProcess:\n1. Identify the functional job: what is the customer trying to get done? (e.g. \"commute to work\", not \"drive a car\").\n2. Identify emotional/social jobs: how do they want to feel / be perceived?\n3. Map the job steps: understand, look, decide, use, maintain.\n4. Identify pains (obstacles) and gains (desired outcomes) at each step.\n5. Derive requirements from the job steps, not from feature wishes.\n\nOutput: a JTBD map + requirements derived from jobs. Use when feature requests are vague and you need to understand the underlying need. Especially useful for product strategy."
    },
    {
      "id": "story-mapping",
      "label": "Story mapping",
      "description": "User story mapping — journey spine with release prioritization",
      "detail": "User story mapping: arranges features/stories along a user journey spine (the horizontal axis = steps in the user's journey) with priority lanes (the vertical axis = must-have, should-have, could-have).\n\nProcess:\n1. Map the user journey backbone: the key steps a user takes (e.g. \"sign up → onboard → first use → daily use → refer\").\n2. For each step, brainstorm stories/features that serve it.\n3. Prioritize vertically: the top lane is the minimum viable journey (release 1), lower lanes are subsequent releases.\n4. The map reveals the minimum end-to-end journey (top lane) and the full vision (all lanes).\n\nOutput: a story map (markdown table or Mermaid) + release plan. Use for product planning where you want to sequence features by user value and deliver in vertical slices."
    },
    {
      "id": "impact-mapping",
      "label": "Impact mapping",
      "description": "Goal mapping — trace deliverables to business impact",
      "detail": "Impact mapping traces deliverables back to business goals through a four-level map:\n\n1. Why (business goal): what business outcome are we trying to achieve? (e.g. \"reduce churn by 20%\").\n2. Who (actors): who can produce the impact? (e.g. \"at-risk users\", \"support team\").\n3. How (impacts): what behavior change in those actors produces the goal? (e.g. \"at-risk users see value before they cancel\").\n4. What (deliverables): what features deliver the impact? (e.g. \"in-app value recap email at day 30\").\n\nThe map ensures every deliverable traces to a business goal. If a feature can't be traced to a goal, it's cut. This prevents feature bloat and keeps the roadmap goal-oriented.\n\nOutput: an impact map (tree structure) + prioritized deliverables. Use for roadmap planning and feature prioritization where business alignment matters."
    },
    {
      "id": "lean-canvas",
      "label": "Lean canvas",
      "description": "Lean business model — problem, solution, metrics, competitive advantage",
      "detail": "Lean Canvas: a one-page business model framework with sections:\n\n1. Problem: top 3 problems.\n2. Customer segments: target customers and early adopters.\n3. Unique value proposition: the single clear message.\n4. Solution: top 3 features addressing the problems.\n5. Channels: paths to customers.\n6. Revenue streams: how money is made.\n7. Cost structure: customer acquisition costs, distribution, hosting, people.\n8. Key metrics: activities to measure success.\n9. Unfair advantage: what can't be easily copied.\n\nThe canvas forces concision — one page, no fluff. Use for product/business strategy at the idea stage, before committing to implementation. Helps validate the business model before building."
    }
  ],
  "tools": [
    "loadSkill",
    "bash"
  ],
  "relatedSkills": [
    "graph-thinking"
  ]
}

export default spec
