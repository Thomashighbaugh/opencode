/**
 * memory.ts: loop contracts <-> the memory system and the knowledge graph (L7).
 *
 * On exit (green or escalated), each dead end and the stopping SAW become
 * `gotcha` memories in .opencode/state/vector/memory.db, tagged with the fence,
 * and the run becomes a `loop:<slug>` node in graph.db. Memories link to the
 * node with `derived_from`; the node `uses` every exact file path in the fence.
 *
 * On start, earlier dead ends are recalled by task text + fence and added to
 * the new contract, so last week's failed approach is not retried this week.
 *
 * Writes go to .opencode/state/ only. Durable .opencode/context/ pages stay
 * manual (/hubs-08-remember). Dependencies are injected: tests use fakes, the
 * plugin wires MemoryService and graphlib.
 */

import type { LoopContract } from "../../src/loop.ts"

export const LESSON_PREFIX = "Loop dead end"

export interface LoopMemoryDeps {
  learn(input: { content: string; title: string; category: "gotcha"; files: string[]; importance: number }): Promise<{ id: number }>
  recall(query: string, limit: number): Promise<Array<{ id: number; content: string; category: string }>>
  link(memoryId: number, nodeId: string, nodeType: string, relation: string): void
  upsertNode(node: { id: string; type: string; title: string; meta: Record<string, unknown> }): void
  upsertEdge(edge: { src: string; dst: string; type: string }): void
}

export interface Lesson {
  title: string
  content: string
}

export function loopNodeId(slug: string): string {
  return `loop:${slug}`
}

/** Lessons a settled contract leaves behind. Dead ends recalled from memory are not re-learned. */
export function exitLessons(c: LoopContract): Lesson[] {
  if (!c.outcome) return []
  const fence = c.fence.join(", ") || "none"
  const sawFor = new Map<string, string>()
  for (const a of c.attempts) if (a.approach) sawFor.set(a.approach.toLowerCase(), a.saw)

  const lessons: Lesson[] = []
  for (const dead of c.deadEnds) {
    if (dead.startsWith(LESSON_PREFIX)) continue
    const saw = sawFor.get(dead.toLowerCase())
    lessons.push({
      title: `${LESSON_PREFIX}: ${dead}`.slice(0, 120),
      content: `${LESSON_PREFIX} [${c.slug}] for "${c.task}": ${dead}.${saw ? ` It failed with: ${saw}.` : ""} Fence: ${fence}.`,
    })
  }
  const last = c.attempts[c.attempts.length - 1]
  if (c.outcome.startsWith("escalate") && last) {
    lessons.push({
      title: `${LESSON_PREFIX}: ${c.slug} escalated (${c.outcome})`.slice(0, 120),
      content: `${LESSON_PREFIX} [${c.slug}] for "${c.task}": the loop stopped (${c.outcome}). Expected ${last.expected}, saw ${last.saw}. Fence: ${fence}.`,
    })
  }
  return lessons
}

export async function recordLoopExit(c: LoopContract, deps: LoopMemoryDeps): Promise<{ node: string; memories: number[] }> {
  const node = loopNodeId(c.slug)
  deps.upsertNode({
    id: node,
    type: "loop",
    title: c.task.slice(0, 120),
    meta: { outcome: c.outcome, fence: c.fence, attempts: c.attempts.length, deadEnds: c.deadEnds.length, startedAt: c.startedAt },
  })
  for (const entry of c.fence) {
    if (/[*?]/.test(entry)) continue
    deps.upsertEdge({ src: node, dst: `file:${entry.replace(/^\.\//, "")}`, type: "uses" })
  }
  const memories: number[] = []
  for (const lesson of exitLessons(c)) {
    const { id } = await deps.learn({ ...lesson, category: "gotcha", files: c.fence, importance: 0.7 })
    deps.link(id, node, "loop", "derived_from")
    memories.push(id)
  }
  return { node, memories }
}

export async function recallDeadEnds(task: string, fence: string[], deps: LoopMemoryDeps, limit = 3): Promise<string[]> {
  const query = [task, ...fence].join(" ").trim()
  if (!query) return []
  const hits = await deps.recall(query, 10)
  const seen = new Set<string>()
  const out: string[] = []
  for (const h of hits) {
    if (h.category !== "gotcha" || !h.content.startsWith(LESSON_PREFIX) || seen.has(h.content)) continue
    seen.add(h.content)
    out.push(h.content)
    if (out.length >= limit) break
  }
  return out
}
