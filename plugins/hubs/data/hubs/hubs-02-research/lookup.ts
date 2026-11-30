import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "lookup",
  "description": "Look up documentation: library docs or external docs",
  "reminder": "Pick a lookup mode.",
  "inline": true,
  "detailedDescription": "Look up documentation: library docs or external docs\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- library: Official library docs via Context7 — React, Next, Tailwind, any\n- external: Hand external docs lookups to the document specialist",
  "modes": [
    {
      "id": "library",
      "label": "Library docs",
      "description": "Official library docs via Context7 — React, Next, Tailwind, any",
      "detail": "Fetches official library documentation via the Context7 MCP API. Two-step process:\n\n1. resolve-library-id: takes a library name (e.g. \"Next.js\") and returns the Context7-compatible library ID (e.g. \"/vercel/next.js\").\n2. query-docs: takes the library ID + a specific query and returns relevant documentation excerpts and code examples.\n\nBefore fetching, call hubDocs (action \"search\", then action \"get\") — the capture store already holds what earlier runs fetched. On a miss, resolve + query Context7, then store the result with hubDocs action \"ingest\" (collection = library slug, source_type: official, language/version when known). The tool never fetches; Context7 is the fetcher.\n\n**Wiki compliance**: after saving, update .opencode/context/index.md (catalog), append to .opencode/context/log.md, add YAML frontmatter to the new file, scan for cross-references to existing pages.\n\nUse BEFORE external web search when the question is about a library, framework, SDK, API, or CLI tool. Context7 has authoritative, up-to-date docs. Do NOT use for: refactoring, debugging business logic, code review, or general programming concepts."
    },
    {
      "id": "external",
      "label": "External docs",
      "description": "Hand external docs lookups to the document specialist",
      "detail": "Delegates directly to the @document-specialist agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@document-specialist"
    }
  ],
  "tools": [
    "bash"
  ],
  "relatedSkills": [
    "context7-docs",
    "wiki"
  ]
}

export default spec
