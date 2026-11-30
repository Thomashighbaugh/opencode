import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "panel",
  "description": "Get several opinions: consensus, multi-model ccg, or pair programming",
  "reminder": "Pick a panel pattern.",
  "inline": true,
  "detailedDescription": "Get several opinions: consensus, multi-model ccg, or pair programming\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- consensus: Run agents independently, then resolve by vote or synthesis\n- ccg: Multi-model synthesis — query diverse models, merge perspectives\n- pair: Two agents on one task — a driver writes, a navigator reviews live",
  "modes": [
    {
      "id": "consensus",
      "label": "Consensus",
      "description": "Run agents independently, then resolve by vote or synthesis",
      "detail": "Runs N agents independently on the same task, then resolves their outputs into a single answer via one of three protocols:\n\n1. Majority vote — the answer most agents agree on wins. Best for factual/verifiable questions.\n2. Weighted vote — agents are weighted by expertise (e.g. @security-reviewer gets 2× weight on security questions). Best when agents have unequal domain expertise.\n3. Synthesis — a synthesizer agent reads all responses and produces a merged answer that incorporates the best elements. Best for design/creative tasks where there's no single \"correct\" answer.\n\nUse when a single agent's answer is risky (high-stakes decision, security-sensitive code, ambiguous requirements) and multiple perspectives reduce risk. The cost is N× the single-agent cost.\n\n## Gatekeeping Question\n\nBefore dispatching, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — number of agents?**\n> 1. 3\n> 2. 4\n> 3. 5\n> (or type your own number)\n>\n> **Question 2 — consensus protocol?**\n> 1. Majority vote — factual/verifiable questions\n> 2. Weighted vote — agents have unequal expertise\n> 3. Synthesis — design/creative, no single correct answer\n\nResolved answers map to `--agents=N` and `--protocol=...`."
    },
    {
      "id": "ccg",
      "label": "Multi-model CCG",
      "description": "Multi-model synthesis — query diverse models, merge perspectives",
      "detail": "Multi-model orchestration via the 'ask' command pattern. Queries several diverse models (different providers/architectures) on the same question, then synthesizes their responses into a single converged answer.\n\nThe value is diversity: different models catch different errors, surface different considerations, and propose different approaches. The synthesis step reconciles disagreements and produces a single answer that's stronger than any individual model's output.\n\nUse when a design decision, architecture choice, or complex analysis would benefit from multiple expert perspectives — especially when the cost of a wrong decision is high. NOT for routine implementation tasks where one model's answer is sufficient.\n\n## Gatekeeping Question\n\nBefore querying, ask (passing the flag skips the question — non-interactive path):\n\n> **Question — which models?** (multi-select; default: a diverse set)\n> 1. Diverse default set — one strong model per provider\n> 2. Fast set — cheap/fast models, more of them\n> 3. Reasoning set — reasoning-tuned models only\n> (select any combination, or type your own comma-separated list)\n\nResolved answer maps to `--models=<comma-separated>`. The synthesizer agent reads all responses and produces the final answer.",
      "skill": "ccg"
    },
    {
      "id": "pair",
      "label": "Pair programming",
      "description": "Two agents on one task — a driver writes, a navigator reviews live",
      "detail": "Two-agent pair programming on a single task:\n\n- Driver: writes the implementation code. Has edit access. Focused on getting it working.\n- Navigator: reviews the Driver's output in real-time. Does NOT write code. Catches bugs, suggests alternatives, flags edge cases, enforces conventions. Has read-only access + a message channel to the Driver.\n\nThe Navigator reviews after each meaningful chunk (function, file section) — not at the end. This catches mistakes early when they're cheap to fix, rather than at a final review where rework is expensive.\n\nUse for complex or error-prone code where a second perspective during writing (not after) prevents defects: security-sensitive code, algorithm implementation, concurrent code, tricky refactors. NOT for boilerplate or trivial changes — that's a waste of the Navigator.\n\n## Gatekeeping Question\n\nBefore pairing, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — driver agent?** (default @executor)\n>\n> **Question 2 — navigator agent?** (default @code-reviewer)\n> 1. @code-reviewer — code quality\n> 2. @security-reviewer — security-sensitive code\n> 3. @qa-tester — functional verification\n> (or type your own @agent)\n\nResolved answers map to `--driver=@x` and `--navigator=@y`."
    }
  ],
  "tools": [
    "listAgents",
    "modeState",
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "self-consistency",
    "ask"
  ],
  "warnings": [
    "N× API cost. Justified only for high-stakes decisions where a wrong answer is expensive."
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
