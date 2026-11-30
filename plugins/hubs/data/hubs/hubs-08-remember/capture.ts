import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "capture",
  "description": "Capture knowledge: session, quick capture, memory, or telemetry to ADRs",
  "reminder": "Pick a capture mode.",
  "inline": true,
  "detailedDescription": "Capture knowledge: session, quick capture, memory, or telemetry to ADRs\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- session: Extract decisions and learnings from the current session\n- capture: Capture session knowledge, promote insights to project memory and docs\n- memory: Promote durable knowledge into project memory, notepad, or wiki\n- telemetry: Consolidate SRCL telemetry log into proposed ADRs in decisions.md",
  "modes": [
    {
      "id": "session",
      "label": "Session",
      "description": "Extract decisions and learnings from the current session",
      "detail": "Extracts durable knowledge from the current conversation session. Scans the session for:\n\n- Decisions made (and their rationale)\n- Patterns discovered (code, architecture, process)\n- Lessons learned (what worked, what didn't)\n- Anti-patterns identified\n- Unresolved questions\n\nEach extracted item is classified and saved to .opencode/state/harvest/ as a structured markdown document. The output can then be promoted to durable context (.opencode/context/) via /knowledge-hub memory, which runs wiki compliance (updates index.md, log.md, frontmatter, cross-references).\n\nThis is the first step of context harvesting — extract, then promote. Use at the end of a session (or when context is getting large) to preserve knowledge before it's lost to compaction."
    },
    {
      "id": "capture",
      "label": "Capture",
      "description": "Capture session knowledge, promote insights to project memory and docs",
      "detail": "Captures knowledge from the current session and promotes it to durable storage. Delegates to the remember skill which:\n\n1. Reviews the session for decisions, patterns, lessons.\n2. Classifies each item: project memory, notepad, wiki, decisions (ADRs), patterns.\n3. Routes each to the appropriate durable location.\n4. Strips sensitive data before committing.\n\nUse as part of /hub-setup setup (phase 5) or standalone when you want to preserve session knowledge before it's lost.",
      "skill": "remember"
    },
    {
      "id": "memory",
      "label": "Memory",
      "description": "Promote durable knowledge into project memory, notepad, or wiki",
      "detail": "Promotes extracted knowledge to durable storage. Reviews what was harvested (via /knowledge-hub session or discovered during the session) and decides where it belongs:\n\n- Project memory (.opencode/state/project-memory.json): cross-session durable facts that should persist but are project-specific.\n- Notepad: temporary notes for the current work context.\n- Wiki (.opencode/context/): durable documentation that compounds across sessions.\n- Decisions (.opencode/context/decisions.md): ADRs — architecture decisions with rationale.\n- Patterns (.opencode/context/patterns/): discovered patterns and anti-patterns.\n\n**Wiki compliance**: when promoting to .opencode/context/ (wiki, decisions, patterns), update .opencode/context/index.md, append to .opencode/context/log.md, add YAML frontmatter to new files, scan for cross-references to existing pages.\n\nThe remember skill classifies each knowledge item and routes it to the right store. Sensitive data is stripped before committing. Use after /knowledge-hub session to promote extracted knowledge to durable locations.",
      "skill": "remember"
    },
    {
      "id": "telemetry",
      "label": "Telemetry to ADRs",
      "description": "Consolidate SRCL telemetry log into proposed ADRs in decisions.md",
      "detail": "Consolidates the Self-Refining Config Loop (SRCL) telemetry log at .opencode/state/telemetry.ndjson into a proposed ADR appended to .opencode/context/decisions.md.\n\n**Workflow:**\n\n1. Read the NDJSON log (event-by-event, stream-friendly).\n2. Group by event kind; compute rolling metrics for the requested window (default: 7 days).\n3. Detect patterns:\n   - **High-frequency skills/rules** not currently in frontmatter triggers.\n   - **Hub subcommands** that were rejected or rerouted (action=menu after action=route).\n   - **Cache miss hot-spots** — same key missing repeatedly.\n   - **Repeated file reads** — same path read N times across sessions.\n4. Draft an ADR with: observed patterns, proposed changes (concrete, file-specific), evidence (event counts), rollback (git checkout).\n5. Append to .opencode/context/decisions.md (or .opencode/context/proposed-improvements.md if it exists).\n6. Print a summary table to the terminal.\n\n**Hot-path cost:** zero. The consolidation step runs only on explicit invocation and does LLM-free pattern detection. A user can call `/think-hub tree-of-thoughts` after consolidation to brainstorm alternatives if the proposals feel weak.\n\n**Validation commands:**\n- `wc -l .opencode/state/telemetry.ndjson` — log size.\n- `tail -20 .opencode/context/decisions.md` — most recent ADR.\n\nSee skill `adr-skill` for ADR structure conventions. See `opencode/state/ideation/work-products/20260723_180000_refine_self-refining-config-loop.md` for the design one-pager.\n\n## Gatekeeping Question\n\nBefore consolidating, ask (passing the flags skips the question — non-interactive path):\n\n> **Question 1 — window?**\n> 1. 7d (default)\n> 2. 24h\n> 3. 30d\n> (or type your own — Nd / Nh / Nm)\n>\n> **Question 2 — write or preview?**\n> 1. Write to decisions.md (default)\n> 2. Preview only — print to stdout, no write\n>\n> **Question 3 — output file?** (only when writing)\n> 1. decisions.md (default)\n> 2. proposed-improvements.md (if it exists)\n> (or type a path)\n\nResolved answers map to `--since`, `--dry-run`, and `--output FILE`."
    }
  ],
  "tools": [
    "bash",
    "loadSkill",
    "agentContext"
  ],
  "rules": [
    "context-strategy",
    "security"
  ],
  "relatedSkills": [
    "remember",
    "wiki",
    "adr-skill"
  ]
}

export default spec
