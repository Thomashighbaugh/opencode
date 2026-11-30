import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "swarm",
  "description": "Run many agents in parallel: team, swarm, hive, ultrawork, and more",
  "reminder": "Pick a swarm pattern.",
  "inline": true,
  "detailedDescription": "Run many agents in parallel: team, swarm, hive, hive-plan, ruflo, metaswarm, ultrawork, or subagent-driven\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- team: N coordinated agents with shared task list and real-time messaging\n- swarm: Architect-led team of 11 specialized agents with gated QA pipeline\n- hive: Batched parallel workers with worktree isolation and blocked-worker protocol\n- hive-plan: Agent swarm planning — interview, discover, produce plan.md with approval gate\n- ruflo: 60+ agent swarm with Q-learning routing and 4 consensus protocols\n- metaswarm: Autonomous issue-to-PR, 7 phases, adversarial fresh reviews\n- ultrawork: Maximum parallel execution for high-throughput tasks\n- subagent-driven: One fresh subagent per task, with review gates after each",
  "modes": [
    {
      "id": "team",
      "label": "Team",
      "description": "N coordinated agents with shared task list and real-time messaging",
      "detail": "Spawns N agents that share a single task list (via taskTodos) and exchange messages in real-time. Each agent picks the next available task, works on it, and posts updates that other agents can see. This is OpenCode's native team mode — not external processes.\n\nUse when a task decomposes into mostly-independent subtasks that benefit from parallel execution but need coordination (shared state, dependency ordering, or cross-agent review). The shared task list prevents duplicate work; the messaging channel enables handoffs.\n\nAgents run within the same OpenCode session context. Each has its own context window but shares the task list. The orchestrator (you) creates the task list, dispatches the team, monitors progress, and integrates results.\n\nState: .opencode/state/orchestration/team-{session}/ holds the shared task list and message log.\n\n## Gatekeeping Question\n\nBefore dispatching, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — team size?**\n> 1. 2 agents\n> 2. 3 agents (common default)\n> 3. 4 agents\n> 4. 5 agents\n> (or type your own number)\n\nResolved answer maps to `--agents=N`.",
      "skill": "team"
    },
    {
      "id": "swarm",
      "label": "Swarm",
      "description": "Architect-led team of 11 specialized agents with gated QA pipeline",
      "detail": "Architect-led swarm of 11 specialized agents executing through a gated QA pipeline. The architect designs the work breakdown, dispatches batches of specialized agents in parallel, and a QA gate between batches verifies quality before the next batch proceeds.\n\nThe 11-agent roster covers planning, implementation, testing, security, review, and documentation. The gated pipeline prevents downstream batches from building on unverified upstream work — a batch must pass its QA gate before the next one starts.\n\nUse for large features that benefit from specialized parallel execution with quality gates: \"implement the full authentication system with OAuth, 2FA, rate limiting, and audit logging\". The architect ensures coherence; the QA gates prevent cascading errors.\n\nState: .opencode/state/orchestration/swarm-{session}/ holds the architect's plan, batch logs, and gate results.",
      "skill": "swarm"
    },
    {
      "id": "hive",
      "label": "Hive",
      "description": "Batched parallel workers with worktree isolation and blocked-worker protocol",
      "detail": "Agent Hive \"Swarm Bee\" execution phase. Features:\n\n- Worktree isolation: each worker gets its own git worktree so parallel work doesn't conflict on the same files. Workers commit to their own branch.\n- Batched parallelism: workers are dispatched in batches; the orchestrator tests the integrated result after each batch (not per-worker).\n- Best-effort worker verification: each worker self-verifies, but the orchestrator runs the authoritative integration test after merging a batch.\n- Blocked worker protocol: if a worker hits a blocker, it marks itself blocked rather than spinning. The orchestrator can unblock or reassign.\n\nThis is the execution half of the Hive methodology (the planning half is /orchestrate-hub hive-plan, the \"Architect Bee\" phase). After /orchestrate-hub hive-plan produces plan.md and the user approves, /orchestrate-hub hive executes it.\n\nUse for large parallelizable features where file conflicts are a real risk. Worktree isolation makes parallel work safe.\n\n## Gatekeeping Question\n\nBefore executing, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — which plan to execute?**\n> 1. Select an approved plan — list .opencode/state/ideation/*.md\n> 2. Type a topic — run /orchestrate-hub hive-plan first to produce the plan\n> (or type a path)\n\nResolved answer maps to `--plan=<file>`.",
      "skill": "hive-methodology"
    },
    {
      "id": "hive-plan",
      "label": "Hive plan",
      "description": "Agent swarm planning — interview, discover, produce plan.md with approval gate",
      "detail": "Agent Hive \"Architect Bee\" planning phase. The architect:\n\n1. Interviews the user to understand the goal.\n2. Discovers the codebase structure and constraints.\n3. Gathers context (relevant files, patterns, conventions).\n4. Produces plan.md — a complete execution plan with task breakdown for the Swarm Bee phase (/orchestrate-hub hive).\n5. Approval gate: the user must approve plan.md before execution begins. The architect does NOT auto-proceed.\n\nThe approved plan.md becomes the input for /orchestrate-hub hive (Swarm Bee phase). This is the planning half of the Hive methodology.\n\nUse for large features where you want a structured plan with an explicit approval gate before parallel execution. The gate ensures the user signs off on the plan before agents start building."
    },
    {
      "id": "ruflo",
      "label": "Ruflo",
      "description": "60+ agent swarm with Q-learning routing and 4 consensus protocols",
      "detail": "Large-scale swarm with 60+ agents, Q-Learning-based smart routing, four consensus protocols, and Queen/Worker hierarchical topologies:\n\n- Q-Learning routing: a reinforcement learning layer routes tasks to the agent that has historically performed best on similar tasks. The Q-table is updated based on outcomes, so routing improves over time.\n- 4 consensus protocols: majority, weighted, Byzantine (tolerates faulty agents), and synthesis. Chosen per task based on task characteristics.\n- Queen/Worker topology: a Queen agent coordinates Worker agents. The Queen assigns tasks, monitors progress, and resolves conflicts. Workers execute. Alternative topologies (flat, hierarchical) are configurable.\n\nThis is the heaviest orchestration pattern. Use ONLY for very large tasks that genuinely need 60+ agents — most tasks don't. The Q-Learning overhead only pays off if the swarm runs enough tasks for learning to improve routing."
    },
    {
      "id": "metaswarm",
      "label": "Metaswarm",
      "description": "Autonomous issue-to-PR, 7 phases, adversarial fresh reviews",
      "detail": "Large-scale autonomous issue-to-PR pipeline with 12 specialized agents across 7 phases:\n\n1. Issue analysis: parse the GitHub issue, extract requirements, constraints, and acceptance criteria.\n2. Architecture: design the solution approach.\n3. Planning: decompose into implementation tasks.\n4. Implementation: parallel agents implement the tasks.\n5. Adversarial review: fresh reviewers (who haven't seen the implementation) review the PR. Using fresh reviewers prevents anchoring bias — they don't know what the implementer intended, only what the code does.\n6. Fix loop: address review findings.\n7. Final: merge-ready PR.\n\nThe adversarial review with fresh reviewers is the key innovation — reviewers who didn't watch the implementation catch issues that implementer-aware reviewers miss (they don't have the context that would let them rationalize the code).\n\nUse for significant features tracked as GitHub issues where you want a production-quality PR as output. Very high API cost — 12 agents × 7 phases. Reserve for high-value work."
    },
    {
      "id": "ultrawork",
      "label": "Ultrawork",
      "description": "Maximum parallel execution for high-throughput tasks",
      "detail": "Parallel execution engine for high-throughput task completion. Decomposes work into independent units and dispatches them concurrently as subagents, then aggregates results.\n\nDesigned for tasks where the units of work are genuinely independent (no data dependencies between them) and throughput matters more than coordination. Each subagent gets fresh context (no cross-contamination) and a single focused objective.\n\nUse when you have a batch of similar, independent tasks: \"write tests for these 12 modules\", \"fix lint errors across these 30 files\", \"document these 8 endpoints\". NOT for tasks with sequential dependencies — use /think-hub plan-execute or /orchestrate-hub ralph for those.\n\nEach subagent's output is captured to .opencode/state/orchestration/ultrawork-{session}/.\n\n## Gatekeeping Question\n\nBefore dispatching, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — concurrency?**\n> 1. Default — as many as practical given the agent budget\n> 2. 3\n> 3. 5\n> 4. 10\n> (or type your own number)\n\nResolved answer maps to `--concurrency=N`.",
      "skill": "ultrawork"
    },
    {
      "id": "subagent-driven",
      "label": "Subagent-driven",
      "description": "One fresh subagent per task, with review gates after each",
      "detail": "Subagent-driven development pattern: each task in an implementation plan is executed by a FRESH subagent (no context carry-over between tasks), with automated review gates after each task.\n\nPer-task flow:\n1. Dispatch a fresh @executor subagent with the task spec + relevant context (files, rules).\n2. Subagent implements the task and self-verifies.\n3. Automated review gate: @code-reviewer reviews the subagent's output for spec compliance and code quality.\n4. If review passes, proceed to next task. If review fails, the same task is re-dispatched with the review feedback.\n\nAfter all tasks: a broad final review covers cross-task integration, not just per-task correctness.\n\nHub-to-hub handoff protocol: this pattern includes a bridge protocol for passing plans from /think-hub → /orchestrate-hub → /knowledge-hub. The plan document is the handoff artifact — it survives context switches because it's on disk, not in a context window.\n\nUse for executing plans produced by /think-hub (plan, ralplan, decomposition, etc.) where you want per-task isolation + automated review. The fresh-context-per-task design prevents earlier tasks' mistakes from contaminating later tasks' context.\n\n## Gatekeeping Question\n\nBefore dispatching, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — which plan to execute?**\n> 1. Select an approved plan — list .opencode/state/ideation/*.md\n> 2. Type a topic — describe the work and generate the plan first\n> (or type a path)\n\nResolved answer maps to `--plan=<file>`.",
      "skill": "subagent-driven-development"
    }
  ],
  "tools": [
    "taskTodos",
    "listAgents",
    "modeState",
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "verify"
  ],
  "warnings": [
    "11 agents × multiple batches = very high API request consumption. Reserve for large, well-scoped features.",
    "Worktree creation requires git and disk space. Each worker branch consumes disk until merged and cleaned up.",
    "60+ agents = extreme API request consumption. The Q-Learning routing only pays off after many invocations. Most tasks should use lighter patterns (team, swarm, ultrawork).",
    "12 agents × 7 phases = very high API request consumption. Reserve for high-value issues where the PR quality justifies the cost.",
    "High API request consumption — each parallel task is a subagent invocation. Cost scales with task count × concurrency."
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
