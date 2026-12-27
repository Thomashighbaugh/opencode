/**
 * vectorize.ts - context/code vectorization hook (a USER hook, not part of the
 * hooks plugin).
 *
 * Lives in the user hooks directory and is loaded by the hooks plugin's
 * dispatcher. Two jobs, both local (no provider request is ever made here):
 *
 *   1. Indexer - keeps the per-project vector stores (context.db, code.db)
 *      fresh as files change. Spawns sync-hook.ts as a short-lived child; it
 *      never imports veclib or any native module into the plugin process (that
 *      import froze the machine once - see the regression guards in
 *      skills/vectorize-context/tests/cli.test.ts).
 *   2. Query injection - on experimental.chat.system.transform, injects
 *      <Relevant_Context>/<Relevant_Code>/<Relevant_Graph> from the per-project
 *      stores via a long-lived query-hook.ts child (VECLIB_SERVER=1).
 *
 * Dependency default: if the vectorize-context scripts are absent, every part
 * of this hook quietly disables - the same graceful default the plugin had.
 */
import { spawn } from "child_process"
import { existsSync } from "fs"
import { homedir } from "os"
import { join, relative, extname, sep } from "path"

// Explicit .ts extension: hook modules are imported at runtime by absolute
// path, so under Node (tests) they resolve natively, without a bundler. Bun
// accepts it too. See hooks/README.md.
import { resolveRuntime } from "../plugins/hooks/runtime.ts"
import type { ChildRegistry } from "../plugins/hooks/child-registry"
import type { HookSystem } from "../plugins/hooks/hook-system"

/**
 * Resolve a vectorize-context script. Project-local first (the historical
 * path), then the project's .opencode/skills, then this user's global skills.
 * When the dependency is absent everywhere the last candidate is returned and
 * the existsSync gates downstream disable the hook, exactly as before -
 * generalized so a project without a local copy still uses the user-scoped
 * skill when it is present.
 */
function skillScript(directory: string, script: string): string {
  const candidates = [
    join(directory, "skills", "vectorize-context", "scripts", script),
    join(directory, ".opencode", "skills", "vectorize-context", "scripts", script),
    join(homedir(), ".config", "opencode", "skills", "vectorize-context", "scripts", script),
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[candidates.length - 1]
}

// ── Indexer ──────────────────────────────────────────────────────────────────

export interface VectorizeHandle {
  /** Feed a file change. Safe to call on every event; most calls are ignored. */
  notifyFileChanged(absPath: string): void
  /** Sync now if anything is pending, bypassing the debounce. */
  flush(): void
  /** Last sync outcome, for diagnostics. */
  stats(): { running: boolean; pending: number; lastRunAt: number; lastResult: string; spawns: number; skipped: number }
  /** Stop the debounce timer. The registry reaps the child itself. */
  dispose(): void
}

const DEBOUNCE_MS = 2_000
const CHILD_TIMEOUT_MS = 90_000 // hard kill after 90s
const FIRST_SYNC_DELAY_MS = 3_000 // after plugin start, once, to catch startup drift

/** Must match veclib.mjs CODE_EXTENSIONS. */
const CODE_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".cts", ".mts",
  ".py", ".go", ".rs", ".java", ".kt", ".kts", ".c", ".h", ".cpp", ".hpp", ".cc",
  ".cs", ".rb", ".php", ".swift", ".scala", ".sh", ".bash", ".zsh", ".sql",
  ".vue", ".svelte", ".css", ".scss", ".html", ".json", ".yaml", ".yml", ".toml",
  ".proto", ".graphql", ".lua", ".r", ".dart", ".zig", ".ex", ".exs", ".tf",
])

/** Must match veclib.mjs CODE_SKIP_DIRS. */
const CODE_SKIP_DIRS = new Set([
  "node_modules", "dist", "build", "out", "target", "coverage", "venv", "vendor", "tmp", "Pods",
])

