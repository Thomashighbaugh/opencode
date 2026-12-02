// edit-memory.ts: write a memory when an edit lands (hubs memory system, write side).
//
// No model call. The note is derived from the edit's own payload: the
// identifiers the edit added and removed, taken from oldString/newString (or
// the written content). That is mechanical, reviewable, and enough for JIT
// recall to say "this file was edited; these names came and went".
//
// One memory per file per session: a later edit of the same file replaces the
// earlier note, so memory.db does not fill with one row per keystroke. The
// embedding comes from MemoryService.learn, which uses the local ONNX embedder
// (skills/vectorize-context) - no remote inference.
//
// HUBS_EDIT_MEMORY=false turns it off.

import * as path from "node:path"

import type { MemoryService } from "./memory.ts"

export const EDIT_MEMORY_TOOLS: ReadonlySet<string> = new Set([
  "edit",
  "write",
  "regex-edit",
  "json-edit",
  "yaml-edit",
  "conf-edit",
  "multi-edit",
])

const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", "result", "target", ".direnv", ".venv", "__pycache__"])

// Prose edits are not worth a memory: a note about which English words a
// markdown edit introduced is noise, and it crowds the injection slot.
const CODE_EXT: ReadonlySet<string> = new Set([
  "ts", "tsx", "js", "jsx", "mjs", "cjs", "py", "rs", "go", "java", "kt", "rb", "php",
  "c", "cc", "cpp", "h", "hpp", "cs", "swift", "sh", "bash", "zsh", "lua", "sql",
  "json", "jsonc", "yaml", "yml", "toml", "ini", "nix", "css", "scss", "html", "vue", "svelte",
])

// Identifiers worth naming: long enough to carry meaning, not language noise.
const IDENTIFIER = /[A-Za-z_$][A-Za-z0-9_$]{2,}/g
const NOISE: ReadonlySet<string> = new Set([
  "const", "let", "var", "function", "return", "import", "export", "default", "from", "require",
  "class", "interface", "type", "enum", "extends", "implements", "public", "private", "protected",
  "static", "async", "await", "true", "false", "null", "undefined", "this", "new", "throw",
  "try", "catch", "finally", "while", "for", "else", "switch", "case", "break", "continue",
  "string", "number", "boolean", "object", "any", "void", "stringify", "parse", "length",
])

// Common English words that are also valid identifier syntax. Without this,
// "added and are about" reads as code.
const ENGLISH: ReadonlySet<string> = new Set([
  "the", "and", "are", "was", "were", "for", "not", "but", "you", "your", "with", "from", "that",
  "this", "these", "those", "about", "into", "over", "under", "when", "then", "than", "there",
  "their", "they", "them", "have", "has", "had", "does", "did", "will", "would", "should",
  "could", "can", "may", "might", "must", "all", "any", "some", "one", "two", "three", "new",
  "old", "out", "get", "use", "used", "using", "add", "added", "fix", "fixed", "run", "ran",
  "see", "set", "put", "now", "only", "also", "just", "like", "more", "most", "less", "each",
  "every", "same", "other", "such", "very", "here", "where", "what", "which", "who", "why",
  "how", "its", "our", "his", "her", "per", "via", "yes", "yet", "still", "even", "both",
])

export function editMemoryEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return String(env.HUBS_EDIT_MEMORY ?? "true").toLowerCase() !== "false"
}

/** Project-relative path or glob of an edit, or null when absent, escaping, or not worth noting. */
export function editTarget(root: string, input: any): string | null {
  const raw = [input?.path, input?.filePath, input?.file, input?.glob].find((v) => typeof v === "string" && v.trim())
  if (typeof raw !== "string") return null
  const rel = raw.includes("*") || raw.includes("?")
    ? raw.replace(/^\.\//, "")
    : path.relative(root, path.resolve(root, raw)).split(path.sep).join("/")
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null
  if (rel.startsWith(".opencode/state")) return null
  if (rel.split("/").some((seg) => SKIP_DIRS.has(seg))) return null
  return rel
}

/** Code-shaped: camelCase, snake_case, SCREAMING_CASE, or anything with a digit or $. Plain English words are skipped. */
function codeShaped(id: string): boolean {
  if (ENGLISH.has(id.toLowerCase())) return false
  if (/^[A-Z][a-z]+$/.test(id)) return false
  return /[a-z][A-Z]/.test(id) || id.includes("_") || id.includes("$") || /\d/.test(id) || /^[a-z]+$/.test(id) || /^[A-Z]+$/.test(id)
}

/** Identifiers present in `after` and not in `before`, and the reverse. Deterministic, capped. */
export function changedIdentifiers(before: string, after: string, cap = 6): { added: string[]; removed: string[] } {
  const ids = (text: string): Set<string> => {
    const out = new Set<string>()
    for (const match of String(text ?? "").match(IDENTIFIER) ?? []) {
      if (match && !NOISE.has(match) && codeShaped(match)) out.add(match)
    }
    return out
  }
  const a = ids(after)
  const b = ids(before)
  const added = [...a].filter((id) => !b.has(id)).sort().slice(0, cap)
  const removed = [...b].filter((id) => !a.has(id)).sort().slice(0, cap)
  return { added, removed }
}

export interface EditNote {
  title: string
  content: string
  files: string[]
  category: "workflow"
  importance: number
}

/** The note for one edit event, or null when there is nothing to say. */
export function editMemory(root: string, event: any): EditNote | null {
  const tool = String(event?.tool ?? "").toLowerCase()
  if (!EDIT_MEMORY_TOOLS.has(tool)) return null
  if (event?.status && event.status !== "completed") return null
  const input = event?.input ?? {}
  const target = editTarget(root, input)
  if (!target) return null

  const before = String(input.oldString ?? input.content_before ?? "")
  const after = String(input.newString ?? input.content ?? input.replacement ?? "")
  const { added, removed } = changedIdentifiers(before, after)
  if (!added.length && !removed.length) return null

  const isGlob = target.includes("*") || target.includes("?")
  const ext = target.split(".").pop()?.toLowerCase() ?? ""
  if (!isGlob && !CODE_EXT.has(ext)) return null

  const parts: string[] = []
  if (added.length) parts.push(`added ${added.join(", ")}`)
  if (removed.length) parts.push(`removed ${removed.join(", ")}`)
  const change = parts.length ? `: ${parts.join("; ")}` : ""
  const content = `Edited ${target} with ${tool}${change}.`.slice(0, 400)

  return {
    title: `Edited ${target}`.slice(0, 120),
    content,
    files: [target],
    category: "workflow",
    importance: 2,
  }
}

/** Per-session, per-target memory id so a repeated identical edit reinforces rather than writes. */
export type EditMemoryState = Map<string, { id: number; content: string }>

export async function recordEditMemory(
  root: string,
  event: any,
  memory: MemoryService,
  state: EditMemoryState,
  sessionID?: string,
): Promise<number | null> {
  const note = editMemory(root, event)
  if (!note) return null
  const key = `${sessionID ?? "session"}:${note.files[0]}`
  const prev = state.get(key)

  if (prev && prev.content === note.content) {
    const again = await memory.learn({ ...note, origin: "agent-observation" })
    state.set(key, { id: again.id, content: note.content })
    return again.id
  }
  // One note per file, not per session: a later edit replaces the earlier note,
  // including notes written before a plugin restart or by another session.
  memory.forgetByTitle(note.title)
  const learned = await memory.learn({ ...note, origin: "agent-observation" })
  state.set(key, { id: learned.id, content: note.content })
  return learned.id
}
