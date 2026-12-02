/**
 * loopContract tool: the agent-facing side of src/loop.ts.
 *
 * Actions:
 *   start    create (or resume) a contract, record HEAD as its base, make it active
 *   check    run every green command, record exit codes, decide, then apply the tier gate
 *   attempt  record a failed try as EXPECTED / SAW (+ approach -> dead end)
 *   verdict  record an independent @verifier verdict (the cleanup tier needs one)
 *   status   show one contract, the active one, or list all
 *
 * Also exports the two execute.before walls the hubs plugin registers:
 *   fenceGuard  edit-family calls outside the active fence fail
 *   wallGuard   publish commands need a one-shot person approval, and nothing
 *               the agent runs may touch the approvals directory
 *
 * The root is the directory captured at plugin setup, not process-global
 * HUBS_PROJECT_ROOT, which another project's session can overwrite.
 * Command execution and git are injectable so tests do not depend on a shell.
 */

import { spawnSync } from "node:child_process"
import * as fs from "node:fs"
import * as path from "node:path"

import { consumeApproval, hasApproval, touchesApprovals } from "../../src/approvals.ts"
import { missingRequirements, nextStep, type Requirement } from "../../src/gate.ts"
import {
  EDIT_TOOLS,
  checkStates,
  createContract,
  decide,
  fenceViolation,
  loadContract,
  loopDir,
  recordAttempt,
  recordRun,
  recordVerdict,
  saveContract,
  slugify,
  type LoopContract,
} from "../../src/loop.ts"
import { classify, classifyCommand, type Tier } from "../../src/tiers.ts"
import { recallDeadEnds, recordLoopExit, type LoopMemoryDeps } from "./memory.ts"

export type RunResult = { exitCode: number; tail: string }
export type Runner = (cmd: string, cwd: string, timeoutMs: number) => RunResult
export interface Git {
  head(root: string): string | null
  changed(root: string, baseRef: string | null): string[]
}

// Kept local: the hubs package must not import code from outside plugins/hubs.
const SHELL_TOOLS = new Set(["bash", "shell"])
const TAIL_LINES = 20
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000

export const defaultRunner: Runner = (cmd, cwd, timeoutMs) => {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: "utf-8", timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 })
  const text = `${r.stdout ?? ""}${r.stderr ?? ""}`.trimEnd()
  const tail = text.split("\n").slice(-TAIL_LINES).join("\n")
  // null status means killed by a signal or the timeout.
  return { exitCode: typeof r.status === "number" ? r.status : 124, tail }
}

export const defaultGit: Git = {
  head(root) {
    const r = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf-8" })
    return r.status === 0 ? r.stdout.trim() || null : null
  },
  // Committed-since-base plus uncommitted plus untracked. The auto-commit hook
  // commits every turn, so diffing against HEAD alone would see nothing.
  changed(root, baseRef) {
    const files = new Set<string>()
    const add = (args: string[]) => {
      const r = spawnSync("git", args, { cwd: root, encoding: "utf-8", maxBuffer: 16 * 1024 * 1024 })
      if (r.status !== 0) return
      for (const line of r.stdout.split("\n")) if (line.trim()) files.add(line.trim())
    }
    add(["diff", "--name-only", baseRef ?? "HEAD"])
    add(["ls-files", "--others", "--exclude-standard"])
    return [...files]
  },
}

function activeFile(root: string): string {
  return path.join(loopDir(root), "active.json")
}

export function activeSlug(root: string): string | null {
  try {
    const slug = JSON.parse(fs.readFileSync(activeFile(root), "utf-8"))?.slug
    return typeof slug === "string" && slug ? slug : null
  } catch {
    return null
  }
}

export function setActive(root: string, slug: string | null): void {
  if (slug === null) {
    fs.rmSync(activeFile(root), { force: true })
    return
  }
  fs.mkdirSync(loopDir(root), { recursive: true })
  fs.writeFileSync(activeFile(root), JSON.stringify({ slug }) + "\n")
}

export interface Gate {
  tier: Tier
  requires: readonly string[]
  missing: Requirement[]
  next: string[]
  changed: string[]
}

