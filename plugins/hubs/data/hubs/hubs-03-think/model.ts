import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "model",
  "description": "Model a system: DDD, event storming, top-down, bottom-up, or cleanroom",
  "reminder": "Pick a modeling method.",
  "inline": true,
  "detailedDescription": "Model the domain or structure: DDD, event storming, top-down, bottom-up, or cleanroom\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- ddd: Domain-driven design — model bounded contexts, aggregates, domain events\n- event-storming: Collaborative domain exploration via timeline, commands, events, policies\n- top-down: Decompose from high-level vision into components and sub-systems\n- bottom-up: Build up from existing primitives and capabilities into composed systems\n- cleanroom: Formal correctness — box structure decomposition and statistical testing",
  "modes": [
    {
      "id": "ddd",
      "label": "Domain-driven design",
      "description": "Domain-driven design — model bounded contexts, aggregates, domain events",
      "detail": "Domain-Driven Design modeling: identifies bounded contexts, aggregates, entities, value objects, domain events, and the relationships between them.\n\nProcess:\n1. Identify the domain and subdomains (core, supporting, generic).\n2. Define bounded contexts — boundaries where a model is consistent.\n3. Within each context: identify aggregates (consistency boundaries), entities (with identity), value objects (without identity), and domain events.\n4. Map context relationships (context map): shared kernels, customer-supplier, conformist, anti-corruption layers.\n5. Identify ubiquitous language — terms that are precise within each context.\n\nOutput: a DDD model document with context map diagram, aggregate definitions, and event definitions. This becomes the architectural foundation for implementation.\n\nUse for complex business domains where understanding the domain structure is essential to good architecture. Overkill for simple CRUD apps."
    },
    {
      "id": "event-storming",
      "label": "Event storming",
      "description": "Collaborative domain exploration via timeline, commands, events, policies",
      "detail": "Event storming: explores a domain by modeling it as a timeline of domain events. The process:\n\n1. Enumerate domain events (past-tense facts: \"order placed\", \"payment processed\").\n2. Arrange events along a timeline (left to right = time).\n3. Identify commands that trigger events (\"place order\" → \"order placed\").\n4. Identify policies (reactions to events: \"when order placed, then send confirmation\" → \"send confirmation\" command).\n5. Identify aggregates (clusters of events/commands that belong together).\n6. Identify bounded contexts (groups of related aggregates).\n\nThe timeline reveals the domain's behavior, not just its structure. Policies (event → command chains) expose automation opportunities and hidden requirements.\n\nOutput: an event storm diagram (timeline + commands + policies + aggregates) saved as markdown/Mermaid. Use for complex domains where behavior (not just structure) needs modeling."
    },
    {
      "id": "top-down",
      "label": "Top-down",
      "description": "Decompose from high-level vision into components and sub-systems",
      "detail": "Top-down decomposition: starts from a high-level vision and breaks it into components, then sub-components, down to implementable units.\n\nVision → System → Subsystems → Modules → Units\n\nEach level is a decomposition of the level above. The top-down approach ensures the architecture serves the vision, not the other way around. It's best when the vision is clear but the implementation path isn't.\n\nContrast with /think-hub bottom-up (compose from primitives). Use top-down when you have a clear end-state vision and need to figure out the components."
    },
    {
      "id": "bottom-up",
      "label": "Bottom-up",
      "description": "Build up from existing primitives and capabilities into composed systems",
      "detail": "Bottom-up composition: starts from existing primitives, capabilities, and building blocks, then composes them into larger systems.\n\nUnits → Modules → Subsystems → System\n\nEach level composes elements from the level below. The bottom-up approach is best when you have strong existing components and want to figure out what you can build with them. It's grounded in what exists rather than what's envisioned.\n\nContrast with /think-hub top-down (decompose from vision). Use bottom-up when you have capable building blocks and want to discover what system they can form."
    },
    {
      "id": "cleanroom",
      "label": "Cleanroom",
      "description": "Formal correctness — box structure decomposition and statistical testing",
      "detail": "Cleanroom software development methodology emphasizing formal correctness:\n\n1. Box structure refinement: \n   - Black box: specify behavior (input → output) without internal state.\n   - State box: add internal state to the black box spec.\n   - Clear box: add the internal processing (the actual logic) to the state box.\n   Each refinement is verified against the previous level.\n\n2. Statistical usage testing: test cases are drawn from a usage probability distribution (how users actually use the software), not exhaustively. This focuses testing on the paths that matter.\n\n3. MTTF (Mean Time To Failure) certification: the software is certified based on observed failure rates during statistical testing, giving a quantitative reliability measure.\n\nUse for safety-critical or high-reliability systems where formal correctness matters. Very rigorous — overkill for most application development."
    }
  ],
  "tools": [
    "bash",
    "taskTodos"
  ],
  "relatedSkills": [
    "graph-thinking"
  ]
}

export default spec
