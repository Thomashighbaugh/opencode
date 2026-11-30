import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "recall",
  "description": "Recall knowledge: search, or reindex vectors",
  "reminder": "Pick a recall mode.",
  "inline": true,
  "detailedDescription": "Recall knowledge: search, or reindex vectors\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- search: Semantic + lexical recall over memories and durable context\n- reindex: Embed codebase + context into local vector DB for semantic retrieval",
  "modes": [
    {
      "id": "search",
      "label": "Search",
      "description": "Semantic + lexical recall over memories and durable context",
      "detail": "Recall across both knowledge stores in one command:\n\n1. **Memories** (hubs memory, memory.db): call the `runtime` tool with action `recall` and the user's text in the `query` field. It runs hybrid FTS5 + sqlite-vec retrieval, reranks, applies decay, and returns scored memories with their category.\n2. **Durable context** (.opencode/context/): query the capture store with hubDocs action `search`, then use the vector index for semantic recall across decisions, patterns, research, frameworks, and theory.\n\nReturn ranked results with their source (memory or context file), relevance score, and a one-line reason. Prefer the highest-scoring hits; do not dump the whole store.\n\nUse when you need prior decisions, patterns, or research relevant to the current task: \"what did we decide about auth last month?\", \"do we have research on caching strategies?\"."
    },
    {
      "id": "reindex",
      "label": "Reindex vectors",
      "description": "Embed codebase + context into local vector DB for semantic retrieval",
      "detail": "Vectorize the project for semantic retrieval. Two local vector stores are maintained under .opencode/state/vector/ (gitignored):\n\n1. **context.db** — markdown sources: .opencode/context/**, .opencode/rules/**, .opencode/docs/**, AGENTS.md (heading-based chunking).\n2. **code.db** — the project source tree (declaration-aware chunking; skips node_modules, .git, build/dist/vendor dirs, and .opencode/state + .opencode/cache for privacy).\n\nBoth stores embed with a local in-process ONNX model (Xenova/bge-small-en-v1.5, q8, 384-dim CLS pooling) and rerank with an in-process cross-encoder (Xenova/bge-reranker-base, sigmoid scoring). No daemon, no network, zero provider API requests. Fetch the weights once with \"npx tsx skills/vectorize-context/scripts/prefetch-models.ts\"; Ollama remains available as an explicit EMBED_BACKEND=ollama escape hatch for recall comparisons.\n\nCommand (run from the project root, or set OPCODE_DIR):\n  node <skill-dir>/scripts/vectorize.ts --all      # context + code (DEFAULT)\n  node <skill-dir>/scripts/vectorize.ts --code     # code store only\n\nwhere <skill-dir> is skills/vectorize-context (global or project-local .opencode/skills/vectorize-context).\n\nIndexing is incremental (mtime-based): re-runs only embed changed files. Deleted files are cleaned from the store automatically.\n\nThe vectorize hook (plugins/hooks/vectorize-hook.ts) keeps both stores fresh as files change — it spawns sync-hook.ts as a child process (10s poll, maintenance mode; the plugin process never loads native modules). The system.transform hook injects <Relevant_Context> (docs) and <Relevant_Code> (source) blocks into complex prompts via a child-process query. Manual querying:\n  node <skill-dir>/scripts/query.ts \"question\"\n  node <skill-dir>/scripts/query.ts --code \"question\"\n\nStats: node <skill-dir>/scripts/vectorize.ts prints scanned/indexed/skipped/chunks/elapsed per store.\n\n## Default scope\n\nRun `--all` (context + code). Do not ask a scope question. Only use `--code` when the user\nexplicitly asks for the code store alone, and `--context` when they ask for context only."
    }
  ],
  "tools": [
    "bash",
    "runtime"
  ],
  "relatedSkills": [
    "vectorize-context",
    "remember"
  ]
}

export default spec
