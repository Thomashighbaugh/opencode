/**
 * loop.ts: the per-task loop contract (agent layers L3 and L4).
 *
 * A contract fixes what green means before any code is written, which paths the
 * work may touch, which approaches already failed, and when to stop. Every loop
 * mode reads this one record instead of keeping its own exit rule.
 *
 * Pure apart from loadContract/saveContract, which touch only
 * <root>/.opencode/state/loop/. No OpenCode SDK import (plugins/hubs/AGENTS.md).
 */

import * as fs from "node:fs"
import * as path from "node:path"

export interface GreenCheck {
  /** Shell command. Exit 0 means pass. */
  cmd: string
  /** A pass only counts after this check has been seen failing (a reproducing test). */
  mustFailFirst: boolean
}

/** One failed try, in the article's EXPECTED / SAW shape. */
export interface Attempt {
  expected: string
  saw: string
  at: string
  approach?: string
}

export interface CheckRun {
  cmd: string
  exitCode: number
  at: string
}

export interface ExitRule {
  sameSawLimit: number
  maxAttempts: number
  maxMinutes: number
}

export type Decision = "green" | "continue" | "escalate:same-saw" | "escalate:budget"
export type CheckState = "pass" | "fail" | "unproven" | "not-run"

export interface LoopContract {
  version: 1
  slug: string
  task: string
  green: GreenCheck[]
  fence: string[]
  deadEnds: string[]
  exit: ExitRule
  attempts: Attempt[]
  runs: CheckRun[]
  startedAt: string
  outcome: Decision | null
  /** HEAD when the contract started; the tier gate diffs against it. */
  baseRef: string | null
  verdicts: Verdict[]
  // File hashes frozen when the contract settled green (src/freeze.ts).
  frozen?: Record<string, string>
}

/** An independent review recorded against the contract. */
export interface Verdict {
  by: "verifier"
  pass: boolean
  note?: string
  at: string
}

export const DEFAULT_EXIT: ExitRule = { sameSawLimit: 2, maxAttempts: 6, maxMinutes: 90 }

