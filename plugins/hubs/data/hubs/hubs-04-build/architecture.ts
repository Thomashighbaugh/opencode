import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "architecture",
  "description": "Architecture: find friction, check module boundaries, or prep for features",
  "reminder": "Pick an architecture mode.",
  "inline": true,
  "detailedDescription": "Architecture work: find friction, check module boundaries, or prepare for upcoming features\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- friction: Architectural friction analysis — propose deep-module refactors\n- boundaries: Module boundary analysis — detect circular dependencies, suggest reorg\n- prep: Architecture prep for upcoming features — extension points, refactoring runway",
  "modes": [
    {
      "id": "friction",
      "label": "Friction",
      "description": "Architectural friction analysis — propose deep-module refactors",
      "detail": "Architectural analysis applying John Ousterhout's \"deep module\" principle: modules should have small interfaces (shallow surface) hiding large implementations (deep capability). Shallow modules (large interface, tiny implementation) are architectural friction.\n\nProcess:\n1. Parallel sub-agents explore the codebase, each looking for shallow modules — places where the interface is large relative to the implementation, or where coupling is high.\n2. Each sub-agent generates candidate refactors that deepen the module (shrink the interface, grow the implementation).\n3. Candidates are presented as markdown comparison tables for side-by-side evaluation.\n4. The user picks a candidate, and it's grilled (via /think-hub grill) to stress-test it before implementation.\n\nUse for codebases that feel hard to change — where every change touches many files. The deepening refactors improve testability and navigability.",
      "skill": "improve-codebase-architecture"
    },
    {
      "id": "boundaries",
      "label": "Module boundaries",
      "description": "Module boundary analysis — detect circular dependencies, suggest reorg",
      "detail": "Module boundary analysis via the @architect agent. Examines:\n\n- Coupling: which modules depend on which (dependency graph).\n- Cohesion: are module contents related (high cohesion = good) or grab-bags (low cohesion = bad)?\n- Circular dependencies: A→B→A cycles that make changes cascade and testing hard.\n- Boundary clarity: are module interfaces well-defined or leaky?\n\nThe architect produces a modularity report with: the dependency graph, circular dependency hotspots, low-cohesion modules, and reorganization recommendations (extract this, merge these, break that cycle).\n\nUse when the codebase feels \"tangled\" — changes in one place break unrelated things, tests require extensive mocking, or adding a feature touches many modules.",
      "agent": "architect"
    },
    {
      "id": "prep",
      "label": "Feature prep",
      "description": "Architecture prep for upcoming features — extension points, refactoring runway",
      "detail": "Architecture preparation: designs the architectural runway for upcoming features BEFORE coding begins. The @architect agent:\n\n1. Reviews the upcoming feature(s) and their requirements.\n2. Identifies extension points: where should the new code attach? Are existing interfaces sufficient, or do they need to grow?\n3. Plans module additions: new modules needed, their boundaries, their interfaces.\n4. Anticipates refactoring runway: what existing code needs to change to accommodate the new feature cleanly? (E.g. extract an interface, introduce a seam, move a responsibility.)\n\nThe output is an architecture preparation document that makes the subsequent implementation smoother — the seams and extension points are designed upfront, not discovered mid-implementation.\n\nUse when a feature is complex enough that \"just start coding\" will lead to rework. The prep work is cheaper than refactoring mid-implementation.",
      "agent": "architect"
    }
  ],
  "tools": [
    "loadSkill",
    "listAgents",
    "bash"
  ],
  "relatedSkills": [
    "grilling",
    "improve-codebase-architecture",
    "adr-skill"
  ]
}

export default spec
