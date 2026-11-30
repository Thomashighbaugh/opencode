import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "web",
  "description": "Web research: quick answer, multi-source, cited report, or parallel analysts",
  "reminder": "Pick a research depth.",
  "inline": true,
  "detailedDescription": "Web research: quick answer, multi-source, cited report, or parallel analysts\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- quick: Web + GitHub code search — findings cached as context\n- multi: Multi-source web research — parallel searches, synthesize findings\n- report: Outline + parallel research with citations\n- parallel: Parallel scientist agents for comprehensive analysis",
  "modes": [
    {
      "id": "quick",
      "label": "Quick",
      "description": "Web + GitHub code search — findings cached as context",
      "detail": "Single research tool that combines web search and GitHub code search, then caches what it finds as durable context.\n\n1. Web search — run one or more websearch queries (SearXNG by default) to gather current best practices, docs, comparisons, and known issues.\n2. GitHub code search — use the gh_grep MCP server (grep.app) to find real-world code: how an API is actually called, idiomatic usage, imports and option names. Search for literal code patterns, not keywords.\n3. Synthesize — merge web findings and code snippets into one report with key findings, evidence (source URLs and repo/file references), contradictions, and a conclusion.\n4. Cache — write web findings to .opencode/context/research/{topic-slug}/ and code snippets to .opencode/context/research/code-snippets/{topic-slug}.md (source repo, language, why the pattern matters). Never re-fetch a cached snippet — grep that directory first.\n5. Wiki compliance — update .opencode/context/index.md, append to log.md, add YAML frontmatter, scan for cross-references.\n6. Privacy scan before save — if risk detected, divert to .opencode/state/harvest/ instead of committed context.\n\nUse when a question needs external knowledge and concrete code examples together. Check the cache first (context/research/) before spending a network call. For library-specific API docs, prefer /research-hub library-docs (Context7)."
    },
    {
      "id": "multi",
      "label": "Multi-source",
      "description": "Multi-source web research — parallel searches, synthesize findings",
      "detail": "Multi-source web research pipeline:\n\n1. Generate multiple search queries from the research question (different phrasings to catch different results).\n2. Run websearch in parallel for all queries.\n3. Fetch the top results with ax through bash (ax URL --md for pages, ax URL --body for JSON APIs), parallel where independent. Never curl, never a python/node parser — the ax-guard plugin rejects those.\n4. Store each fetched source with hubDocs action \"ingest\" (collection from the host, source_type: community, summary). Then you can drop the raw text from context.\n5. Synthesize the fetched content into a structured research report with: key findings, supporting evidence (with source URLs), contradictions between sources, and a conclusion.\n\nThe report is saved to .opencode/state/ideation/work-products/ as a markdown document. It becomes durable context for subsequent planning.\n\nUse when the ideation question requires external knowledge (current best practices, library comparisons, how-to guides). The multi-query approach catches more relevant results than a single search."
    },
    {
      "id": "report",
      "label": "Cited report",
      "description": "Outline + parallel research with citations",
      "detail": "Deep research workflow inspired by Weizhena/Deep-Research-skills (OpenCode variant). Two-phase approach with human-in-the-loop control:\n\nPhase 1 - Outline Generation (/research equivalent):\n1. Analyze topic and generate initial research items + field framework using model knowledge\n2. Web search supplement via web-search-agent to find missing items/fields\n3. Ask if user has existing field definitions to merge\n4. Generate outline.yaml and fields.yaml in ./{topic_slug}/ directory\n5. User confirms or iterates (add items/fields)\n\nPhase 2 - Deep Research (/research-deep equivalent). Fetch every source with ax (--md pages, --body JSON); curl and python/node parsers are rejected by ax-guard:\n1. Locate outline.yaml and read items + execution config (batch_size, items_per_agent)\n2. Check for completed results to support resume\n3. For each item, dispatch web-search-agent (can run in parallel batches) with strict prompt enforcing JSON output per fields.yaml schema\n4. Store every source it fetched with hubDocs action \"ingest\" before returning; validation runs on the remaining JSON output (skills/research/scripts/validate-json.ts)\n5. Track progress, handle retries\n\nPhase 3 - Report Generation (/research-report equivalent):\n1. Collect all JSON results from output_dir\n2. Compile into comprehensive markdown report with TOC, tables, sources\n3. Save as report.md in topic directory\n\nKey features:\n- Structured JSON output per item following custom field schema\n- Parallel agent execution with batch control\n- Resume capability (skip completed items)\n- Uncertain field tracking with [uncertain] markers\n- Validation ensures complete field coverage\n- Uses web-search-agent with module-based search strategies (GitHub issues, academic papers, Chinese tech, StackOverflow, general web)\n- All sources cited in final report\n\nUse for academic research, benchmark comparisons, technology evaluations, market analysis, due diligence. For quick single-fact lookups, use websearch/webfetch directly."
    },
    {
      "id": "parallel",
      "label": "Parallel analysts",
      "description": "Parallel scientist agents for comprehensive analysis",
      "detail": "Orchestrates parallel @scientist agents for comprehensive data analysis or research. Each scientist agent gets a slice of the analysis problem, works independently, and the orchestrator synthesizes their findings.\n\nUse for research-heavy analysis: \"analyze the performance characteristics of these 5 caching strategies\", \"compare these 3 ORM options across all criteria\". Each scientist takes one slice, produces a structured analysis, and the orchestrator merges them into a single report with a recommendation.\n\nAUTO mode: the orchestrator decides the decomposition automatically based on the task. You can override the slice count via flags.",
      "skill": "sciomc"
    }
  ],
  "tools": [
    "bash",
    "loadSkill",
    "listAgents",
    "taskTodos"
  ],
  "rules": [
    "efficiency-first"
  ],
  "relatedSkills": [
    "context7-docs",
    "web-to-markdown",
    "wiki",
    "research-deep",
    "ccg"
  ]
}

export default spec