export function slugify(text: string): string {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)
  return slug || "task"
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of items) {
    const item = raw.trim()
    const key = item.toLowerCase()
    if (!item || seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

export function createContract(
  input: {
    task: string
    green: Array<string | { cmd: string; mustFailFirst?: boolean }>
    fence?: string[]
    deadEnds?: string[]
    exit?: Partial<ExitRule>
    slug?: string
    baseRef?: string | null
  },
  now: Date = new Date(),
): LoopContract {
  const task = String(input.task ?? "").trim()
  if (!task) throw new Error("A loop contract needs a task.")
  const green = (input.green ?? [])
    .map((g) => (typeof g === "string" ? { cmd: g, mustFailFirst: false } : { cmd: g.cmd, mustFailFirst: g.mustFailFirst ?? false }))
    .map((g) => ({ ...g, cmd: String(g.cmd ?? "").trim() }))
    .filter((g) => g.cmd)
  if (!green.length) {
    throw new Error("A loop contract needs at least one green check. If you cannot write the check, the task is not understood yet.")
  }
  const exit: ExitRule = { ...DEFAULT_EXIT, ...(input.exit ?? {}) }
  for (const [key, value] of Object.entries(exit)) {
    if (!Number.isFinite(value) || value < 1) throw new Error(`exit.${key} must be a positive number`)
  }
  return {
    version: 1,
    slug: slugify(input.slug ?? task),
    task,
    green,
    fence: [...new Set((input.fence ?? []).map((f) => f.trim()).filter(Boolean))],
    deadEnds: dedupe(input.deadEnds ?? []),
    exit,
    attempts: [],
    runs: [],
    startedAt: now.toISOString(),
    outcome: null,
    baseRef: input.baseRef ?? null,
    verdicts: [],
  }
}

/** Strip noise that differs between identical failures: timings, hex ids, whitespace, case. */
export function normalizeSaw(saw: string): string {
  return String(saw ?? "")
    .toLowerCase()
    .replace(/\b\d+(\.\d+)?\s*(ms|s|sec|seconds)\b/g, "<t>")
    .replace(/\b0x[0-9a-f]+\b/g, "<hex>")
    .replace(/\s+/g, " ")
    .trim()
}

export function recordAttempt(contract: LoopContract, attempt: Omit<Attempt, "at">, now: Date = new Date()): LoopContract {
  const entry: Attempt = { expected: attempt.expected, saw: attempt.saw, at: now.toISOString() }
  if (attempt.approach?.trim()) entry.approach = attempt.approach.trim()
  return {
    ...contract,
    attempts: [...contract.attempts, entry],
    deadEnds: entry.approach ? dedupe([...contract.deadEnds, entry.approach]) : contract.deadEnds,
  }
}

export function recordRun(contract: LoopContract, cmd: string, exitCode: number, now: Date = new Date()): LoopContract {
  return { ...contract, runs: [...contract.runs, { cmd: cmd.trim(), exitCode, at: now.toISOString() }] }
}

export function recordVerdict(contract: LoopContract, verdict: Omit<Verdict, "at">, now: Date = new Date()): LoopContract {
  const entry: Verdict = { by: verdict.by, pass: verdict.pass, at: now.toISOString() }
  if (verdict.note?.trim()) entry.note = verdict.note.trim()
  return { ...contract, verdicts: [...contract.verdicts, entry] }
}

export function checkStates(contract: LoopContract): Array<{ cmd: string; state: CheckState }> {
  return contract.green.map((check) => {
    const runs = contract.runs.filter((r) => r.cmd === check.cmd)
    const last = runs[runs.length - 1]
    if (!last) return { cmd: check.cmd, state: "not-run" as const }
    if (last.exitCode !== 0) return { cmd: check.cmd, state: "fail" as const }
    if (!check.mustFailFirst) return { cmd: check.cmd, state: "pass" as const }
    const sawFailure = runs.slice(0, -1).some((r) => r.exitCode !== 0)
    return { cmd: check.cmd, state: sawFailure ? ("pass" as const) : ("unproven" as const) }
  })
}

export function decide(contract: LoopContract, now: Date = new Date()): Decision {
  if (checkStates(contract).every((c) => c.state === "pass")) return "green"
  const last = contract.attempts[contract.attempts.length - 1]
  if (last) {
    const key = normalizeSaw(last.saw)
    const repeats = contract.attempts.filter((a) => normalizeSaw(a.saw) === key).length
    if (key && repeats >= contract.exit.sameSawLimit) return "escalate:same-saw"
  }
  const minutes = (now.getTime() - Date.parse(contract.startedAt)) / 60000
  if (contract.attempts.length >= contract.exit.maxAttempts || minutes >= contract.exit.maxMinutes) return "escalate:budget"
  return "continue"
}

// ─── Fence (L2/L4) ─────────────────────────────────────────────────────────

/** Tools that change files. Read-only tools are never fenced. */
export const EDIT_TOOLS: ReadonlySet<string> = new Set([
  "edit", "write", "regex-edit", "json-edit", "yaml-edit", "conf-edit", "multi-edit",
])

/** Writable whatever the fence says: loop/plan state and the approved temp dir. */
export const ALWAYS_WRITABLE: readonly string[] = [".opencode/state/**"]
export const TEMP_DIR = "/tmp/opencode"

function escapeRe(s: string): string {
  return s.replace(/[.+^${}()|[\]\\]/g, "\\$&")
}

function cleanGlob(glob: string): string {
  return glob.trim().replace(/\\/g, "/").replace(/^\.\//, "")
}

/** `**` crosses directories, `*` and `?` do not. A bare path also covers everything below it. */
export function globToRegExp(glob: string): RegExp {
  const g = cleanGlob(glob)
  if (!/[*?]/.test(g)) return new RegExp(`^${escapeRe(g.replace(/\/$/, ""))}(?:/.*)?$`)
  let re = ""
  for (let i = 0; i < g.length; i++) {
    const ch = g[i]!
    if (ch === "*" && g[i + 1] === "*") {
      if (g[i + 2] === "/") {
        re += "(?:.*/)?"
        i += 2
      } else {
        re += ".*"
        i += 1
      }
    } else if (ch === "*") re += "[^/]*"
    else if (ch === "?") re += "[^/]"
    else re += escapeRe(ch)
  }
  return new RegExp(`^${re}$`)
}

export function inFence(relPath: string, fence: string[]): boolean {
  if (!fence.length) return true
  const p = cleanGlob(relPath)
  return fence.some((g) => globToRegExp(g).test(p))
}

/** Directory part of a glob before its first wildcard segment. */
export function staticPrefix(glob: string): string {
  const out: string[] = []
  for (const seg of cleanGlob(glob).split("/")) {
    if (/[*?]/.test(seg)) break
    out.push(seg)
  }
  return out.join("/")
}

/** Why an edit-tool call leaves the fence, or null when it stays inside. */
export function fenceViolation(root: string, contract: LoopContract, tool: string, input: Record<string, unknown>): string | null {
  const name = tool.toLowerCase()
  if (!EDIT_TOOLS.has(name) || !contract.fence.length) return null
  const allowed = [...contract.fence, ...ALWAYS_WRITABLE]
  const deny = (what: string) =>
    `Outside the loop fence for "${contract.slug}": ${what}. Allowed: ${contract.fence.join(", ")}. ` +
    `Edit inside the fence, or settle the contract first (loopContract check / attempt).`

  const relOf = (abs: string): string | null => {
    const rel = path.relative(root, abs).split(path.sep).join("/")
    return rel.startsWith("..") || path.isAbsolute(rel) ? null : rel
  }
  const isTemp = (abs: string) => abs === TEMP_DIR || abs.startsWith(TEMP_DIR + "/")

  if (name === "multi-edit") {
    if (input.dryRun !== false) return null // multi-edit defaults to a dry run
    const glob = String(input.glob ?? "")
    const cwd = path.resolve(root, String(input.cwd ?? "."))
    if (!/[*?]/.test(glob)) {
      const abs = path.resolve(cwd, glob)
      const rel = relOf(abs)
      if (rel === null && isTemp(abs)) return null
      return rel !== null && inFence(rel, allowed) ? null : deny(rel ?? abs)
    }
    const absPrefix = path.resolve(cwd, staticPrefix(glob))
    const rel = relOf(absPrefix)
    if (rel === null && isTemp(absPrefix)) return null
    if (rel === null) return deny(`glob ${glob} (outside the project)`)
    const ok = allowed.some((g) => {
      const fp = staticPrefix(g)
      return fp === "" || rel === fp || rel.startsWith(fp + "/")
    })
    return ok ? null : deny(`glob ${glob}`)
  }

  const target = input.path ?? input.filePath ?? input.file
  if (typeof target !== "string" || !target.trim()) return null
  const abs = path.resolve(root, target)
  // Temp files are exempt only when they sit outside the project; a project
  // that itself lives under /tmp/opencode is still fenced.
  const rel = relOf(abs)
  if (rel === null && isTemp(abs)) return null
  if (rel === null) return deny(`${abs} (outside the project)`)
  return inFence(rel, allowed) ? null : deny(rel)
}

export function loopDir(root: string): string {
  return path.join(root, ".opencode", "state", "loop")
}

export function contractPath(root: string, slug: string): string {
  return path.join(loopDir(root), `${slugify(slug)}.json`)
}

export function saveContract(root: string, contract: LoopContract): string {
  const file = contractPath(root, contract.slug)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(contract, null, 2) + "\n")
  fs.renameSync(tmp, file)
  return file
}

export function loadContract(root: string, slug: string): LoopContract | null {
  const file = contractPath(root, slug)
  if (!fs.existsSync(file)) return null
  const parsed = JSON.parse(fs.readFileSync(file, "utf-8"))
  if (parsed?.version !== 1 || !Array.isArray(parsed.green)) throw new Error(`Not a loop contract: ${file}`)
  // Contracts saved before baseRef/verdicts existed still load.
  return { baseRef: null, verdicts: [], ...parsed } as LoopContract
}

/** Every readable contract under .opencode/state/loop/, sorted by slug. Unreadable files are skipped. */
export function listContracts(root: string): LoopContract[] {
  const dir = loopDir(root)
  if (!fs.existsSync(dir)) return []
  const out: LoopContract[] = []
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith(".json") || f === "active.json") continue
    try {
      const c = loadContract(root, f.replace(/\.json$/, ""))
      if (c) out.push(c)
    } catch {
      // Not a contract; leave it alone.
    }
  }
  return out
}
