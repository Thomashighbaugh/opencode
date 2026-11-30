import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "delegate",
  "description": "Hand work to another agent or CLI: delegate, cc10x, or show run status",
  "reminder": "Pick a delegation mode.",
  "inline": true,
  "detailedDescription": "Hand work to another agent or CLI: delegate, cc10x, or show run status\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- delegate: Hand a bounded task to a separate CLI session, then review its diff\n- cc10x: Route intent to build, debug, review, or plan with confidence gating\n- status: Show current orchestration state",
  "modes": [
    {
      "id": "delegate",
      "label": "Delegate",
      "description": "Hand a bounded task to a separate CLI session, then review its diff",
      "detail": "Delegates a bounded coding task to the OpenCode CLI as a background implementer, then reviews its diff and lands it.\n\nThe five-step loop (orchestrator owns judgment, OpenCode does the typing):\n1. **Write the brief** — self-contained: goal, current state, what to change/leave, the repo's REAL gate commands, report contract. OpenCode sees only the brief + working tree.\n2. **Dispatch** — node <skill-dir>/scripts/relay.ts --brief brief.txt --model <provider/model> --cd <repo>. Requires an explicit --model (or --lane) on fresh runs; --read-only for review-only (plan agent); --resume-last for delta briefs; --timeout as watchdog.\n3. **Wait** — blocks until result.json is written and process exits; read the tree, not status lines.\n4. **Review** — re-run gates yourself, read the diff against the brief, watch for scope creep; never trust the self-report.\n5. **Land** — the orchestrator commits (relay never does); delta brief via --resume-last for rework.\n\nKey mechanics: relay defaults to the write-capable build agent with --auto (no permission prompts in headless runs); plan runs never get --auto. Workspace stays clean — artifacts go to a temp dir. Model choice is the human's (flat-rate subscriptions) — if no usable set is stated in AGENTS.md, ask the user rather than guessing from the metered catalog.\n\nUse when the user wants implementation work handed to OpenCode (or a queue of tasks) while they stay the reviewer. NOT for inline-size tasks or when the user wants direct implementation.\n\n## Gatekeeping Question\n\nBefore dispatching, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — implement or review-only?**\n> 1. Implement — write-capable build agent, with --auto\n> 2. Review-only — plan agent, no --auto\n>\n> **Question 2 — model/lane?** — pick a configured lane, or type provider/model\n>\n> **Question 3 — repo?** — pick a known repo, or type a path\n>\n> **Question 4 — brief source?**\n> 1. Inline — describe the task here\n> 2. Existing brief file — type a path\n>\n> **Question 5 — fresh or continue last?**\n> 1. Fresh run\n> 2. Continue last (--resume-last, delta brief for rework)\n>\n> **Question 6 — timeout?** (default: none)\n> 1. 5m\n> 2. 10m\n> 3. 30m\n> (or type your own)\n\nResolved answers map to `--read-only`, `--model`/`--lane`, `--cd`, `--brief`, `--resume-last`, `--timeout`. `--auto` is derived from Question 1 (implement → --auto, review-only → no --auto).",
      "skill": "opencode-delegate"
    },
    {
      "id": "cc10x",
      "label": "CC10x",
      "description": "Route intent to build, debug, review, or plan with confidence gating",
      "detail": "Intent-detecting router that classifies the user's request into one of four workflow modes, then dispatches to the appropriate sub-workflow:\n\n- BUILD: implementation tasks → dispatches to a plan-execute style workflow.\n- DEBUG: failure investigation → dispatches to a systematic debugging workflow with root-cause analysis.\n- REVIEW: code quality → dispatches to a review workflow with security/complexity/coverage checks.\n- PLAN: design/architecture → dispatches to a planning workflow producing a design document.\n\nThe router uses evidence-first validation: it doesn't just guess the intent — it gathers evidence (reads the task, scans the codebase if needed) and gates on a confidence threshold. If confidence is low, it asks the user to clarify rather than guessing wrong and running the wrong workflow.\n\nUse when the user's request type is ambiguous and you want automatic routing to the right workflow pattern rather than requiring the user to pick.\n\n**Note on local classification.** A zero-shot classifier for the four-way routing was built and measured, and rejected. With the harness's small NLI head the classes do not separate: margins were ≈0.05, \"the login page crashes\" routed to REVIEW, and \"review this PR for security issues\" routed to DEBUG. A sharper hypothesis set did not fix it. Keep classifying with evidence — read the request, and scan the code when it is ambiguous — until a stronger NLI head is prefetched and re-calibrated. Do not wire the small model here."
    },
    {
      "id": "status",
      "label": "Run status",
      "description": "Show current orchestration state",
      "detail": "Shows the current state of the orchestration hub: active sessions, checkpoints, state files, and their modification times. Read-only — does not modify any state.\n\nUse to check what orchestration sessions exist, whether any are resumable, and what state files are present before starting a new session or resuming an existing one."
    }
  ],
  "tools": [
    "loadSkill",
    "bash",
    "listAgents",
    "modeState"
  ],
  "relatedSkills": [
    "verify"
  ],
  "warnings": [
    "relay.ts requires an explicit --model on fresh runs — a bare `opencode run` errors",
    "Never trust the implementer's gate claims — re-run tests/lint/build yourself",
    "The orchestrator commits; the relay never does"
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
