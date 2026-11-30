import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "plan",
  "description": "Plan the work: interview, decomposition, spiral, rpikit, estimate, status",
  "reminder": "Pick a planning method.",
  "inline": true,
  "detailedDescription": "Plan the work: interview, decomposition, spiral, rpikit, pwf, estimate, or plan status\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- interview: Interview-style strategic planning — clarify goals, break into tasks\n- decomposition: Break complex work into ordered, verifiable subtasks\n- spiral: Risk-driven iterative planning — each cycle targets highest-risk items first\n- rpikit: Research-Plan-Implement — stakes-based rigor scaling\n- pwf: Filesystem-as-disk planning — quality-gated convergence with recovery\n- estimate: Estimate development effort — pass instructions directly to @effort-estimator\n- status: Show current ideation state",
  "modes": [
    {
      "id": "interview",
      "label": "Planning interview",
      "description": "Interview-style strategic planning — clarify goals, break into tasks",
      "detail": "Interview-style strategic planning that produces a structured, ordered implementation plan. The planner asks targeted questions to clarify the goal, scope, constraints, and success criteria, then decomposes the work into a sequence of verifiable tasks.\n\nEach task in the output plan has:\n- A clear objective (what to do)\n- Acceptance criteria (how to verify it's done)\n- Dependencies (what must complete first)\n- Estimated effort\n\nThe plan is saved to .opencode/state/ideation/work-products/ as a markdown document. It becomes the input for /orchestrate-hub patterns (plan-execute, subagent-driven, ralph with the plan as goal).\n\nUnlike /think-hub decomposition (which just breaks work down), plan includes an interview phase to ensure the goal is fully understood before decomposition. Use when the goal is clear enough to plan but has ambiguities that need clarification.",
      "skill": "plan"
    },
    {
      "id": "decomposition",
      "label": "Decomposition",
      "description": "Break complex work into ordered, verifiable subtasks",
      "detail": "Decomposes a complex task into an ordered list of actionable subtasks. Unlike /think-hub plan (which includes an interview), decomposition assumes the goal is already clear and just breaks it down.\n\nEach subtask has:\n- A one-line objective\n- Verifiable completion criteria\n- Dependencies on prior subtasks (ordered)\n\nThe decomposition produces a flat or tree-structured task list. The output is ready to feed into /think-hub plan-execute, /orchestrate-hub ralph (with the task list as the goal), or /orchestrate-hub subagent-driven.\n\nUse when you have a clear task and need to break it into implementable pieces. For tasks that need clarification first, use /think-hub plan."
    },
    {
      "id": "spiral",
      "label": "Spiral",
      "description": "Risk-driven iterative planning — each cycle targets highest-risk items first",
      "detail": "Spiral development: iterative cycles where each cycle prioritizes the highest-risk items first. Each spiral:\n\n1. Identify risks: what's most likely to fail or cause rework?\n2. Plan the spiral: target the highest-risk item.\n3. Implement: build the risky part first.\n4. Evaluate: did the risk materialize? What did we learn?\n5. Next spiral: re-rank risks with new knowledge, target the now-highest-risk item.\n\nBy attacking risk first, you learn the hard things early when rework is cheapest. If a risk kills the project, you find out in spiral 1, not spiral 10.\n\nUse when the project has significant unknowns (technical, domain, integration) and you want to de-risk early rather than discover problems late."
    },
    {
      "id": "rpikit",
      "label": "RPI kit",
      "description": "Research-Plan-Implement — stakes-based rigor scaling",
      "detail": "Research-Plan-Implement (RPI) methodology with stakes-based rigor scaling:\n\n1. Research: understand the problem before touching code. The \"Iron Law\" — don't write code until the problem is understood. Research depth scales with stakes: a typo fix needs minimal research; a payment system needs deep research.\n2. Plan: produce an implementation plan informed by the research.\n3. Implement: build against the plan.\n\nStakes-based rigor scaling:\n- Low stakes (typo, cosmetic): minimal research, direct implementation.\n- Medium stakes (feature, refactor): moderate research, plan then implement.\n- High stakes (security, payment, data migration): deep research, formal plan, review before implementation.\n\nThe Iron Law prevents the common LLM failure of jumping to code before understanding the problem. Use when the stakes warrant research before implementation — especially for high-stakes changes."
    },
    {
      "id": "pwf",
      "label": "Plan with files",
      "description": "Filesystem-as-disk planning — quality-gated convergence with recovery",
      "detail": "Planning-with-files methodology: treats the filesystem as persistent disk and the context window as RAM. A three-file pattern:\n\n1. plan.md: the evolving plan. Read at the start of each session, written at the end. Survives context compaction.\n2. progress.md: what's done, what's in progress, what's blocked. Updated continuously.\n3. decisions.md: key decisions made and their rationale. Append-only.\n\nThe quality-gated convergence ensures the plan isn't considered done until quality criteria pass. Session recovery means a new session can resume by reading the three files — no context window dependency.\n\nUse for long-running, multi-session work where context will compact or sessions will restart. The files are the source of truth, not the context window. This aligns with the durable context strategy (.opencode/context/)."
    },
    {
      "id": "estimate",
      "label": "Estimate effort",
      "description": "Estimate development effort — pass instructions directly to @effort-estimator",
      "detail": "Delegates directly to the @effort-estimator agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@effort-estimator"
    },
    {
      "id": "status",
      "label": "Plan status",
      "description": "Show current ideation state",
      "detail": "Shows the current state of the ideation hub: work products, checkpoints, state files, and modification times. Read-only."
    }
  ],
  "tools": [
    "loadSkill",
    "taskTodos",
    "bash"
  ],
  "rules": [
    "karpathy-guidelines",
    "context-strategy"
  ],
  "relatedSkills": [
    "planning-and-task-breakdown"
  ]
}

export default spec
