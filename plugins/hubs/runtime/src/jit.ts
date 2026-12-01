/**
 * jit.ts: just-in-time memory injection (agent layers L7).
 *
 * Start-time recall (tools/loop/memory.ts) only catches dead ends that match the
 * task text. This catches the ones tied to the file or error the agent hits
 * mid-task, and appends them to that tool's result so the model reads them on
 * the same step.
 *
 *   read / edit family on a path  memories whose memory_files covers the path,
 *                                 plus memories linked to loop:<slug> nodes that
 *                                 `uses` file:<path> in graph.db
 *   shell output with an error    recall on the first error line, gotchas only
 *
 * Limits: each memory once per session (caller-owned `seen` set), at most 3
 * memories and about 400 tokens per injection. HUBS_JIT_MEMORY=false turns it
 * off. memory.db lives under the project directory, so hits are project-scoped.
 * Reads only; nothing here writes memory.
 */

import * as path from "node:path"

import { inFence } from "../../src/loop.ts"
import { getNeighbors } from "../../data/skills/graph-context/scripts/graphlib.ts"
import type { MemoryService } from "./memory.ts"

export type JitMemory = { id: number; category: string; content: string; score?: number }

export interface JitDeps {
  byPath(rel: string): Promise<JitMemory[]>
  bySaw(saw: string): Promise<JitMemory[]>
}

export const JIT_MAX_ITEMS = 3
export const JIT_MAX_CHARS = 1600
const ITEM_CHARS = 300

const PATH_TOOLS = new Set(["read", "edit", "write", "regex-edit", "json-edit", "yaml-edit", "conf-edit"])
const SHELL_TOOLS = new Set(["bash", "shell"])

/**
 * A line that reports a failure: compiler/test-runner prefixes, a FooError at
 * line start, or "error ...:" (error TS2345:, error[E0382]:). A heuristic; it
 * misses some failures rather than firing on every grep that prints "error".
 */
const ERROR_LINE = /^(?:error\b|fatal\b|\(fail\)|FAIL\b|Traceback\b|[A-Z][A-Za-z]*Error\b|[×✗])|\berror\b[^:\n]{0,20}:/i

export function jitEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return String(env.HUBS_JIT_MEMORY ?? "true").toLowerCase() !== "false"
}

export function textOf(result: any): string {
  if (!result) return ""
  if (typeof result.content === "string") return result.content
  if (Array.isArray(result.content)) {
    return result.content
      .filter((p: any) => p?.type === "text" && typeof p.text === "string")
      .map((p: any) => p.text)
      .join("\n")
  }
  if (typeof result.output === "string") return result.output
  return ""
}

export function appendToResult(result: any, text: string): boolean {
  if (!result || !text) return false
  if (typeof result.content === "string") {
    result.content = `${result.content}\n\n${text}`
    return true
  }
  if (Array.isArray(result.content)) {
    result.content.push({ type: "text", text })
    return true
  }
  if (typeof result.output === "string") {
    result.output = `${result.output}\n\n${text}`
    return true
  }
  return false
}

/** Project-relative path of a tool call's target, or null when absent or outside the project. */
export function targetPath(root: string, input: any): string | null {
  const raw = input?.path ?? input?.filePath ?? input?.file
  if (typeof raw !== "string" || !raw.trim()) return null
  const rel = path.relative(root, path.resolve(root, raw)).split(path.sep).join("/")
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null
  return rel
}

export function sawLine(output: string): string | null {
  for (const raw of String(output ?? "").split("\n")) {
    const line = raw.trim()
    if (line && ERROR_LINE.test(line)) return line.slice(0, 200)
  }
  return null
}

/** The text to append to this tool result, or null. Adds the injected ids to `seen`. */
export async function jitBlock(
  root: string,
  event: any,
  deps: JitDeps,
  seen: Set<number>,
  opts: { minScore?: number } = {},
): Promise<string | null> {
  const tool = String(event?.tool ?? "").toLowerCase()
  let hits: JitMemory[]
  let trigger: string
  if (PATH_TOOLS.has(tool)) {
    const rel = targetPath(root, event?.input)
    if (!rel) return null
    hits = await deps.byPath(rel)
    trigger = `file ${rel}`
  } else if (SHELL_TOOLS.has(tool)) {
    const saw = sawLine(textOf(event?.result))
    if (!saw) return null
    const min = opts.minScore ?? 0.2
    hits = (await deps.bySaw(saw)).filter((h) => h.category === "gotcha" && (h.score ?? 1) >= min)
    trigger = `error "${saw.slice(0, 80)}"`
  } else {
    return null
  }

  const header = `Seen before (memory, matched on ${trigger}):`
  const lines = [header]
  let chars = header.length
  const used: number[] = []
  for (const h of hits) {
    if (used.length >= JIT_MAX_ITEMS) break
    if (seen.has(h.id) || used.includes(h.id)) continue
    const line = `- [${h.category} #${h.id}] ${String(h.content).replace(/\s+/g, " ").slice(0, ITEM_CHARS)}`
    if (chars + line.length + 1 > JIT_MAX_CHARS) break
    lines.push(line)
    chars += line.length + 1
    used.push(h.id)
  }
  if (!used.length) return null
  for (const id of used) seen.add(id)
  return lines.join("\n")
}

/** Production lookups over MemoryService and graph.db. */
export function runtimeJitDeps(memory: MemoryService, root: string): JitDeps {
  const covers = (pattern: string, rel: string): boolean => {
    const p = path.isAbsolute(pattern) ? path.relative(root, pattern).split(path.sep).join("/") : pattern
    return Boolean(p) && inFence(rel, [p])
  }
  const shape = (m: any): JitMemory => ({
    id: Number(m.id),
    category: String(m.category),
    content: String(m.content),
    ...(typeof m.score === "number" ? { score: m.score } : {}),
  })
  return {
    async byPath(rel) {
      const out = new Map<number, JitMemory>()
      for (const m of memory.memoriesForFile(rel, covers)) out.set(Number(m.id), shape(m))
      try {
        const loops = (getNeighbors(root, `file:${rel}`, 1) as any[]).filter((n) => n?.type === "loop")
        for (const n of loops) {
          for (const m of memory.memoriesForNode(String(n.id))) if (!out.has(Number(m.id))) out.set(Number(m.id), shape(m))
        }
      } catch {
        // No graph yet: memory_files alone still answers.
      }
      return [...out.values()]
    },
    async bySaw(saw) {
      try {
        return (await memory.recall({ query: saw, limit: 8, project: null })).map(shape)
      } catch {
        return []
      }
    },
  }
}