function gateFor(root: string, c: LoopContract, git: Git, now: Date): Gate {
  const cls = classify(git.changed(root, c.baseRef))
  const missing = missingRequirements(cls, c, hasApproval(root, `loop-${c.slug}`, now))
  return {
    tier: cls.tier,
    requires: cls.requires,
    missing,
    next: missing.map((r) => nextStep(c.slug, r)),
    changed: cls.reasons.map((r) => `${r.subject} (${r.tier}: ${r.why})`),
  }
}

function summary(c: LoopContract, now: Date, gate: Gate | null = null) {
  const gated = gate !== null && gate.missing.length > 0 && c.outcome === null
  return {
    slug: c.slug,
    task: c.task,
    decision: gated ? "gated" : (c.outcome ?? decide(c, now)),
    checks: checkStates(c),
    fence: c.fence,
    deadEnds: c.deadEnds,
    attempts: c.attempts.length,
    verdicts: c.verdicts.length,
    exit: c.exit,
    ...(gate ? { gate } : {}),
  }
}

function resolve(root: string, slug: unknown): LoopContract {
  const s = typeof slug === "string" && slug.trim() ? slugify(slug) : activeSlug(root)
  if (!s) throw new Error("No slug given and no active loop contract. Run action=start first.")
  const c = loadContract(root, s)
  if (!c) throw new Error(`No loop contract named ${s}.`)
  return c
}

/**
 * Save the contract and settle it when the decision is terminal. Green settles
 * only once the tier gate has nothing missing; a person approval is used up as
 * it settles. Settling releases the active slot (and with it the fence).
 */
function settle(root: string, c: LoopContract, now: Date, git: Git): { contract: LoopContract; gate: Gate | null } {
  const d = decide(c, now)
  if (d === "continue") {
    saveContract(root, c)
    return { contract: c, gate: null }
  }
  let gate: Gate | null = null
  if (d === "green") {
    gate = gateFor(root, c, git, now)
    if (gate.missing.length) {
      saveContract(root, c)
      return { contract: c, gate }
    }
    if (gate.requires.includes("person")) consumeApproval(root, `loop-${c.slug}`, now)
  }
  const next = { ...c, outcome: d }
  saveContract(root, next)
  if (activeSlug(root) === c.slug) setActive(root, null)
  return { contract: next, gate }
}

export function runLoopAction(
  root: string,
  input: any,
  opts: { run?: Runner; now?: () => Date; git?: Git } = {},
): Record<string, any> {
  const run = opts.run ?? defaultRunner
  const now = opts.now ?? (() => new Date())
  const git = opts.git ?? defaultGit
  const action = String(input?.action ?? "")
  const settledNote = (c: LoopContract) => ({ note: `Contract already settled as ${c.outcome}.`, ...summary(c, now()) })

  if (action === "start") {
    const slug = slugify(input?.slug ?? input?.task ?? "")
    const existing = input?.task ? loadContract(root, slug) : null
    if (existing && existing.outcome === null) {
      setActive(root, existing.slug)
      return { resumed: true, ...summary(existing, now()) }
    }
    const c = createContract(
      {
        task: input?.task,
        green: input?.green ?? [],
        fence: input?.fence,
        deadEnds: input?.deadEnds,
        exit: input?.exit,
        slug: input?.slug,
        baseRef: git.head(root),
      },
      now(),
    )
    saveContract(root, c)
    setActive(root, c.slug)
    return { resumed: false, baseRef: c.baseRef, ...summary(c, now()) }
  }

  if (action === "check") {
    let c = resolve(root, input?.slug)
    if (c.outcome) return settledNote(c)
    const timeoutMs = Number(input?.timeoutMs) > 0 ? Number(input.timeoutMs) : DEFAULT_TIMEOUT_MS
    const failures: Array<{ cmd: string; exitCode: number; tail: string }> = []
    for (const check of c.green) {
      const r = run(check.cmd, root, timeoutMs)
      c = recordRun(c, check.cmd, r.exitCode, now())
      if (r.exitCode !== 0) failures.push({ cmd: check.cmd, exitCode: r.exitCode, tail: r.tail })
    }
    const { contract, gate } = settle(root, c, now(), git)
    const unproven = checkStates(contract).filter((s) => s.state === "unproven").map((s) => s.cmd)
    return {
      ...summary(contract, now(), gate),
      failures,
      ...(unproven.length
        ? { unproven: unproven.map((cmd) => `${cmd} passed without ever failing first. It proves nothing; make it reproduce the bug.`) }
        : {}),
    }
  }

  if (action === "attempt") {
    const expected = String(input?.expected ?? "").trim()
    const saw = String(input?.saw ?? "").trim()
    if (!expected || !saw) throw new Error("attempt needs expected and saw.")
    let c = resolve(root, input?.slug)
    if (c.outcome) return settledNote(c)
    c = recordAttempt(c, { expected, saw, approach: input?.approach }, now())
    const { contract, gate } = settle(root, c, now(), git)
    return summary(contract, now(), gate)
  }

  if (action === "verdict") {
    if (input?.by !== "verifier") throw new Error("verdict needs by=verifier.")
    if (typeof input?.pass !== "boolean") throw new Error("verdict needs pass=true or pass=false.")
    let c = resolve(root, input?.slug)
    if (c.outcome) return settledNote(c)
    c = recordVerdict(c, { by: "verifier", pass: input.pass, note: input?.note }, now())
    const { contract, gate } = settle(root, c, now(), git)
    return summary(contract, now(), gate)
  }

  if (action === "status") {
    if (input?.slug || activeSlug(root)) {
      const c = resolve(root, input?.slug)
      const gate = c.outcome === null && decide(c, now()) === "green" ? gateFor(root, c, git, now()) : null
      return { active: activeSlug(root), ...summary(c, now(), gate) }
    }
    const dir = loopDir(root)
    const slugs = fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "active.json").map((f) => f.replace(/\.json$/, ""))
      : []
    return { active: null, contracts: slugs }
  }

  throw new Error(`Unknown action: ${action}. Valid: start, check, attempt, verdict, status.`)
}