function setupVectorizeHook(directory: string, registry: ChildRegistry): VectorizeHandle {
  const syncScript = skillScript(directory, "sync-hook.ts")

  const projectRoot = directory

  let childRunning = false
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let startupTimer: ReturnType<typeof setTimeout> | null = null
  let disposed = false
  let pending = 0           // indexable changes seen since the last sync
  let skipped = 0           // changes ignored by the filter
  let lastRunAt = 0
  let lastResult = "none"
  let spawns = 0

  // The context store's scan roots, from veclib's collectScopedFiles():
  // .opencode/context/** + .opencode/rules/** + .opencode/docs/** + AGENTS.md
  const scopedDirs = [
    join(directory, ".opencode", "context"),
    join(directory, ".opencode", "rules"),
    join(directory, ".opencode", "docs"),
  ]
  const agentsFile = join(directory, "AGENTS.md")

  /**
   * Does this path belong to a store we maintain?
   * Mirrors veclib: the context store takes .md under those three scoped dirs
   * (plus AGENTS.md); the code store takes CODE_EXTENSIONS under the project
   * root, skipping dot dirs (except .opencode), CODE_SKIP_DIRS, and
   * .opencode/{state,cache}. A change to node_modules/ or .opencode/state/
   * therefore wakes nothing, which is the point.
   */
  function isIndexable(absPath: string): boolean {
    if (!absPath) return false
    const rel = relative(projectRoot, absPath)
    if (!rel || rel.startsWith("..")) return false // outside the project

    // --- context store ---
    if (extname(rel) === ".md") {
      if (absPath === agentsFile) return true
      return scopedDirs.some((d) => absPath === d || absPath.startsWith(d + sep))
    }

    // --- code store ---
    if (!CODE_EXTENSIONS.has(extname(rel))) return false
    const parts = rel.split(sep)
    if (parts[0] === ".opencode" && (parts[1] === "state" || parts[1] === "cache")) return false
    for (const p of parts.slice(0, -1)) {
      if (CODE_SKIP_DIRS.has(p)) return false
      if (p.startsWith(".") && p !== ".opencode") return false
    }
    return true
  }

  const checkAndSync = (): void => {
    if (disposed || childRunning) return
    if (!existsSync(syncScript)) return
    // Nothing changed since the last sync - do not spend a child on it.
    if (pending === 0) return

    const changed = pending
    pending = 0
    childRunning = true
    spawns++
    lastRunAt = Date.now()

    let stderr = ""
    let child
    try {
      // Interpreter comes from PATH, not process.execPath - the OpenCode host
      // is a Bun-compiled binary that cannot run a script passed as argv[1].
      const rt = resolveRuntime()
      child = spawn(rt.cmd, [...rt.args, syncScript], {
        env: { ...process.env, OPCODE_DIR: directory },
        stdio: ["ignore", "pipe", "pipe"],
      })
    } catch (err) {
      childRunning = false
      lastResult = `spawn failed: ${err instanceof Error ? err.message : err}`
      return
    }
    // Registered so a crash, a plugin reload, or an over-age child can never
    // leave this process on the machine.
    registry.register(child, "vectorize-sync", CHILD_TIMEOUT_MS + 30_000)

    child.stderr?.on("data", (d: Buffer) => {
      if (stderr.length < 4000) stderr += d.toString()
    })

    const killTimer = setTimeout(() => {
      try { child.kill("SIGKILL") } catch { /* already gone */ }
    }, CHILD_TIMEOUT_MS)
    killTimer.unref?.()

    child.on("close", (code) => {
      clearTimeout(killTimer)
      childRunning = false
      const summary = stderr.split("\n").filter((l) => l.includes("[sync-hook]")).slice(-2).join(" | ")
      lastResult = summary || `exit ${code}`
      if (/fatal/i.test(stderr)) {
        console.error(`[vectorize] sync error:\n${stderr.slice(0, 500)}`)
      }
      // More changes arrived while we were syncing - go again after the
      // debounce, otherwise those changes sit unindexed until the next edit.
      if (pending > 0 && !disposed) schedule()
    })

    child.on("error", (err) => {
      clearTimeout(killTimer)
      childRunning = false
      lastResult = `error: ${err.message}`
    })
  }

  const schedule = (): void => {
    if (disposed) return
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      checkAndSync()
    }, DEBOUNCE_MS)
    debounceTimer.unref?.()
  }

  // One startup sync to catch drift accumulated while the plugin was down.
  // Bypasses the "pending" gate because we have no event to count from.
  startupTimer = setTimeout(() => {
    startupTimer = null
    if (disposed || childRunning) return
    if (!existsSync(syncScript)) return
    pending = 1
    checkAndSync()
  }, FIRST_SYNC_DELAY_MS)
  startupTimer.unref?.()

  return {
    notifyFileChanged(absPath: string) {
      if (disposed) return
      if (!isIndexable(absPath)) { skipped++; return }
      pending++
      schedule()
    },
    flush() {
      if (disposed || childRunning || pending === 0) return
      if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
      checkAndSync()
    },
    stats() {
      return { running: childRunning, pending, lastRunAt, lastResult, spawns, skipped }
    },
    dispose() {
      disposed = true
      if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
      if (startupTimer) { clearTimeout(startupTimer); startupTimer = null }
    },
  }
}

