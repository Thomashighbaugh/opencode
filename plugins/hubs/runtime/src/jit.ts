// jit.ts: just-in-time memory, read side of the hubs memory system.
//
// Start-time recall answers "what do I know about this task". This answers
// "what do I know about the file or the error in front of me right now", and
// appends it to that tool's result so the model reads it on the same step.
//
//   read / edit-family tool on a project path  memories whose memory_files
//                                              entry covers the path
//   shell output with a failure line           recall on that line, gotcha only
//
// Reads only: memory.db is never written here. Each memory is shown at most
// once per session, and one injection holds at most 3 memories and 1600
// characters. HUBS_JIT_MEMORY=false turns it off.

import * as path from "node:path"

import type { MemoryService } from "./memory.ts"

export type JitMemory = { id: number; category: string; content: string; score?: number }

export interface JitDeps {
  byPath(rel: string): Promise<JitMemory[]>
  bySaw(saw: string): Promise<JitMemory[]>
}

export const JIT_MAX_ITEMS = 3
export const JIT_MAX_CHARS = 1600
const ITEM_CHARS = 300

const PATH_TOOLS = new Set(["read", "edit", "write", "regex-edit", "json-edit", "yaml-edit", "conf-edit", "multi-edit"])
const SHELL_TOOLS = new Set(["bash", "shell"])

// A line that reports a failure: compiler/test-runner prefixes, a FooError at
// line start, or "error ...:" (error TS2345:, error[E0382]:). Deliberately
// conservative: it misses some failures rather than firing on every grep that
// prints the word "error".
const ERROR_LINE = /^(?:error\b|fatal\b|\(fail\)|FAIL\b|Traceback\b|[A-Z][A-Za-z]*Error\b|[×✗])|\berror\b[^:\n]{0,20}:/i

export function jitEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return String(env.HUBS_JIT_MEMORY ?? "true").toLowerCase() !== "false"
}

/** Glob matching for memory_files: `*` within a segment, `**` across segments, `?` one char. */
export function globToRegExp(pattern: string): RegExp {
  const p = pattern.replace(/^\.\//, "").replace(/\/+$/, "")
  let out = ""
  for (let i = 0; i < p.length; i++) {
    const ch = p[i]
    if (ch === "\\" && i + 1 < p.length) {
      out += `\\${p[++i]}`
    } else if (ch === "*" && p[i + 1] === "*") {
      const slashAfter = p[i + 2] === "/"
      out += slashAfter ? "(?:.*/)?" : ".*"
      i += slashAfter ? 2 : 1
    } else if (ch === "*") {
      out += "[^/]*"
    } else if (ch === "?") {
      out += "[^/]"
    } else {
      out += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&")
    }
  }
  return new RegExp(`^${out}$`)
}

/** True when a memory_files path (exact or glob) covers the project-relative path. */
export function covers(pattern: string, rel: string): boolean {
  const p = String(pattern ?? "").trim().replace(/^\.\//, "")
  const r = String(rel ?? "").trim().replace(/^\.\//, "")
  if (!p || !r) return false
  if (!p.includes("*") && !p.includes("?")) return p === r || r.startsWith(p.endsWith("/") ? p : `${p}/`)
  try {
    return globToRegExp(p).test(r)
  } catch {
    return false
  }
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

/** First line of a shell result that reports a failure, or null. */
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

/** Production lookups over MemoryService. */
export function runtimeJitDeps(memory: MemoryService, root: string): JitDeps {
  const shape = (m: any): JitMemory => ({
    id: Number(m.id),
    category: String(m.category),
    content: String(m.content),
    ...(typeof m.score === "number" ? { score: m.score } : {}),
  })
  return {
    async byPath(rel) {
      return memory.memoriesForFile(rel, covers).map(shape)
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
