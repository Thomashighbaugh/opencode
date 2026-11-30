import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "debug",
  "description": "Find causes: root-cause debugging, causal trace, or trace then requirements",
  "reminder": "Pick a debugging mode.",
  "inline": true,
  "detailedDescription": "Find causes: root-cause debugging, causal trace, or trace then requirements\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- root-cause: Root-cause analysis — pass instructions directly to @debugger\n- trace: Evidence-driven causal tracing — pass instructions directly to @tracer\n- trace-then-spec: Trace the root cause, then crystallize the requirements",
  "modes": [
    {
      "id": "root-cause",
      "label": "Root cause",
      "description": "Root-cause analysis — pass instructions directly to @debugger",
      "detail": "Delegates directly to the @debugger agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@debugger"
    },
    {
      "id": "trace",
      "label": "Causal trace",
      "description": "Evidence-driven causal tracing — pass instructions directly to @tracer",
      "detail": "Delegates directly to the @tracer agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@tracer"
    },
    {
      "id": "trace-then-spec",
      "label": "Trace then requirements",
      "description": "Trace the root cause, then crystallize the requirements",
      "detail": "2-stage pipeline combining trace (causal investigation) with deep-interview (requirements crystallization) connected by a 3-point injection mechanism.\n\nStage 1 — Trace: Runs 3 parallel causal investigation lanes examining the problem from different angles. Each lane produces evidence, hypotheses, and confidence scores. Code-path, config/environment, and measurement lanes run concurrently.\n\nStage 2 — Deep-Interview: Takes the trace findings and runs a Socratic interview to crystallize concrete, implementable requirements. The interview starts enriched with trace context — no redundant exploration.\n\n3-point injection: (1) enriched starting point, (2) system context from trace, (3) seeded initial questions based on trace uncertainties.\n\nOutput: a spec at .opencode/state/specs/deep-dive-{slug}.md ready for handoff to /orchestrate-hub patterns.\n\nUse when investigating a problem where both root cause AND requirements are unclear. Do NOT use when root cause is already known — use /think-hub interview (deep-interview) directly instead.",
      "skill": "deep-dive"
    }
  ],
  "tools": [
    "loadSkill",
    "bash"
  ]
}

export default spec