// ── Registration ────────────────────────────────────────────────────────────

export function register(system: HookSystem): void {
  const directory = system.directory
  const childRegistry = system.childRegistry
  const vectorize = setupVectorizeHook(directory, childRegistry)

  system.on("file.edited", (event: any) => {
    // Event-driven index sync. The hook filters this down to files the stores
    // actually index and debounces bursts, so a 50-file edit produces one sync
    // child rather than 50.
    try { vectorize.notifyFileChanged(event?.properties?.file) } catch { /* never block a turn */ }
  })
  system.on("file.watcher.updated", (event: any) => {
    try { vectorize.notifyFileChanged(event?.properties?.file) } catch { /* never block a turn */ }
  })

  // ── Warm vector-query child ─────────────────────────────────────────
  // A cold spawn costs ~9.4s of ONNX model load and used to land on the
  // inference path every gated turn; one long-lived child per directory pays it
  // once per session. Timeouts are hard guarantees: retrieval never blocks a
  // turn past VECTOR_QUERY_TIMEOUT_MS and degrades to no injection.
  const VECTOR_QUERY_TIMEOUT_MS = 4_000
  const VECTOR_FIRST_QUERY_TIMEOUT_MS = 12_000 // generous first turn; model load happens before this clock starts
  const VECTOR_RERANK_CANDIDATES = "8"

  type VectorResponse = { context: any[]; code: any[]; graph: any[] }
  let vectorProc: ReturnType<typeof spawn> | null = null
  let vectorReady: Promise<void> | null = null
  let vectorMarkReady: (() => void) | null = null
  let vectorBuf = ""
  let vectorNextId = 1
  const vectorPending = new Map<number, (msg: any) => void>()

  const vectorScriptPath = skillScript(directory, "query-hook.ts")

  // Captured in chat.message, consumed by the transform hook for injection.
  // The transform hook cannot read the user's message directly (it only sees
  // sessionID + model), so we bridge via this map. Cleared after each use.
  const latestUserPromptBySession = new Map<string, string>()

  system.on("session.created", () => {
    // Warm the query child at session start, fire-and-forget: model load
    // happens while the user reads, so the first query's budget covers
    // inference only. A failure must not delay session start.
    try {
      setTimeout(() => { try { ensureVectorChild() } catch { /* retried on demand */ } }, 0)
    } catch { /* best effort */ }
  })

  function ensureVectorChild(): boolean {
    if (vectorProc && !vectorProc.killed) return true
    if (!existsSync(vectorScriptPath)) return false
    try {
      // Interpreter comes from PATH, not process.execPath - the OpenCode host
      // is a Bun-compiled binary that cannot run a script passed as argv[1].
      const rt = resolveRuntime()
      vectorProc = spawn(rt.cmd, [...rt.args, vectorScriptPath], {
        env: {
          ...process.env,
          VECLIB_SERVER: "1",
          VECLIB_RERANK_CANDIDATES: VECTOR_RERANK_CANDIDATES,
          OPCODE_DIR: directory,
        },
        stdio: ["pipe", "pipe", "pipe"],
      })
    } catch {
      vectorProc = null
      return false
    }

    // Registered for GC: this child holds an ONNX model and a SQLite handle and
    // is otherwise immortal - a plugin reload or an abnormal parent exit would
    // strand it. The max age is generous (it is designed to be long-lived) but
    // finite, so a wedged child is eventually reaped.
    childRegistry.register(vectorProc, "vector-query-server", 60 * 60 * 1000)

    vectorBuf = ""
    vectorPending.clear()
    vectorReady = new Promise<void>((resolve) => { vectorMarkReady = resolve })
    const markReady = vectorMarkReady

    vectorProc.stdout?.on("data", (d: Buffer) => {
      vectorBuf += d.toString()
      let i: number
      while ((i = vectorBuf.indexOf("\n")) >= 0) {
        const line = vectorBuf.slice(0, i).trim()
        vectorBuf = vectorBuf.slice(i + 1)
        if (!line) continue
        let msg: any
        try { msg = JSON.parse(line) } catch { continue }
        if (msg?.ready) { markReady?.(); continue }
        const resolve = vectorPending.get(msg?.id)
        if (resolve) { vectorPending.delete(msg.id); resolve(msg) }
      }
    })

    // Never let the child's stderr flood the TUI; surface only the first line.
    let stderrHead = ""
    vectorProc.stderr?.on("data", (d: Buffer) => {
      if (stderrHead.length > 400) return
      stderrHead += d.toString().slice(0, 400)
    })
    vectorProc.on("error", () => { vectorProc = null })
    vectorProc.on("close", () => {
      const err = stderrHead.split("\n")[0]
      if (err) console.error(`[vector-query] child exited: ${err}`)
      // Reject anything still in flight so callers don't hang on a dead child.
      for (const resolve of vectorPending.values()) resolve({ context: [], code: [], graph: [] })
      vectorPending.clear()
      vectorProc = null
      vectorMarkReady?.()
    })

    return true
  }

  async function queryVectorStore(queryText: string, firstQuery: boolean): Promise<VectorResponse> {
    const empty: VectorResponse = { context: [], code: [], graph: [] }
    if (!ensureVectorChild()) return empty
    const child = vectorProc
    if (!child?.stdin) return empty

    // Two separate budgets: readiness covers model load on its own generous
    // clock (it runs in the background), and the query budget starts only once
    // the child can answer, so loading is never charged to the user's turn.
    const CHILD_READY_TIMEOUT_MS = 30_000
    if (vectorReady) {
      await Promise.race([vectorReady, new Promise((r) => setTimeout(r, CHILD_READY_TIMEOUT_MS))])
    }
    if (!vectorProc || vectorProc.killed) return empty

    const budget = firstQuery ? VECTOR_FIRST_QUERY_TIMEOUT_MS : VECTOR_QUERY_TIMEOUT_MS
    const deadline = Date.now() + budget

    const id = vectorNextId++
    const response = await new Promise<any>((resolve) => {
      let settled = false
      const finish = (msg: any) => {
        if (settled) return
        settled = true
        vectorPending.delete(id)
        resolve(msg)
      }
      vectorPending.set(id, finish)
      const timer = setTimeout(() => finish({ context: [], code: [], graph: [] }), Math.max(0, deadline - Date.now()))
      timer.unref?.()
      try {
        child.stdin!.write(JSON.stringify({ id, query: queryText }) + "\n", (err) => {
          if (err) { clearTimeout(timer); finish({ context: [], code: [], graph: [] }) }
        })
      } catch {
        clearTimeout(timer)
        finish({ context: [], code: [], graph: [] })
      }
    })

    // graph is passed through, not dropped: the child computes structural
    // recall in the same round-trip, and discarding it here is exactly how the
    // graph ended up unused by context gathering.
    return {
      context: response?.context || [],
      code: response?.code || [],
      graph: response?.graph || [],
    }
  }

  // Token budget for injected <Relevant_Context> blocks (local retrieval only)
  const CONTEXT_TOKEN_BUDGET = 1000
  // Token budget for injected <Relevant_Code> blocks (local retrieval only)
  const CODE_TOKEN_BUDGET = 800
  // Token budget for injected <Relevant_Graph> blocks. Small on purpose: the
  // block carries node ids, titles, and edge types - not content - so its
  // whole value is in being present, not in being long.
  const GRAPH_TOKEN_BUDGET = 300

  // Truncate context to fit within a token budget
  function truncateToTokens(text: string, maxTokens: number): string {
    const maxChars = maxTokens * 4
    if (text.length <= maxChars) return text
    return text.substring(0, maxChars) + "\n[...truncated]"
  }

  system.hook("chat.message", async (input: any) => {
    // Capture the latest user prompt for vector-search injection.
    try {
      const sessionId = input.sessionID
      const msg = (input as any)?.message
      if (msg && (msg.role === "user" || typeof msg.content === "string")) {
        const content = msg.content
        const text = typeof content === "string"
          ? content
          : Array.isArray(content)
            ? content.map((p: any) => p?.text || "").filter(Boolean).join(" ").trim()
            : ""
        if (text.length > 0) latestUserPromptBySession.set(sessionId, text.slice(0, 2000))
      }
    } catch { /* best effort */ }
  })

  // Gate for Tier 2 context injection. This is a COST gate, not a quality gate:
  // retrieval costs ~2-3s of wall clock and up to 1800 injected tokens, so it
  // should fire on prompts that plausibly need project knowledge and stay quiet
  // on the rest. The failure/negation and question-word families are included
  // explicitly because the first pass at this was a 28-word list that missed
  // ordinary failure phrasing ("auth keeps failing") while matching trivial
  // ones ("how does this work").
  const COMPLEXITY_KEYWORDS = new Set([
    // task verbs
    'refactor', 'debug', 'fix', 'implement', 'build', 'create', 'optimize',
    'plan', 'decompose', 'analyze', 'overhaul', 'review', 'test', 'trace',
    'migrate', 'upgrade', 'rewrite', 'port', 'benchmark', 'profile',
    // design nouns
    'architecture', 'design', 'modular', 'pattern', 'convention', 'dependency',
    'integration', 'security', 'performance', 'schema', 'contract', 'api',
    // failure / problem phrasing (the gap in the original list)
    'fail', 'failing', 'fails', 'error', 'broken', 'breaks', 'bug', 'issue',
    'wrong', 'crash', 'hang', 'stuck', 'regression', 'unexpected', 'silent',
    'not working', "doesn't", 'isn\'t', 'cannot', 'can\'t', 'wont',
    'why', 'how come', 'root cause', 'diagnose', 'mismatch', 'leak', 'race',
    // question + explanation words
    'why', 'how', 'where', 'which', 'what', 'explain', 'understand', 'compare',
    'difference', 'walk me through',
    // system nouns that imply project context
    'hook', 'plugin', 'agent', 'subagent', 'tool', 'cache', 'context',
    'config', 'rule', 'skill', 'hub', 'state', 'session', 'vector', 'embedding',
  ])

  // A prompt shorter than this is a command or a confirmation, never a
  // project-knowledge question. Cheap floor, checked before the word list.
  const MIN_INJECTION_PROMPT_CHARS = 12

  function shouldInjectContext(prompt: string): boolean {
    if (!prompt || prompt.length < MIN_INJECTION_PROMPT_CHARS) return false
    const lower = prompt.toLowerCase()
    for (const kw of COMPLEXITY_KEYWORDS) {
      if (lower.includes(kw)) return true
    }
    return false
  }

  system.hook("experimental.chat.system.transform", async (input: any, output: any) => {
    const sessionId = input.sessionID
    if (!sessionId) return

    // ── Vector-search-based context + code injection ────────────────
    // Injects <Relevant_Context> + <Relevant_Code> from the per-project stores.
    // Runs in a child process so native deps never load here; local only, no
    // provider requests; cached per session (5 min). The child is long-lived
    // (VECLIB_SERVER=1) because a cold spawn costs ~9.4s of ONNX model load.
    try {
      const contextDir = join(directory, ".opencode", "context")
      if (!existsSync(contextDir)) return

      // Use the user's latest actual prompt as the search query.
      const queryText = latestUserPromptBySession.get(sessionId) || ""

      // Clear the stored prompt on EVERY path out of this block, not just the
      // happy path: a prompt that fails the gate must not become the query for
      // some later, unrelated turn - stale-query injection.
      try {
        if (queryText.length < 10) return
        if (!shouldInjectContext(queryText)) return
        if (!existsSync(vectorScriptPath)) return

        const wasCold = !vectorProc
        const sessionCache = system.cache.get("session")

        const ctxCacheKey = system.cache.key("ctx-search", queryText)
        const cachedCtx = sessionCache.get<string>(ctxCacheKey)
        let ctxRelevant: string[] | null = cachedCtx ? JSON.parse(cachedCtx) : null

        const codeCacheKey = system.cache.key("code-search", queryText)
        const cachedCode = sessionCache.get<string>(codeCacheKey)
        let codeRelevant: string[] | null = cachedCode ? JSON.parse(cachedCode) : null

        // Structural recall - which rules/skills/concepts the graph says are
        // related. Pure SQL in the child, so it is nearly free, and it carries
        // information the two vector stores structurally cannot: the edges.
        const graphCacheKey = system.cache.key("graph-search", queryText)
        const cachedGraph = sessionCache.get<string>(graphCacheKey)
        let graphRelevant: string[] | null = cachedGraph ? JSON.parse(cachedGraph) : null

        // Only talk to the child if at least one block isn't cached
        if (ctxRelevant === null || codeRelevant === null || graphRelevant === null) {
          const results = await queryVectorStore(queryText, wasCold)

          if (ctxRelevant === null) {
            ctxRelevant = results.context
              .map((r: any) => `**${r.file}**\n${r.content || ""}`)
              .slice(0, 5)
          }

          if (codeRelevant === null) {
            codeRelevant = results.code
              .map((r: any) => `**${r.file}${r.heading ? " - " + r.heading : ""}**\n${r.content || ""}`)
              .slice(0, 4)
          }

          if (graphRelevant === null) {
            graphRelevant = (results.graph || [])
              .map((r: any) => `**${r.type}:${r.id}**${r.via ? ` - via ${r.via}` : ""}\n${r.title || ""}${r.path ? `\npath: ${r.path}` : ""}`)
              .slice(0, 4)
          }

          // Cache BOTH outcomes, including empty ones. A store that returns
          // nothing for a query is a stable fact about that query, and leaving
          // it uncached meant every repeat of the same prompt re-paid the full
          // query cost forever. Empties get a short TTL so a newly-indexed file
          // can still surface.
          sessionCache.set(ctxCacheKey, JSON.stringify(ctxRelevant), ctxRelevant.length > 0 ? 300_000 : 60_000)
          sessionCache.set(codeCacheKey, JSON.stringify(codeRelevant), codeRelevant.length > 0 ? 300_000 : 60_000)
          sessionCache.set(graphCacheKey, JSON.stringify(graphRelevant), graphRelevant.length > 0 ? 300_000 : 60_000)
        }

        if (ctxRelevant && ctxRelevant.length > 0) {
          const ctxBlock = `<Relevant_Context>\n${ctxRelevant.join("\n\n---\n\n")}\n</Relevant_Context>`
          output.system.push(truncateToTokens(ctxBlock, CONTEXT_TOKEN_BUDGET))
        }

        if (codeRelevant && codeRelevant.length > 0) {
          const codeBlock = `<Relevant_Code>\n${codeRelevant.join("\n\n---\n\n")}\n</Relevant_Code>`
          output.system.push(truncateToTokens(codeBlock, CODE_TOKEN_BUDGET))
        }

        // Structural knowledge, kept deliberately small: these are node ids and
        // edge types, not prose, so a few lines carry the whole point (which
        // rule/skill governs this) without spending the context budget that the
        // content blocks use.
        if (graphRelevant && graphRelevant.length > 0) {
          const graphBlock = `<Relevant_Graph>\n${graphRelevant.join("\n")}\n</Relevant_Graph>`
          output.system.push(truncateToTokens(graphBlock, GRAPH_TOKEN_BUDGET))
        }
      } finally {
        // Unconditional: no exit path leaves a stale prompt behind.
        latestUserPromptBySession.delete(sessionId)
      }
    } catch { /* retrieval never breaks a turn */ }
  })

  // Diagnostics fields the plugin used to report for this hook.
  system.diagnostics("vectorize", () => vectorize.stats())
  system.diagnostics("embedder", () => {
    try {
      // Read from the two small model modules rather than the vector library:
      // importing that would pull better-sqlite3 into the plugin process.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const emb = require(skillScript(directory, "embedder.ts"))
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const rt = require(skillScript(directory, "onnx-runtime.ts"))
      return {
        ...emb.embedderInfo(),
        rerankerCached: rt.isCached(rt.REQUIRED_MODELS.reranker),
        classifierCached: rt.isCached(rt.REQUIRED_MODELS.classifier),
      }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  })
}
