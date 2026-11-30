import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "prompt",
  "description": "Improve a prompt: simplify it, or benchmark candidates (expensive)",
  "reminder": "Pick a prompt mode.",
  "inline": true,
  "detailedDescription": "Improve a prompt: simplify it, or benchmark candidates (expensive)\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- simplify: Simplify prompt logic — pass instructions directly to @prompt-simplifier\n- opro: ⚠️ EXPENSIVE: Optimize prompts by testing variations against benchmarks",
  "modes": [
    {
      "id": "simplify",
      "label": "Simplify",
      "description": "Simplify prompt logic — pass instructions directly to @prompt-simplifier",
      "detail": "Delegates directly to the @prompt-simplifier agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@prompt-simplifier"
    },
    {
      "id": "opro",
      "label": "Benchmark candidates",
      "description": "⚠️ EXPENSIVE: Optimize prompts by testing variations against benchmarks",
      "detail": "Optimization by PROmpting (OPRO): generates candidate prompt variations, tests each against a benchmark, and reports the best performer. Process:\n\n1. Take the prompt to optimize and a benchmark (test cases with expected outputs).\n2. Generate N prompt variations (different phrasings, structures, emphasis).\n3. Run each variation against the benchmark.\n4. Score each by how well it performs (accuracy, conciseness, adherence to format).\n5. Report the best-performing variation and the scores.\n\nThe cost is high (N × benchmark size LLM calls). The skill warns the user and asks for confirmation.\n\nUse for prompt optimization when a prompt is used repeatedly and small improvements compound. Also for periodic maintenance of system prompts. NOT for one-off prompts — the optimization cost exceeds the benefit.",
      "skill": "opro",
      "cost": "⚠️ EXPENSIVE: cost scales with N variations × benchmark size. The skill asks for confirmation before proceeding. Only use for prompts that are reused enough to justify optimization."
    }
  ],
  "tools": [
    "loadSkill",
    "bash"
  ],
  "warnings": [
    "⚠️ EXPENSIVE: cost scales with N variations × benchmark size. The skill asks for confirmation before proceeding. Only use for prompts that are reused enough to justify optimization."
  ]
}

export default spec
