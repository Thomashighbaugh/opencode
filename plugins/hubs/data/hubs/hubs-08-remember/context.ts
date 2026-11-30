import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "context",
  "description": "Manage the context store: harvest, audit, diff, export, graph, prune",
  "reminder": "Pick a context operation.",
  "inline": true,
  "detailedDescription": "Manage the context store: harvest, audit, diff, export, graph, prune, or knowledge base init\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- harvest: Harvest, extract, organize, and map context files\n- audit: Audit durable context structure — files, wiki, decisions, vector DB\n- diff: Diff current context against a checkpoint — new decisions, patterns\n- export: Export context as a summary, bundle, or team report\n- graph: Visual relationship mapping — dependencies, components, tradeoffs\n- prune: Archive or delete superseded context to keep the store healthy\n- kb-init: Local-first knowledge base in markdown, versioned by git",
  "modes": [
    {
      "id": "harvest",
      "label": "Harvest",
      "description": "Harvest, extract, organize, and map context files",
      "detail": "Manages .opencode/context/ files. Operations:\n\n- harvest: scan context files and identify what's stale, redundant, or missing.\n- extract: pull key information from large context files into smaller, focused ones.\n- organize: restructure context files into the correct subdirectories (frameworks/, patterns/, research/, decisions.md).\n- compact: merge related small context files into consolidated ones to reduce file count.\n- map: produce a map of what context exists and where, for quick reference.\n\n**Wiki compliance**: after any restructuring (organize, compact, extract), update .opencode/context/index.md (catalog), append to .opencode/context/log.md, ensure YAML frontmatter on all files, scan for broken cross-references.\n\nUse for context maintenance — keeping .opencode/context/ healthy and navigable."
    },
    {
      "id": "audit",
      "label": "Audit",
      "description": "Audit durable context structure — files, wiki, decisions, vector DB",
      "detail": "Structural audit of the durable context store. This is not a session-efficiency audit (that is token-use-audit); it inspects what is stored and whether it is well-formed.\n\n1. Call the `runtime` tool with action `memory-review` for the memory-side view (counts, by-origin, recent).\n2. Inspect .opencode/context/: index.md coverage, log.md continuity, frontmatter on pages, orphan pages, and decisions/patterns/research presence.\n3. Confirm the vector store exists and is current (.opencode/state/vector/).\n4. Report gaps with concrete fixes (missing index entries, pages without frontmatter, stale or orphaned files).\n\nUse before a context cleanup or when retrieval feels thin."
    },
    {
      "id": "diff",
      "label": "Diff",
      "description": "Diff current context against a checkpoint — new decisions, patterns",
      "detail": "Compares the current context state to a previous checkpoint to show what's changed since. Reveals:\n\n- New decisions added to decisions.md\n- New patterns discovered\n- New research added\n- Files added, modified, or removed from .opencode/context/\n\nThe diff helps answer \"what did we learn since last time?\" — useful for standups, retrospectives, or just tracking knowledge growth.\n\nUse after a work session to see what durable knowledge was gained, or before a harvest to decide what's worth promoting."
    },
    {
      "id": "export",
      "label": "Export",
      "description": "Export context as a summary, bundle, or team report",
      "detail": "Exports durable context in a shareable format. Options:\n\n- Summary: a readable markdown summary of key decisions, patterns, and research — good for onboarding.\n- Bundle: a single markdown file containing all context files concatenated — good for sharing with another agent or tool.\n- Team report: a structured report organized by topic (architecture, decisions, patterns, research) — good for stakeholder communication.\n\nThe export is saved to .opencode/state/harvest/ or printed. Sensitive data is stripped before export (privacy scan runs first).\n\nUse when you need to share project knowledge with someone outside the OpenCode workflow — a new team member, a stakeholder, or a different tool."
    },
    {
      "id": "graph",
      "label": "Graph",
      "description": "Visual relationship mapping — dependencies, components, tradeoffs",
      "detail": "Applies graph-based thinking to visualize complex relationships. Maps entities (components, modules, concepts) as nodes and their relationships (dependencies, data flow, constraints) as edges. The resulting graph reveals structure that linear descriptions hide: cycles, hubs, isolated clusters, critical paths.\n\nUse for: dependency analysis, architecture mapping, concept relationship exploration, and system design where understanding structure matters. The graph is rendered as a text/markdown diagram (Mermaid or ASCII) since this is a non-interactive environment.\n\nOutput: a graph diagram + analysis (key nodes, cycles, clusters, recommendations) saved to .opencode/state/ideation/work-products/.",
      "skill": "graph-thinking"
    },
    {
      "id": "prune",
      "label": "Prune",
      "description": "Archive or delete superseded context to keep the store healthy",
      "detail": "Identifies and manages stale context files. Scans .opencode/context/ for:\n\n- Old files (not modified in N days — configurable).\n- Superseded files (a newer file covers the same topic).\n- Orphaned files (reference something that no longer exists).\n- Low-value files (too sparse to be useful).\n\nThe capture store has its own lifecycle: hubDocs action \"prune\" archives pages past refresh_after_days into .opencode/context/library/archive/; run it with dry_run: true first.\n\n**Superseded detection is not guesswork.** Run `node skills/graph-context/scripts/graph.ts propose` first: it asks the local classifier whether each knowledge page *claims* to replace an earlier one and writes reviewable candidates to `.opencode/state/graph/edge-candidates.json`. Treat those candidates as the superseded-file list — review each, then either promote the edge with `graph accept-candidates` or archive the page. Do not infer supersession from mtime alone; a newer file on the same topic is not necessarily a replacement.\n\nFor each stale file, the agent recommends: archive (move to .opencode/context/archive/), delete, or keep. The user confirms before any deletion.\n\nUse periodically to keep .opencode/context/ from growing unbounded. Stale context is noise that makes search less effective."
    },
    {
      "id": "kb-init",
      "label": "Knowledge base init",
      "description": "Local-first knowledge base in markdown, versioned by git",
      "detail": "Sets up a privacy-first local knowledge base (\"second brain\") using markdown files + Git. Features:\n\n- Markdown-first: all knowledge is in plain markdown files. No database, no cloud service.\n- Git-backed: versioned, diffable, branchable.\n- Role packs: different views/entry points for different use cases (developer, architect, researcher).\n- Self-healing cross-references: broken links are detected and repaired automatically.\n\nThe knowledge base lives in .opencode/context/ and integrates with the existing durable context system. Use when you want a structured, long-lived knowledge base that compounds across sessions and is fully under your control."
    }
  ],
  "tools": [
    "bash",
    "runtime",
    "loadSkill"
  ],
  "rules": [
    "context-strategy",
    "security"
  ],
  "relatedSkills": [
    "compact",
    "wiki",
    "vectorize-context",
    "privacy-scan"
  ]
}

export default spec