/**
 * execute.before fence: an edit-family call outside the active contract's fence
 * throws, and the error names the fence. Inert with no active, unsettled,
 * fenced contract. Shell writes (>, tee, mv) are not parsed: a documented gap (D2 a).
 */
export function fenceGuard(root: string) {
  return (event: any): void => {
    const slug = activeSlug(root)
    if (!slug) return
    let c: LoopContract | null = null
    try {
      c = loadContract(root, slug)
    } catch {
      return
    }
    if (!c || c.outcome !== null || !c.fence.length) return
    const violation = fenceViolation(root, c, String(event?.tool ?? ""), (event?.input ?? {}) as Record<string, unknown>)
    if (violation) throw new Error(violation)
  }
}

const APPROVAL_WALL =
  "Approvals are granted by a person in the TUI (/hubs-approve), never by the agent. " +
  "Nothing the agent runs may read, write or delete .opencode/state/approvals/."

/**
 * execute.before wall (D1 b): a publish command (git push, package publish,
 * GitHub release/merge) runs only when a person granted /hubs-approve publish,
 * and the grant is used up by that one command. Shell matching is textual, so a
 * command that merely quotes `git push` is also stopped.
 */
export function wallGuard(root: string) {
  return (event: any): void => {
    const tool = String(event?.tool ?? "").toLowerCase()
    const input = (event?.input ?? {}) as Record<string, unknown>

    if (SHELL_TOOLS.has(tool)) {
      const command = typeof input.command === "string" ? input.command : ""
      if (!command) return
      if (touchesApprovals(command)) throw new Error(APPROVAL_WALL)
      const reason = classifyCommand(command)
      if (reason?.approval === "publish" && !consumeApproval(root, "publish")) {
        throw new Error(
          `This command ${reason.why} and cannot be undone. A person must approve it: ask the user to run ` +
            `/hubs-approve publish in the TUI (one use, valid 15 minutes), then retry the same command.`,
        )
      }
      return
    }

    if (EDIT_TOOLS.has(tool)) {
      const targets = [input.path, input.filePath, input.file, input.glob, input.cwd].filter((v): v is string => typeof v === "string")
      if (targets.some(touchesApprovals)) throw new Error(APPROVAL_WALL)
    }
  }
}

