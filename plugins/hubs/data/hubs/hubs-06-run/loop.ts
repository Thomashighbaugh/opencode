import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "loop",
  "description": "Run one agent in a loop until done: ralph, react, autopilot, and more",
  "reminder": "Pick a loop pattern.",
  "inline": true,
  "detailedDescription": "Run one agent in a loop until done: ralph, react, self-assess, evolutionary, autopilot, or devin\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- ralph: Persistent loop — keeps working until task is verified complete\n- react: ReAct loop — think, act, observe, reason, repeat until done\n- self-assess: Iterate: execute, critique against thresholds, refine, repeat\n- evolutionary: Ship incrementally, validating fitness each generation\n- autopilot: Full autonomous execution from idea to working code\n- devin: Autonomous plan → code → debug → deploy with root-cause loops",
  "modes": [
    {
      "id": "ralph",
      "label": "Ralph",
      "description": "Persistent loop — keeps working until task is verified complete",
      "detail": "Self-referential execution loop that persists until a configurable verifier confirms task completion. The agent repeatedly: (1) assesses remaining work against the goal, (2) executes the next highest-value step, (3) runs a verification check, (4) if not complete, loops back to step 1.\n\nUse when you have a clear, verifiable end-state and want the agent to grind through multi-step work autonomously without manual \"continue?\" prompts between iterations. The loop is bounded by the verification gate — it stops the moment the verifier returns \"complete\", not when the agent feels done.\n\nState is persisted to .opencode/state/orchestration/ so an interrupted ralph session can resume from the last checkpoint.\n\n## Gatekeeping Question\n\nBefore looping, ask (passing the flag skips the question — non-interactive path):\n\n> **Question 1 — verifier agent?**\n> 1. @verifier — general completion review (default)\n> 2. @qa-tester — interactive/functional verification\n> 3. @security-reviewer — security-sensitive work\n> 4. @code-reviewer — code-quality gate\n> (or type your own @agent)\n>\n> **Question 2 — completion goal?** — type your own (preset: \"all tests pass\")\n\nResolved answers map to `--verifier=@x` and `--goal=\"...\"`.\n\nKey behaviors:\n- Each iteration produces concrete progress (file changes, test runs, etc.) — never just narration\n- Self-verifies against the stated goal before claiming completion\n- If stuck after N iterations with no progress, escalates rather than loops infinitely\n- Checkpoints written every iteration so resume is lossless",
      "skill": "ralph"
    },
    {
      "id": "react",
      "label": "ReAct",
      "description": "ReAct loop — think, act, observe, reason, repeat until done",
      "detail": "Implements the ReAct (Reasoning + Acting) pattern. Each cycle:\n\n1. Reason: the agent reasons about the current state and what to do next (produces a thought).\n2. Act: the agent takes an action (runs a tool, edits a file, dispatches a subagent).\n3. Observe: the agent observes the action's output.\n4. Repeat until the goal is met or a stopping condition triggers.\n\nUnlike ralph (which loops a verify-execute cycle), ReAct explicitly separates the reasoning step — the thought is a first-class artifact, not just internal. This makes the agent's decision process visible and debuggable.\n\nUse for exploratory tasks where the next action depends on observing the result of the previous one: debugging, investigation, incremental refactoring where you don't know the full path upfront. The reasoning trace is saved to state for post-hoc analysis."
    },
    {
      "id": "self-assess",
      "label": "Self-assess",
      "description": "Iterate: execute, critique against thresholds, refine, repeat",
      "detail": "Self-referential improvement loop: the agent executes a task, then critically evaluates its own output against explicit quality thresholds, reflects on what fell short, and refines. The loop repeats until all thresholds are met or a max-iterations cap is hit.\n\nQuality thresholds are configurable: test coverage %, lint error count, complexity score, security scan result, etc. The agent scores itself against each, identifies the weakest dimension, and targets it in the next iteration.\n\nUnlike ralph (which loops until a verifier says \"done\"), self-assess makes the agent itself the verifier — it evaluates its own work critically. This builds self-correction into the execution loop rather than relying on an external verifier.\n\nUse for tasks where quality criteria are measurable and the first attempt is unlikely to be optimal: \"write a comprehensive test suite for this module\", \"refactor this function for readability\".\n\n## Gatekeeping Question\n\nBefore iterating, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — quality thresholds?**\n> 1. Default set — coverage>=90%, lint=0, complexity<10\n> 2. Coverage only — coverage>=90%\n> 3. Type your own — comma-separated (e.g. coverage>=80%,lint=0)\n\nResolved answer maps to `--thresholds=\"...\"`.",
      "skill": "self-improve"
    },
    {
      "id": "evolutionary",
      "label": "Evolutionary",
      "description": "Ship incrementally, validating fitness each generation",
      "detail": "Evolutionary delivery: build the system in generations, each generation adding capability and validated against a fitness function before the next generation proceeds.\n\nGeneration 0: minimal viable skeleton (passes build, no features).\nGeneration 1: first feature slice (passes build + that feature's tests).\nGeneration 2: second feature slice (passes build + all accumulated tests).\n...continue until all features delivered.\n\nThe fitness function is configurable: \"all tests pass\", \"lint clean + tests pass\", \"tests pass + security scan clean\", etc. If a generation fails its fitness check, the orchestrator fixes it before advancing — no generation is built on a broken predecessor.\n\nUse when a feature set is large enough that building it all at once risks compounding errors, and each increment is independently valuable. The fitness gate ensures you always have a working system.\n\n## Gatekeeping Question\n\nBefore the first generation, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — fitness command?**\n> 1. \"npm test\" — tests pass\n> 2. \"npm test && npm run lint\" — tests + lint clean\n> 3. \"npm test && npm run build\" — tests + build\n> (or type your own command; derived from this repo's package.json scripts)\n\nResolved answer maps to `--fitness=\"...\"`."
    },
    {
      "id": "autopilot",
      "label": "Autopilot",
      "description": "Full autonomous execution from idea to working code",
      "detail": "Full autonomous execution pipeline: takes a natural-language idea/task description and drives it through ideation → planning → implementation → verification → delivery, all without user intervention between stages.\n\nUnlike ralph (which loops a single verify-execute cycle), autopilot runs distinct phases with different agent roles per phase. The planner phase produces a structured plan; the executor phase implements it; the verifier phase confirms it works. Each phase's output feeds the next.\n\nUse when you have a well-scoped feature or task and want end-to-end autonomous delivery. The task must be concrete enough that a plan can be derived without follow-up questions. For vague tasks, use /think-hub interview or /think-hub plan first to crystallize requirements.\n\nState: .opencode/state/orchestration/autopilot-{session}/ holds the plan, implementation log, and verification report.",
      "skill": "autopilot"
    },
    {
      "id": "devin",
      "label": "Devin",
      "description": "Autonomous plan → code → debug → deploy with root-cause loops",
      "detail": "Four-phase autonomous pipeline inspired by Devin-style agentic coding:\n\n1. Plan: produce a complete implementation plan from the task description. The plan is explicit and saved.\n2. Code: implement the plan step by step. Each step produces concrete code.\n3. Debug: if any step's output fails verification, enter a debugging sub-loop. The debugger investigates root cause (using systematic debugging), fixes it, and re-verifies. The sub-loop is bounded — if root cause can't be found in N attempts, escalate.\n4. Deploy: once all steps pass verification, deploy (if a deploy target is configured).\n\nThe distinguishing feature is the Debug sub-loop: rather than just \"try again\", it does root-cause analysis first. This prevents fix-attempt cycles that treat symptoms rather than causes.\n\nUse for end-to-end feature delivery where you expect bugs during implementation and want autonomous root-cause debugging rather than blind retries.\n\n## Gatekeeping Question\n\nBefore starting, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — deploy command?**\n> 1. Skip deploy — stop after verification\n> 2. Pick a package.json script (e.g. \"npm run deploy\")\n> (or type your own command)\n\nResolved answer maps to `--deploy=\"...\"`."
    }
  ],
  "tools": [
    "loadSkill",
    "modeState",
    "taskTodos",
    "bash",
    "listAgents"
  ],
  "rules": [
    "karpathy-guidelines"
  ],
  "relatedSkills": [
    "verify",
    "plan-execute",
    "systematic-debugging"
  ],
  "warnings": [
    "Each iteration is an API request — long tasks can consume many requests. Set a max-iterations flag if cost-sensitive.",
    "Consumes many API requests across phases. Best for tasks where the cost of autonomy is less than the cost of manual hand-holding."
  ],
  "modifiers": [
    {
      "id": "harden",
      "label": "Harden",
      "description": "Composable robustness — safe task, circuit breaker, verification gate",
      "detail": "Composable robustness wrappers that can be applied to any other orchestration pattern:\n\n- safeTask: wraps a task with error tracking and deviation detection. If the task's output deviates from expectations (e.g. produced no changes, changed unrelated files), it's flagged.\n- circuitBreaker: monitors a workflow's failure rate. If failures exceed a threshold (e.g. 3 failures in 5 attempts), the circuit \"trips\" and halts the workflow to prevent cascading failures.\n- verificationGate: blocks downstream tasks from running until the upstream task is verified. Unlike a simple \"run tests after\", the gate holds the pipeline — nothing proceeds until verification passes.\n\nThese are composable — you can wrap any pattern with any combination. E.g. \"ralph with a circuitBreaker and verificationGate\" gives you a persistent loop that halts if it's failing too often and won't proceed past unverified work.\n\nUse when you need to harden an existing orchestration pattern against failures, flakiness, or runaway loops.\n\n## Gatekeeping Question\n\nBefore wrapping, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — wrap which orchestration pattern?**\n> 1. ralph — persistent loop\n> 2. autopilot — full autonomous run\n> 3. team — coordinated agents\n> 4. ultrawork — parallel batch\n> (or type your own)\n>\n> **Question 2 — circuit-breaker threshold?** (default 3/5 = trip after 3 failures in 5 attempts)\n> 1. 3/5\n> 2. 5/10\n> (or type your own `failures/attempts`)\n>\n> **Question 3 — verification-gate command?** — pick a package.json script (or type your own, e.g. \"npm test\")\n\nResolved answers map to `--wrap=...`, `--circuit-breaker=...`, `--gate=\"...\"`."
    },
    {
      "id": "journal",
      "label": "Journal",
      "description": "Event-sourced orchestration log — replay and time-travel debug",
      "detail": "Sets up an event-sourced journal for orchestration runs. Every event (task dispatch, completion, failure, checkpoint) is appended as an immutable event with a SHA-256 checksum.\n\nFeatures:\n- Deterministic replay: re-run an orchestration from the journal to see exactly what happened.\n- Time-travel debugging: jump to any point in the execution and inspect state.\n- Integrity: checksums detect tampering or corruption.\n- Audit trail: full history of what the agent did and why.\n\nThe journal lives in .opencode/state/orchestration/journal/. Use when you need observability into orchestration runs — especially for debugging \"why did the agent do X?\" or auditing agent behavior."
    }
  ]
}

export default spec
