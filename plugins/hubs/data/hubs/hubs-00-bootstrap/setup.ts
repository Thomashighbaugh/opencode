import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "setup",
  "description": "Set up project config: detect, recommend, provision, full run, or status",
  "reminder": "Pick a setup mode.",
  "inline": true,
  "detailedDescription": "Set up a project's .opencode config: detect the stack, recommend resources, provision them, run the full pipeline, or check setup state\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- detect: Deep stack detection — languages, frameworks, tools, testing, CI\n- recommend: Map the detected stack to recommended global resources\n- provision: Generate project config, rules, and agents from the stack\n- full: Full 9-phase project setup — detect, provision, document, verify\n- status: Show current initialization state and checkpoint progress\n\n**Runtime store**: finish every mode by calling the `runtime` tool with action `init`. It creates and verifies the shared store at `~/.local/share/opencode/runtime/runtime.db` — one file for every project on this machine (quality cache, savings ledger, checkpoints). Without it the savings ledger has nowhere to write, and the sidebar reads zero.",
  "modes": [
    {
      "id": "detect",
      "label": "Detect stack",
      "description": "Deep stack detection — languages, frameworks, tools, testing, CI",
      "detail": "Deep stack detection via the @stack-detector agent. Analyzes the codebase to produce a structured stack fingerprint:\n\n- Languages (primary + secondary)\n- Frameworks (web, API, testing)\n- Build tools (bundler, compiler, task runner)\n- Testing framework (unit, integration, e2e)\n- ORM/database layer\n- CSS approach (Tailwind, CSS modules, styled, etc.)\n- CI/CD (GitHub Actions, Jenkins, etc.)\n- Package manager\n- Linting/formatting\n\nThe fingerprint is saved as JSON to .opencode/state/init/stack-fingerprint.json. It's the input for /hub-setup recommend and /hub-setup provision.\n\nUse standalone when you want to know what the project uses without running the full setup.",
      "agent": "stack-detector"
    },
    {
      "id": "recommend",
      "label": "Recommend resources",
      "description": "Map the detected stack to recommended global resources",
      "detail": "Maps a detected stack fingerprint to recommended global OpenCode resources. Reads .opencode/state/init/stack-fingerprint.json and matches it against the global resource catalog (skills, agents, rules, archetypes) using resource tags.\n\nEach archetype is a hint pack (templates/projects/*/manifest.json): it carries hints, research pointers, and preferences, and is a starting point — never a copy payload. The recommender records local availability ({found, none}) and, where a pack is absent or silent on the specific needed, researches (Context7 / SearXNG / gh_grep) and caches under .opencode/context/research/.\n\nFor each matched resource, the recommender explains why it's relevant to the detected stack. The output is a prioritized recommendation list that feeds into /hub-setup provision.\n\nUse after /hub-setup detect to see what global resources would help this project, or standalone if you already have a stack fingerprint.",
      "skill": "stack-recommender"
    },
    {
      "id": "provision",
      "label": "Provision resources",
      "description": "Generate project config, rules, and agents from the stack",
      "detail": "Provisions project-specific configuration from the stack fingerprint and recommendations. The project-config-composer skill generates:\n\n- .opencode/opencode.jsonc: project config referencing global resources + project-specific overrides.\n- Project rules: .opencode/rules/ files derived from detected conventions.\n- Agent wrappers: .opencode/agents/ with project context injected (e.g. \"this project uses Prisma + Express + Vitest\").\n- Project-specific skills if the stack warrants them.\n- When agent wrappers are created, loads supplementary agent-creation skills (creating-opencode-agents, custom-agent-definitions) for advanced agent patterns.\n\n**CRITICAL:** The generated opencode.jsonc MUST be validated against the schema at https://opencode.ai/config.json. Only the following keys are valid: $schema, shell, logLevel, server, command, skills, references, watcher, snapshot, plugin, share, autoupdate, disabled_providers, enabled_providers, model, small_model, default_agent, username, agent, provider, mcp, formatter, lsp, instructions, permission, tools, attachment, enterprise, tool_output, compaction, experimental. Invalid keys (extends, agents, project, rules, state, context, cache) will cause runtime errors and MUST NOT appear in the output.\n\nThe generated config references global resources (skills, agents, rules in ~/.config/opencode/) rather than duplicating them — minimal footprint, maximum context. A hint pack (templates/projects/*/manifest.json) is only a starting point: provisioning records local availability, researches gaps (Context7 / SearXNG / gh_grep, cached under .opencode/context/research/), and synthesizes — it never copies pack directories. Writes into .opencode/ are authorized by the invoking command; no confirmation prompt.\n\n**Memory plane (always provisioned).** In addition to the stack-specific resources, provisioning writes the stack-independent memory plane: a thin `.opencode/rules/graph-context.md` rule (registered under `instructions`), a bootstrapping `node skills/graph-context/scripts/graph.ts build` to create `graph.db`, and a `.opencode/state/` gitignore entry. The global `vectorize-context` + `graph-context` skills are referenced, never copied — so every project (and every archetype) inherits knowledge-graph retrieval without per-archetype duplication.\n\nUse after /hub-setup detect + /hub-setup recommend to generate the actual config files. Or as part of /hub-setup setup (phase 3).",
      "skill": "project-config-composer"
    },
    {
      "id": "full",
      "label": "Full setup pipeline",
      "description": "Full 9-phase project setup — detect, provision, document, verify",
      "detail": "Full project initialization pipeline. On first run (no mode flag) it gates on a single question — **standard, full, or minimal?** — then runs the matching phase set.\n\n**Standard**: 7 phases run (0-5, 8). Lightweight setup that detects the stack, provisions project-specific resources, generates documentation, and verifies everything works.\n\n**Full**: All 9 phases run (0-8). Adds deep codebase mapping with parallel agents, context synthesis, agent upgrade with deep project knowledge, and full routing integration validation. Use for existing codebases where you want agents to deeply understand the project.\n\n**Minimal**: essential files only, no docs.\n\n## Gatekeeping Question (first run)\n\nWhen `setup` is invoked without a mode flag (`--full`/`--minimal`), ask before starting:\n\n> **Question:** \"Setup scope — standard, full, or minimal?\"\n>\n> 1. **Standard** — phases 0-5 + 8. Scaffold, provision, docs, verify.\n> 2. **Full** — all 9 phases (0-8). Adds deep codebase mapping (Phase 6) and routing integration (Phase 7). Adds 5-15 minutes.\n> 3. **Minimal** — essential files only, no docs.\n\nPass `--full` or `--minimal` to skip the question.\n\n## Phases\n\n| Phase | Name | Standard | Full | Purpose |\n|-------|------|----------|------|---------|\n| 0 | Verify Hubs | ✓ | ✓ | Run doctor, check global installation health |\n| 1 | Detection | ✓ | ✓ | Deep stack detection via @stack-detector |\n| 2 | Planning | ✓ | ✓ | Recommend global resources matching detected stack |\n| 3 | Configuration | ✓ | ✓ | Create/update .opencode/opencode.jsonc with project config, then validate against schema (fetch https://opencode.ai/config.json, reject invalid keys) |\n| 4 | Provisioning | ✓ | ✓ | Generate project-specific agents, skills, tools, rules into .opencode/. Also provision the stack-independent memory plane (graph-context rule + graph.db bootstrap) |\n| 5 | Documentation | ✓ | ✓ | Generate hierarchical AGENTS.md via deepinit |\n| 6 | Context Capture | — | ✓ | Parallel @architect + @convention-extractor + @explore map codebase, synthesize context, upgrade Phase 4 agents with deep knowledge. Then `graph build` folds the synthesized context into the knowledge graph |\n| 7 | Routing & Integration | — | ✓ | Validate agent inheritance, skill discoverability, tool exports, rule registration, context integrity, config syntax, .gitignore, and memory-plane health (graph nodes/edges) |\n| 8 | Verification | ✓ | ✓ | Final health check and summary report |\n\n## When to choose full setup\n\n- **Existing codebase** with substantial code (>1000 lines) — agents need deep context to be useful\n- **Taking over a project** — need to understand architecture, conventions, and patterns quickly\n- **Complex architecture** — microservices, monorepos, multi-package repos where surface detection isn't enough\n- **Team onboarding** — want every agent to understand the project's conventions and architecture\n\n## When standard is sufficient\n\n- **Greenfield project** — no existing code to map, Phase 6 would have nothing to extract\n- **Small project** — <1000 lines, shallow detection is adequate\n- **Quick setup** — just need the scaffold, will add context manually later\n\nEach phase writes a checkpoint to .opencode/state/init/ so setup can resume from where it left off if interrupted.\n\n## Graph (always)\n\nAfter the selected phases finish, build the project graph:\n\n  node plugins/hubs/data/skills/graph-context/scripts/graph.ts build --dir .\n\nThen run `stats` and report node and edge counts in the summary. Standard and minimal modes create the initial graph here; full mode already folded context in Phase 6, so this pass is incremental. The explicit entry point is `/hubs-00-bootstrap graph`.",
      "skill": "init-project"
    },
    {
      "id": "status",
      "label": "Setup status",
      "description": "Show current initialization state and checkpoint progress",
      "detail": "Shows the current init-project state: which phases have completed, the current checkpoint, and any errors from the last run. Read-only.\n\nUse to check progress of a setup run, especially after an interruption."
    }
  ],
  "tools": [
    "listAgents",
    "bash",
    "loadSkill",
    "modeState",
    "runtime"
  ],
  "relatedSkills": [
    "tag-resources",
    "creating-opencode-agents",
    "custom-agent-definitions",
    "stack-recommender",
    "provision",
    "deepinit",
    "hubs-doctor",
    "opencode-config"
  ],
  "warnings": [
    "Full setup adds significant time (3 parallel agent dispatches + context synthesis + agent upgrades). Expect 5-15 minutes depending on codebase size. The gatekeeping question lets you choose standard if you don't need it.",
    "Phase 6 requires a codebase to analyze. Choosing full on a greenfield project (no source files) will produce empty context files — choose standard instead.",
    "Phase 6 overwrites Phase 4 agent wrappers with upgraded versions containing deep context. If you manually edited agents between Phase 4 and Phase 6, those edits will be lost."
  ]
}

export default spec
