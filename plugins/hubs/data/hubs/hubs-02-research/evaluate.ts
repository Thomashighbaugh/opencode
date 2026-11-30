import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "evaluate",
  "description": "Evaluate options: compare, tech evaluation, or competitive analysis",
  "reminder": "Pick an evaluation mode.",
  "inline": true,
  "detailedDescription": "Evaluate options: side-by-side compare, technology evaluation, or competitive analysis\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- compare: Compare options via web research, output as a ranked table\n- tech: Technology evaluation — structured pros/cons comparison against alternatives\n- competitive: Competitive landscape — feature comparison matrix",
  "modes": [
    {
      "id": "compare",
      "label": "Compare",
      "description": "Compare options via web research, output as a ranked table",
      "detail": "Compare alternatives via web research. Researches multiple options (libraries, tools, approaches) and produces a structured comparison.\n\nProcess:\n1. Take the alternatives to compare (from user input).\n2. For each: websearch for docs, benchmarks, reviews, known issues; webfetch top results.\n3. Build a comparison table: criteria (rows) × alternatives (columns).\n4. Score each alternative on each criterion.\n5. Produce a recommendation with rationale.\n6. Save to .opencode/context/patterns/ with wiki compliance (update index.md, append to log.md, add YAML frontmatter, scan for cross-references).\n7. Privacy scan runs before save — if risk detected, divert to .opencode/state/harvest/ instead.\n\nUse when choosing between multiple options and the decision benefits from side-by-side comparison."
    },
    {
      "id": "tech",
      "label": "Tech evaluation",
      "description": "Technology evaluation — structured pros/cons comparison against alternatives",
      "detail": "Technology evaluation: research a specific library, framework, or tool and compare it against alternatives. Process:\n\n1. Research the primary technology: websearch for docs, benchmarks, community sentiment, known issues.\n2. Identify alternatives in the same category.\n3. Research each alternative similarly.\n4. Produce a structured evaluation table: criteria (rows) × technologies (columns). Criteria include: performance, ecosystem maturity, learning curve, maintenance burden, licensing, integration fit.\n5. Pros/cons per technology.\n6. Recommendation with rationale.\n\nOutput saved to .opencode/state/ideation/work-products/. Use when choosing between technologies and a wrong choice is expensive to reverse (ORM, state management, framework)."
    },
    {
      "id": "competitive",
      "label": "Competitive analysis",
      "description": "Competitive landscape — feature comparison matrix",
      "detail": "Competitive landscape analysis: researches competitors and produces a structured comparison. Process:\n\n1. Identify competitors (from user input or by searching the space).\n2. For each competitor: websearch for product pages, feature lists, pricing, reviews; webfetch the top pages.\n3. Extract features and build a feature comparison matrix (features × competitors).\n4. Identify positioning: where does each competitor differentiate?\n5. Identify gaps: what's missing across the field?\n6. Produce the analysis with a recommendation on positioning.\n\nOutput saved to .opencode/state/ideation/work-products/. Use for product strategy — understanding the competitive landscape before building or repositioning."
    }
  ],
  "tools": [
    "bash"
  ],
  "relatedSkills": [
    "context7-docs",
    "web-to-markdown",
    "wiki"
  ]
}

export default spec
