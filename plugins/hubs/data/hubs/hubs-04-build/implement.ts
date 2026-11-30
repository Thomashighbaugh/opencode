import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "implement",
  "description": "Implement code: direct task, prose to app, or a feature in existing code",
  "reminder": "Pick an implementation mode.",
  "inline": true,
  "detailedDescription": "Implement code: direct task, prose to app, or a feature in existing code\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- direct: Focused task executor — pass instructions directly to @executor\n- prose-to-app: Describe an app in prose, get full-stack code, iterate conversationally\n- existing: Add a feature to existing code — find the seams, then implement",
  "modes": [
    {
      "id": "direct",
      "label": "Direct task",
      "description": "Focused task executor — pass instructions directly to @executor",
      "detail": "Delegates directly to the @executor agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@executor"
    },
    {
      "id": "prose-to-app",
      "label": "Prose to app",
      "description": "Describe an app in prose, get full-stack code, iterate conversationally",
      "detail": "Conversational rapid prototyping: the user describes an app in natural language (\"a todo app with categories and due dates\"), the agent generates a full-stack implementation, and then iterates based on conversational feedback (\"add priority levels\", \"make the UI darker\").\n\nEach round:\n1. User describes or refines the app in natural language.\n2. Agent generates or modifies the full-stack code (frontend + backend + schema).\n3. User gives feedback in natural language.\n4. Repeat.\n\nThe emphasis is on speed and iteration over upfront planning. The agent makes reasonable default choices and lets the user redirect via feedback. This is the opposite of spec-driven (which formalizes before implementing) — vibe-code implements first and refines through conversation.\n\nUse for prototypes, demos, hackathons, and exploring an idea before committing to a spec. NOT for production code where requirements are fixed and correctness is critical.",
      "skill": "vibe-code"
    },
    {
      "id": "existing",
      "label": "Into existing code",
      "description": "Add a feature to existing code — find the seams, then implement",
      "detail": "Feature addition to an EXISTING codebase (greenfield would use a different pattern). Three phases with a mandatory validation gate before implementation:\n\n1. Analyze system: map the existing architecture, conventions, integration points, and constraints. The @explore and @architect agents understand the codebase before touching it.\n2. Identify integration points: where does the new feature connect? What existing modules change? What new modules are needed? What conventions must be followed?\n3. Validate strategy: the integration plan is reviewed before any code is written. This gate prevents the common LLM mistake of implementing a feature that fights the existing architecture. Only after validation passes does implementation begin.\n\nThe emphasis is on respecting the existing system — matching its conventions, minimizing disruption, and integrating cleanly. NOT on rewriting or \"improving\" existing code (surgical changes principle).\n\nUse when adding a feature to a codebase you didn't write (or that has established conventions). The validation gate is the key — it catches \"this doesn't fit the existing architecture\" before you've written 200 lines.",
      "skill": "brownfield"
    }
  ],
  "tools": [
    "loadSkill",
    "bash",
    "listAgents"
  ],
  "rules": [
    "karpathy-guidelines"
  ]
}

export default spec
