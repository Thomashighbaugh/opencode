// observe.ts: loops in normal work (agent layers L3/L4), not only inside the
// ralph, ultraqa and harden skills.
//
// loopObserver is an execute.after hook. When a shell command is one of the
// active contract's green checks, the run is recorded, and a failure becomes an
// EXPECTED/SAW attempt, so the same-SAW exit fires without a manual
// loopContract call. A design_system result carrying a [design-check] line
// feeds the same contract, and its lesson goes to memory and the graph, so the
// next design call on that target sees it.
//
// contractContextBlock puts the open contract (task, fence, dead ends, budget)
// into the system context every turn.

import { decide, loadContract, recordAttempt, recordRun, type LoopContract } from "../../src/loop.ts"
import { appendToResult, sawLine, textOf } from "../../runtime/src/jit.ts"
import { activeSlug, defaultGit, settle, type Git } from "./index.ts"
import { loopNodeId, recordLoopExit, type LoopMemoryDeps } from "./memory.ts"

const OBSERVED_SHELLS = new Set(["bash", "shell"])
export const DESIGN_CHECK_RE = /^\[design-check\] (\{.+\})\s*$/m
export const DESIGN_LESSON_PREFIX = "Design check failed"

type MemoryGetter = () => Promise<LoopMemoryDeps | null>

export interface Observed {
  note: string
  settled: LoopContract | null
}

const norm = (s: string): string => s.replace(/\s+/g, " ").trim()

function exitCodeOf(result: any): number | null {
  const meta = result?.metadata ?? {}
  for (const v of [meta.exit, meta.exitCode, meta.code, result?.exitCode, result?.exit]) {
    if (typeof v === "number" && Number.isFinite(v)) return v
  }
  return null
}

function openContract(root: string): LoopContract | null {
  const slug = activeSlug(root)
  if (!slug) return null
  try {
    const c = loadContract(root, slug)
    return c && c.outcome === null ? c : null
  } catch {
    return null
  }
}

function finish(root: string, c: LoopContract, now: Date, git: Git, what: string): Observed {
  const { contract, gate } = settle(root, c, now, git)
  const decision = contract.outcome ?? decide(contract, now)
  const lines = [`[loop ${contract.slug}] ${what}. Decision: ${decision}. Attempts ${contract.attempts.length}/${contract.exit.maxAttempts}.`]
  if (contract.outcome?.startsWith("escalate")) {
    lines.push("Stop: the loop hit its exit rule. Change approach, or report the last SAW to the user.")
  }
  if (gate?.missing.length) lines.push(`Gate: ${gate.next.join(" ")}`)
  return { note: lines.join("\n"), settled: contract.outcome ? contract : null }
}

/** Record a shell run of one of the active contract's green checks. */
export function observeToolRun(root: string, event: any, opts: { now?: Date; git?: Git } = {}): Observed | null {
  if (!OBSERVED_SHELLS.has(String(event?.tool ?? "").toLowerCase())) return null
  const c = openContract(root)
  if (!c) return null
  const cmd = norm(String(event?.input?.command ?? ""))
  if (!cmd) return null
  const check = c.green.find((g) => {
    const k = norm(g.cmd)
    return Boolean(k) && (cmd === k || cmd.includes(k))
  })
  if (!check) return null
  const saw = sawLine(textOf(event?.result))
  const code = exitCodeOf(event?.result) ?? (event?.status === "error" || saw ? 1 : 0)
  const now = opts.now ?? new Date()
  let next = recordRun(c, check.cmd, code, now)
  if (code !== 0) next = recordAttempt(next, { expected: `${check.cmd} exits 0`, saw: saw ?? `exit ${code}` }, now)
  return finish(root, next, now, opts.git ?? defaultGit, `recorded ${check.cmd} (exit ${code})`)
}

/** The open contract as a context block, or null. */
export function contractContextBlock(root: string): string | null {
  const c = openContract(root)
  if (!c) return null
  const last = c.attempts[c.attempts.length - 1]
  const lines = [
    `## Active loop contract: ${c.slug}`,
    `Task: ${c.task}`,
    `Green: ${c.green.map((g) => g.cmd).join(" ; ") || "(none)"}`,
    `Fence: ${c.fence.join(", ") || "(none)"}`,
    `Attempts: ${c.attempts.length}/${c.exit.maxAttempts}; the loop stops after ${c.exit.sameSawLimit} identical SAWs.`,
  ]
  if (last) lines.push(`Last SAW: ${last.saw.slice(0, 200)}`)
  if (c.deadEnds.length) lines.push("Dead ends (do not retry):", ...c.deadEnds.slice(-5).map((d) => `- ${d.slice(0, 200)}`))
  return lines.join("\n")
}