const INPUT = {
  type: "object",
  properties: {
    action: { type: "string", enum: ["start", "check", "attempt", "verdict", "status"], description: "Operation" },
    slug: { type: "string", description: "Contract slug (default: the active contract; start derives it from task)" },
    task: { type: "string", description: "start: what the work must achieve" },
    green: {
      type: "array",
      description: "start: checks that define done. A string, or { cmd, mustFailFirst } for a reproducing test that must be seen failing first.",
      items: { anyOf: [{ type: "string" }, { type: "object", properties: { cmd: { type: "string" }, mustFailFirst: { type: "boolean" } }, required: ["cmd"] }] },
    },
    fence: { type: "array", items: { type: "string" }, description: "start: globs the work may edit" },
    deadEnds: { type: "array", items: { type: "string" }, description: "start: approaches already known to fail" },
    exit: {
      type: "object",
      properties: { sameSawLimit: { type: "number" }, maxAttempts: { type: "number" }, maxMinutes: { type: "number" } },
      description: "start: exit rule overrides (defaults 2 / 6 / 90)",
    },
    expected: { type: "string", description: "attempt: what should have happened" },
    saw: { type: "string", description: "attempt: what happened instead, with file:line" },
    approach: { type: "string", description: "attempt: the approach tried; becomes a dead end" },
    by: { type: "string", enum: ["verifier"], description: "verdict: who reviewed (an independent @verifier run)" },
    pass: { type: "boolean", description: "verdict: whether the review passed" },
    note: { type: "string", description: "verdict: one-line reason" },
    timeoutMs: { type: "number", description: "check: per-command timeout (default 600000)" },
  },
  required: ["action"],
  additionalProperties: false,
} as const

/**
 * One tool call with the memory side effects around it: recall earlier dead
 * ends on start, record lessons when this call settles the contract. Memory
 * failures never fail the loop action; they are reported in `memory`.
 */
export async function executeLoopTool(
  root: string,
  input: any,
  memory?: () => Promise<LoopMemoryDeps | null>,
  opts: { run?: Runner; now?: () => Date; git?: Git } = {},
): Promise<Record<string, any>> {
  const action = String(input?.action ?? "")
  let args = input
  let recalled: string[] = []
  if (action === "start" && memory && input?.task) {
    const deps = await memory().catch(() => null)
    if (deps) {
      recalled = await recallDeadEnds(String(input.task), Array.isArray(input.fence) ? input.fence : [], deps).catch(() => [])
      if (recalled.length) args = { ...input, deadEnds: [...(input.deadEnds ?? []), ...recalled] }
    }
  }

  const slugBefore = typeof input?.slug === "string" && input.slug.trim() ? slugify(input.slug) : activeSlug(root)
  let openBefore = false
  try {
    openBefore = slugBefore !== null && loadContract(root, slugBefore)?.outcome === null
  } catch {}

  const result = runLoopAction(root, args, opts)

  let memoryNote: Record<string, unknown> | null = null
  if (memory && openBefore && slugBefore && action !== "start" && action !== "status") {
    let settled: LoopContract | null = null
    try {
      settled = loadContract(root, slugBefore)
    } catch {}
    if (settled?.outcome) {
      const deps = await memory().catch(() => null)
      if (deps) memoryNote = await recordLoopExit(settled, deps).catch((e: any) => ({ error: String(e?.message ?? e) }))
    }
  }
  return { ...result, ...(recalled.length ? { recalledDeadEnds: recalled } : {}), ...(memoryNote ? { memory: memoryNote } : {}) }
}

export function registerLoopTool(editor: any, directory: string | undefined, memory?: () => Promise<LoopMemoryDeps | null>): void {
  editor.add({
    name: "loopContract",
    options: { codemode: false },
    description:
      "Per-task loop contract: define green checks (red-first), fence and exit rule before coding; check runs them, decides green / continue / escalate (same SAW twice, or budget), and gates green on the undo tier of the changed files.",
    input: INPUT,
    async execute(input: any) {
      const root = directory ?? process.cwd()
      try {
        return { content: JSON.stringify(await executeLoopTool(root, input, memory), null, 2) }
      } catch (e: any) {
        return { content: JSON.stringify({ error: String(e?.message ?? e) }) }
      }
    },
  })
}
