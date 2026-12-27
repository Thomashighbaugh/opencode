import { z } from "zod/v4"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"
import { pathToFileURL } from "url"
import type { ToolDefinition } from "./types"

// Resolve the graph-context library: prefer a project-local copy (provisioned
// into .opencode/skills/), fall back to the global config install.
const PROJECT_REL = path.join(".opencode", "skills", "graph-context", "scripts", "graphlib.ts")
const GLOBAL_REL = path.join(".config", "opencode", "skills", "graph-context", "scripts", "graphlib.ts")
const HUB_REL = path.join("plugins", "hubs", "data", "skills", "graph-context", "scripts", "graphlib.ts")

function resolveGraphlib(projectRoot: string): string | null {
  const candidates = [
    path.join(projectRoot, PROJECT_REL),
    path.join(projectRoot, HUB_REL),
    path.join(os.homedir(), GLOBAL_REL),
    path.join(os.homedir(), ".config", "opencode", HUB_REL),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let libCache: any = null

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function loadGraphlib(projectRoot: string): Promise<any> {
  const libPath = resolveGraphlib(projectRoot)
  if (!libPath) throw new Error("graph-context library not found (project .opencode/skills/ or global config)")
  if (!libCache) libCache = await import(pathToFileURL(libPath).href)
  return libCache
}

const input = z.object({
  action: z.string().describe("Operation: query | neighbors | impact | path | build | stats | node"),
  query: z.string().optional().describe("Search text (for action=query)"),
  id: z
    .string()
    .optional()
    .describe("Node id, e.g. 'rule:context-strategy' or 'skill:graph-context' (for neighbors/impact/node)"),
  to: z.string().optional().describe("Destination node id (for action=path)"),
  depth: z.number().optional().describe("Traversal depth, default 2 (for neighbors/query)"),
  topK: z.number().optional().describe("Max results, default 8 (for query)"),
  dir: z.string().optional().describe("Project root or .opencode directory (defaults to session directory)"),
})

/** V2 tool results carry `{ content }`; this tool's payloads are JSON. */
const json = (value: unknown, replacer?: (key: string, value: unknown) => unknown, space?: string | number) => ({
  content: JSON.stringify(value, replacer, space),
})

export default {
  name: "graphQuery",
  description:
    "Per-project knowledge graph — hybrid retrieval (vector recall → graph refine) plus structural navigation. Actions: query (hybrid search), neighbors (traverse edges), impact (what depends on a node), path (shortest connection), build (backfill from wiki+rules+learnings+registry; also indexes the code store via the bundled vectorize), stats, node.",
  input,
  async execute(args, context) {
    const dir = args.dir || context?.directory || process.cwd()
    try {
      const g = await loadGraphlib(dir)
      switch (args.action) {
        case "query": {
          if (!args.query?.trim()) return json({ ok: false, error: "query is required" })
          const results = await g.queryHybrid(dir, args.query, args.topK || 8, { depth: args.depth })
          return json({ ok: true, action: "query", query: args.query, results })
        }
        case "build": {
          const wiki = await g.backfillFromWiki(dir)
          const registry = await g.backfillFromRegistry(dir)
          const decisions = g.backfillFromDecisions ? await g.backfillFromDecisions(dir) : { skipped: "unavailable" }
          // Code layer: the vectorize code indexing is bundled into build,
          // so code.db is populated (if missing) before backfill reads it.
          if (typeof g.ensureCodeIndexed === "function") await g.ensureCodeIndexed(dir)
          const code = g.backfillFromCode ? await g.backfillFromCode(dir) : { skipped: "unavailable" }
          return json({ ok: true, action: "build", wiki, registry, decisions, code, stats: g.getGraphStats(dir) })
        }
        case "neighbors": {
          if (!args.id) return json({ ok: false, error: "id is required" })
          return json({ ok: true, action: "neighbors", id: args.id, neighbors: g.getNeighbors(dir, args.id, args.depth || 2) })
        }
        case "impact": {
          if (!args.id) return json({ ok: false, error: "id is required" })
          return json({ ok: true, action: "impact", id: args.id, impact: g.getImpact(dir, args.id) })
        }
        case "path": {
          if (!args.id || !args.to) return json({ ok: false, error: "id and to are required" })
          return json({ ok: true, action: "path", from: args.id, to: args.to, path: g.getPath(dir, args.id, args.to) })
        }
        case "node": {
          if (!args.id) return json({ ok: false, error: "id is required" })
          return json({ ok: true, action: "node", node: g.getNode(dir, args.id) })
        }
        case "stats": {
          return json({ ok: true, action: "stats", stats: g.getGraphStats(dir) })
        }
        default:
          return json({ ok: false, error: `unknown action: ${args.action}` })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return json({ ok: false, error: msg })
    }
  },
} satisfies ToolDefinition<z.infer<typeof input>>