/** Feed a design_system result into the active loop, memory and the graph. */
export async function observeDesignCheck(
  root: string,
  event: any,
  memory?: MemoryGetter,
  opts: { now?: Date; git?: Git } = {},
): Promise<{ note: string | null; settled: LoopContract | null }> {
  if (String(event?.tool ?? "") !== "design_system") return { note: null, settled: null }
  const sub = String(event?.input?.subcommand ?? "").trim()
  const rawTarget = event?.input?.target
  const target = typeof rawTarget === "string" && rawTarget.trim() ? rawTarget.trim() : null
  const deps = memory ? await memory().catch(() => null) : null
  const notes: string[] = []
  let settled: LoopContract | null = null

  if (deps && sub) {
    const hits = await deps.recall(`${DESIGN_LESSON_PREFIX} ${sub} ${target ?? ""}`.trim(), 10).catch(() => [])
    const prior = hits.filter((h) => h.category === "gotcha" && h.content.startsWith(DESIGN_LESSON_PREFIX)).slice(0, 3)
    if (prior.length) {
      notes.push("Seen before (design lessons from memory):", ...prior.map((h) => `- [#${h.id}] ${h.content.replace(/\s+/g, " ").slice(0, 300)}`))
    }
  }

  const m = textOf(event?.result).match(DESIGN_CHECK_RE)
  let check: any = null
  try {
    check = m ? JSON.parse(m[1]) : null
  } catch {}

  if (check && check.ok === false) {
    const saw = String(check.saw || "design check failed").slice(0, 200)
    const c = openContract(root)
    if (c) {
      const now = opts.now ?? new Date()
      const r = finish(root, recordAttempt(c, { expected: `design check ${sub} passes`, saw }, now), now, opts.git ?? defaultGit, `recorded design check ${sub} failure`)
      notes.push(r.note)
      settled = r.settled
    }
    if (deps) {
      try {
        const files = target && !/^[a-z]+:\/\//i.test(target) ? [target] : []
        const node = `design-check:${sub}`
        deps.upsertNode({ id: node, type: "design-check", title: `Design check: ${sub}`, meta: { check: check.check ?? null } })
        const where = target ? ` on ${target}` : ""
        const { id } = await deps.learn({
          title: `${DESIGN_LESSON_PREFIX}: ${sub}${where}`.slice(0, 120),
          content: `${DESIGN_LESSON_PREFIX} (${sub}${where}): ${saw}. Re-run: ${check.check ?? `design_system ${sub}`}.`,
          category: "gotcha",
          files,
          importance: 0.6,
        })
        deps.link(id, node, "design-check", "derived_from")
        for (const f of files) {
          deps.upsertEdge({ src: node, dst: `file:${f}`, type: "checks" })
          deps.link(id, `file:${f}`, "file", "applies_to")
        }
        if (c) deps.link(id, loopNodeId(c.slug), "loop", "derived_from")
      } catch {}
    }
  } else if (check && check.ok === true && check.check) {
    notes.push(`Design check ${sub} passed. To hold it inside a loop, add this green check: ${check.check}`)
  }
  return { note: notes.length ? notes.join("\n") : null, settled }
}

export function loopObserver(root: string, memory?: MemoryGetter) {
  return async (event: any): Promise<void> => {
    try {
      const notes: string[] = []
      const settled: LoopContract[] = []
      const run = observeToolRun(root, event)
      if (run) {
        notes.push(run.note)
        if (run.settled) settled.push(run.settled)
      }
      const design = await observeDesignCheck(root, event, memory)
      if (design.note) notes.push(design.note)
      if (design.settled) settled.push(design.settled)
      if (settled.length && memory) {
        const deps = await memory().catch(() => null)
        if (deps) for (const c of settled) await recordLoopExit(c, deps).catch(() => null)
      }
      if (notes.length) appendToResult(event?.result, notes.join("\n\n"))
    } catch {
      // Observation is advisory; never break a tool result over it.
    }
  }
}
