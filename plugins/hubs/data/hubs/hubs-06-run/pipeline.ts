import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "pipeline",
  "description": "Run staged work: stages, maestro, gsd, spec-driven, and more",
  "reminder": "Pick a pipeline pattern.",
  "inline": true,
  "detailedDescription": "Run staged work: stages, maestro roles, gsd, spec-driven, state machine, gastown, or plan-execute\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- stages: Declarative stages: lint → test → build → deploy, each gating the next\n- maestro: Strict roles — PMs gather, architects design, coders implement\n- gsd: Discuss → plan → execute → verify → ship, one fresh context per task\n- spec-driven: Spec-first development — formalize spec, validate it, then implement against it\n- state-machine: Agents as states, with explicit transitions and guards\n- gastown: If the work is on your hook, you run it — git-backed work units\n- plan-execute: Architect plans the whole thing, executor builds it stepwise",
  "modes": [
    {
      "id": "stages",
      "label": "Lint, test, build, deploy stages",
      "description": "Declarative stages: lint → test → build → deploy, each gating the next",
      "detail": "Declarative multi-stage pipeline with hard gates between stages. Each stage runs to completion; if it fails, downstream stages do NOT run. The pipeline halts on first failure.\n\nDefault stages (configurable):\n1. Lint — static analysis, style checks. Gate: zero errors.\n2. Test — unit + integration tests. Gate: all pass.\n3. Build — compile/bundle for production. Gate: succeeds without errors.\n4. Deploy — ship the artifact. Gate: deployment confirms success.\n\nDefine custom stages via a pipeline spec file or flags. Each stage can be an agent invocation, a shell command, or a skill. The orchestrator runs stages sequentially and reports the gate result for each.\n\nUse for CI/CD-like workflows where you want the agent to drive the release process end-to-end with quality gates. NOT for development tasks — this is a delivery pipeline, not a coding pattern.\n\n## Gatekeeping Question\n\nBefore running, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — which stages?** (multi-select; default: lint, test, build, deploy)\n> 1. lint\n> 2. test\n> 3. build\n> 4. deploy\n> (select any combination, or type your own comma-separated list)\n>\n> **Question 2 — deploy command?** (only when \"deploy\" is selected)\n> 1. Pick a package.json script (e.g. \"npm run deploy:prod\")\n> 2. Type your own\n\nResolved answers map to `--stages='...'` and `--deploy-cmd=\"...\"`."
    },
    {
      "id": "maestro",
      "label": "Maestro roles",
      "description": "Strict roles — PMs gather, architects design, coders implement",
      "detail": "Pipeline with strict role separation to prevent self-review bias:\n\n- PM role (@analyst or @requirements-analyzer): gathers and crystallizes requirements. Does NOT design or code.\n- Architect role (@architect): designs the system, reviews implementations. Does NOT write implementation code — reviews only. This prevents the \"I wrote it so I'll approve it\" bias.\n- Coder role (@executor): implements the design and writes tests. Does NOT self-review — the architect reviews.\n\nThe flow: PM → requirements doc → Architect → design doc → Coder → implementation → Architect → review → (fixes if needed) → Coder → tests → Architect → final approval.\n\nThe strict separation means no agent approves its own work. This catches more defects than self-review but costs more API requests due to the review round-trips.\n\nUse for quality-critical features where self-review bias is a real risk. Overkill for routine work."
    },
    {
      "id": "gsd",
      "label": "GSD",
      "description": "Discuss → plan → execute → verify → ship, one fresh context per task",
      "detail": "\"Get Shit Done\" pipeline with five phases and wave-based parallel execution:\n\n1. Discuss: clarify the task with the user (if ambiguous). Produce a shared understanding of the goal.\n2. Plan: decompose the goal into a task tree. Tasks are grouped into waves — tasks in the same wave are independent and can run in parallel.\n3. Execute: dispatch waves sequentially. Within a wave, tasks run in parallel as subagents. Each subagent gets fresh context (no cross-contamination) and makes an atomic git commit when its task completes.\n4. Verify: after all waves complete, run the full verification suite (tests, lint, build). If anything fails, the responsible task's commit is identified and the fix loops.\n5. Ship: tag, changelog, and release if all verification passes.\n\nThe wave-based design means parallelism is maximized (tasks in a wave run concurrently) but dependencies are respected (a wave only starts after its predecessor completes and verifies).\n\nUse for medium-to-large features that benefit from parallel execution with a clear ship-ready end state. Each task's atomic commit makes rollback granular."
    },
    {
      "id": "spec-driven",
      "label": "Spec-driven",
      "description": "Spec-first development — formalize spec, validate it, then implement against it",
      "detail": "Spec-first development with three explicit phases:\n\nPhase 1 — Formalize: take the user's natural-language request and produce a formal specification document. The spec includes acceptance criteria, edge cases, error modes, and interface contracts. Saved to .opencode/state/orchestration/spec-{session}/spec.md.\n\nPhase 2 — Validate: review the spec against the codebase and constraints. Check for ambiguity, missing edge cases, contradictions with existing code, and feasibility. The spec is revised until it passes validation. No implementation begins until the spec is solid.\n\nPhase 3 — Implement: build against the spec. Each implementation decision is traced back to a spec requirement. The verifier checks the implementation against the spec's acceptance criteria, not just \"does it run\".\n\nUse when requirements are complex enough that building without a spec risks rework. For simple tasks, this is overhead — use plan-execute or ralph instead. The spec document becomes a durable artifact that survives the session."
    },
    {
      "id": "state-machine",
      "label": "State machine",
      "description": "Agents as states, with explicit transitions and guards",
      "detail": "Models the workflow as an explicit state machine where each state is an agent invocation and transitions are guarded by output conditions. The orchestrator maintains current state, dispatches the state's agent, evaluates the agent's output against transition guards, and moves to the next state.\n\nUnlike ralph's simple loop, this pattern handles workflows with branching logic: different outputs route to different states. Each transition can have a guard (e.g. \"only proceed to 'deploy' if 'tests pass' AND 'review approved'\").\n\nState machine definition format (provided inline in the prompt or via a JSON file):\n{\n  \"initial\": \"analyze\",\n  \"states\": {\n    \"analyze\": { \"agent\": \"@analyst\", \"transitions\": { \"ready\": \"plan\", \"blocked\": \"interview\" } },\n    \"plan\": { \"agent\": \"@planner\", \"transitions\": { \"approved\": \"implement\", \"rejected\": \"analyze\" } },\n    \"implement\": { \"agent\": \"@executor\", \"transitions\": { \"done\": \"verify\" } },\n    \"verify\": { \"agent\": \"@verifier\", \"transitions\": { \"pass\": \"deploy\", \"fail\": \"implement\" } },\n    \"deploy\": { \"agent\": \"@executor\", \"transitions\": { \"done\": \"complete\" } }\n  }\n}\n\nUse when the workflow has clear states with conditional transitions — NOT for linear \"do A then B then C\" flows (use plan-execute for those).\n\n## Gatekeeping Question\n\nBefore dispatching, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — workflow definition?**\n> 1. Select an existing *.json workflow from the repo (list `.opencode/state/` + project config dirs)\n> 2. Define one inline in the prompt\n> (or type a file path)\n\nResolved answer maps to `--definition=<file>`."
    },
    {
      "id": "gastown",
      "label": "Gastown",
      "description": "If the work is on your hook, you run it — git-backed work units",
      "detail": "Implements the GUPP (Git Unit Pull Principle): \"If work is on your hook, YOU MUST RUN IT.\" Work units are git-backed — each unit is a branch/commit that represents a discrete piece of work. An agent that picks up a unit owns it until it's done.\n\nKey mechanisms:\n- Git-backed work units: each task is a git branch. Picking up a task = checking out the branch. Completing = merging.\n- NDI (Non-Deterministic Invocation): accepts that LLM calls are non-deterministic, so each work unit is designed to be re-runnable safely. If an agent's attempt fails, another can pick up the branch and continue.\n- \"On your hook\" accountability: once an agent claims a unit, it must run it to completion. No dropping work silently.\n\nUse when you want strong accountability for work units and the ability to recover from agent failures by re-assigning the git-backed unit to a new agent.\n\n## Gatekeeping Question\n\nBefore starting, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — backlog source?**\n> 1. issues/*.md\n> 2. docs/*.md\n> (or type a glob/path)\n\nResolved answer maps to `--backlog=\"<glob>\"`."
    },
    {
      "id": "plan-execute",
      "label": "Plan then execute",
      "description": "Architect plans the whole thing, executor builds it stepwise",
      "detail": "Two-phase orchestration:\n\nPhase 1 — Plan: an architect agent (or the orchestrator itself for simple tasks) produces a complete, ordered implementation plan. The plan lists every step with its expected outcome and verification method. Saved to .opencode/state/orchestration/plan-{session}/plan.md.\n\nPhase 2 — Execute: an executor agent (or the orchestrator) implements the plan step by step. Each step is verified against its expected outcome before proceeding to the next. If a step fails, the executor either fixes it or escalates.\n\nUnlike autopilot (which runs distinct phases with different roles), plan-execute is simpler: one plan, one executor, sequential steps. Use for tasks where the full plan can be known upfront and execution is mostly linear.\n\nThe plan document is the contract — the executor shouldn't deviate without reason. If reality diverges from the plan, the executor stops and replans.",
      "skill": "plan-execute"
    }
  ],
  "tools": [
    "bash",
    "modeState",
    "loadSkill",
    "listAgents",
    "taskTodos"
  ],
  "rules": [
    "karpathy-guidelines"
  ],
  "relatedSkills": [
    "verify"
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
