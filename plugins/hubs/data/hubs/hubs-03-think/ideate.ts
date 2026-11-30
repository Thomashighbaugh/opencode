import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "ideate",
  "description": "Generate and refine ideas using one of six thinking methods",
  "reminder": "Pick an ideation method.",
  "inline": true,
  "detailedDescription": "Generate and refine ideas: brainstorm, spark, refine, double diamond, tree of thoughts, or a thinking partner\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- brainstorm: Free-form idea generation — diverge then converge\n- spark: Project-aware idea prompts, short and expandable\n- refine: Diverge/converge iteration — expand ideas, then sharpen them\n- double-diamond: Design Council framework — discover, define, develop, deliver\n- tree-of-thoughts: ⚠️ EXPENSIVE: Explore parallel solution branches for open-ended problems\n- thinking-partner: Structured thinking partner — pass instructions directly to @deep-thinker",
  "modes": [
    {
      "id": "brainstorm",
      "label": "Brainstorm",
      "description": "Free-form idea generation — diverge then converge",
      "detail": "Free-form idea generation followed by clustering and prioritization. Two phases:\n\n1. Diverge: generate many ideas on the topic without judgment. Quantity over quality — the goal is breadth. No idea is rejected during generation.\n2. Converge: cluster related ideas, identify themes, and prioritize. Ideas are grouped by theme, ranked by impact/feasibility, and the top candidates are highlighted.\n\nUse at the very start of a project or feature when you don't yet know what you want — exploration before commitment. NOT for tasks where you already know the goal (use /think-hub plan or /think-hub decomposition for those).\n\nOutput: a prioritized list of ideas grouped by theme, saved to .opencode/state/ideation/work-products/."
    },
    {
      "id": "spark",
      "label": "Spark",
      "description": "Project-aware idea prompts, short and expandable",
      "detail": "Generates short, high-signal idea sparks anchored in the actual project. Unlike /think-hub brainstorm (free-form, no codebase awareness), spark first scans the project for concrete surfaces to improve or expand, then produces a structured output of short prompts — each just enough to ignite further exploration.\n\nProcess:\n1. Optionally accept a user-provided area or theme to focus on (e.g. \"performance\", \"api design\", \"ux\"). If none given, scan broadly.\n2. Scan the project: read top-level structure, package.json/Cargo.toml/etc., key source directories, existing agents/skills/tools/rules. Identify patterns, gaps, rough edges, and growth vectors.\n3. Split output into two sections — IMPROVEMENTS (refine what exists) and EXPANSIONS (add new capability). Each item is a short 1-2 sentence prompt — not a spec, not a plan, just a spark.\n4. Output as a markdown table with columns: Area, Spark, Effort (S/M/L). Optionally also as an unordered list if the user prefers list format.\n5. Save to .opencode/state/ideation/work-products/{timestamp}_spark_{theme}.md\n\nEach spark should be concrete enough to be actionable but open enough to explore: \"Add retry with exponential backoff to the API client's fetch calls\" not just \"improve error handling\". Use when you know the project has potential but don't know where to start iterating — the output feeds directly into /think-hub plan, /think-hub decomposition, or /think-hub refine."
    },
    {
      "id": "refine",
      "label": "Refine",
      "description": "Diverge/converge iteration — expand ideas, then sharpen them",
      "detail": "Iterative refinement through diverge/converge cycles. Each cycle:\n\n1. Diverge: take the current idea and expand it — explore adjacent possibilities, variations, and implications.\n2. Converge: evaluate the expanded set and sharpen the idea — keep the strongest elements, cut the rest.\n\nMultiple cycles progressively sharpen a rough idea into a concrete, actionable concept. The number of cycles is configurable (default: 2-3).\n\nUse when you have a rough idea that needs sharpening before it's actionable. Different from brainstorm (which generates from scratch) — refine starts with an existing idea and improves it.",
      "skill": "idea-refine"
    },
    {
      "id": "double-diamond",
      "label": "Double diamond",
      "description": "Design Council framework — discover, define, develop, deliver",
      "detail": "Double Diamond design framework with four phases arranged as two diamonds (diverge→converge, diverge→converge):\n\n1. Discover (diverge): explore the problem space broadly — user research, existing solutions, constraints, pain points. Don't narrow yet.\n2. Define (converge): synthesize findings into a clear problem statement. What exactly are we solving?\n3. Develop (diverge): explore the solution space broadly — multiple approaches, prototypes, alternatives. Don't commit yet.\n4. Deliver (converge): select and refine the best solution into a deliverable spec.\n\nThe two diamonds ensure you don't jump to a solution before understanding the problem (common LLM mistake). Use for product/design tasks where understanding the problem is as important as the solution."
    },
    {
      "id": "tree-of-thoughts",
      "label": "Tree of thoughts",
      "description": "⚠️ EXPENSIVE: Explore parallel solution branches for open-ended problems",
      "detail": "Tree of Thoughts exploration: explores multiple solution branches in parallel, evaluates each, and recommends the best path. Unlike linear reasoning (which commits to one approach), ToT branches at decision points and explores alternatives.\n\nProcess:\n1. Identify decision points in the problem.\n2. At each decision point, branch: explore each alternative in parallel as a sub-agent.\n3. Evaluate each branch's outcome (does it look promising?).\n4. Prune weak branches, expand promising ones.\n5. Continue until terminal nodes are reached, then recommend the best path.\n\nThe cost is high because each branch is a separate reasoning chain. The skill warns the user and asks for confirmation before proceeding.\n\nUse for open-ended design problems where the best approach is genuinely unclear and exploring alternatives has high value. NOT for tasks where the approach is known — that's a waste of 10× the cost.",
      "skill": "tree-of-thoughts",
      "cost": "⚠️ EXPENSIVE: ~10× cost due to parallel branch exploration. The skill asks for confirmation before proceeding. Only use for genuinely ambiguous problems."
    },
    {
      "id": "thinking-partner",
      "label": "Thinking partner",
      "description": "Structured thinking partner — pass instructions directly to @deep-thinker",
      "detail": "Delegates directly to the @deep-thinker agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "deep-thinker"
    }
  ],
  "tools": [
    "bash",
    "glob",
    "grep",
    "read",
    "loadSkill",
    "listAgents"
  ],
  "warnings": [
    "⚠️ EXPENSIVE: ~10× cost due to parallel branch exploration. The skill asks for confirmation before proceeding. Only use for genuinely ambiguous problems."
  ]
}

export default spec
