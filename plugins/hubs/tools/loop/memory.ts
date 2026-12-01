// memory.ts: loop contracts <-> the memory system and the knowledge graph (L5 to L7).
//
// On exit (green or escalated), each dead end and the stopping SAW become
// gotcha memories in .opencode/state/vector/memory.db, tagged with the fence,
// and the run becomes a loop:<slug> node in graph.db. Memories link to the
// node with derived_from; the node uses every exact file path in the fence.
//
// L5: a green contract freezes its changed files (contract.frozen) and the node
// produces each of them. A later loop that fences one gets a depends_on edge
// (executeLoopTool start).
// L7: each lesson lands on the layer that owns it. A fence breach is a harness
// lesson, an ordering or frozen-output problem is a graph lesson, anything else
// is a loop lesson. The memory links to layer:<name> and to the exact fence
// files, so JIT recall on that file finds it.
//
// On start, earlier dead ends are recalled by task text and fence and added to
// the new contract, so last week's failed approach is not retried this week.
//
// Writes go to .opencode/state/ only. Durable .opencode/context/ pages stay
// manual (/hubs-08-remember). Dependencies are injected: tests use fakes, the
// plugin wires MemoryService and graphlib.

import type { LoopContract } from "../../src/loop.ts"

export const LESSON_PREFIX = "Loop dead end"

export interface LoopMemoryDeps {
  learn(input: { content: string; title: string; category: "gotcha"; files: string[]; importance: number }): Promise<{ id: number }>
  recall(query: string, limit: number): Promise<Array<{ id: number; content: string; category: string }>>
  link(memoryId: number, nodeId: string, nodeType: string, relation: string): void
  upsertNode(node: { id: string; type: string; title: string; meta: Record<string, unknown> }): void
  upsertEdge(edge: { src: string; dst: string; type: string }): void
  backfill?(): number
}

export type LessonLayer = "harness" | "loop" | "graph"

export interface Lesson {
  title: string
  content: string
  layer: LessonLayer
}

export function loopNodeId(slug: string): string {
  return `loop:${slug}`
}

/** Which layer owns a failure, judged from the approach and what was seen. */
export function lessonLayer(text: string): LessonLayer {
  if (/\bfence\b|not allowed to edit/i.test(text)) return "harness"
  if (/\b(depends on|upstream|frozen|ordering|out of order)\b/i.test(text)) return "graph"
  return "loop"
}

export function exactFiles(fence: string[]): string[] {
  return fence.filter((e) => !e.includes("\u002a") && !e.includes("?")).map((e) => e.replace(/^\.\//, ""))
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
      layer: lessonLayer(`${dead} ${saw ?? ""}`),
    })
  }
  const last = c.attempts[c.attempts.length - 1]
  if (c.outcome.startsWith("escalate") && last) {
    lessons.push({
      title: `${LESSON_PREFIX}: ${c.slug} escalated (${c.outcome})`.slice(0, 120),
      content: `${LESSON_PREFIX} [${c.slug}] for "${c.task}": the loop stopped (${c.outcome}). Expected ${last.expected}, saw ${last.saw}. Fence: ${fence}.`,
      layer: lessonLayer(`${last.expected} ${last.saw}`),
    })
  }
  return lessons
}

export async function recordLoopExit(
  c: LoopContract,
  deps: LoopMemoryDeps,
): Promise<{ node: string; memories: number[]; frozen: number }> {
  const node = loopNodeId(c.slug)
  const frozen = Object.keys(c.frozen ?? {})
  deps.upsertNode({
    id: node,
    type: "loop",
    title: c.task.slice(0, 120),
    meta: { outcome: c.outcome, fence: c.fence, attempts: c.attempts.length, deadEnds: c.deadEnds.length, startedAt: c.startedAt, frozen },
  })
  const files = exactFiles(c.fence)
  for (const f of files) deps.upsertEdge({ src: node, dst: `file:${f}`, type: "uses" })
  for (const f of frozen) deps.upsertEdge({ src: node, dst: `file:${f}`, type: "produces" })

  const memories: number[] = []
  const layers = new Set<string>()
  for (const lesson of exitLessons(c)) {
    const { id } = await deps.learn({ title: lesson.title, content: lesson.content, category: "gotcha", files: c.fence, importance: 0.7 })
    deps.link(id, node, "loop", "derived_from")
    const layerNode = `layer:${lesson.layer}`
    if (!layers.has(layerNode)) {
      deps.upsertNode({ id: layerNode, type: "layer", title: `${lesson.layer} layer`, meta: {} })
      layers.add(layerNode)
    }
    deps.link(id, layerNode, "layer", "owned_by")
    for (const f of files) deps.link(id, `file:${f}`, "file", "applies_to")
    memories.push(id)
  }
  return { node, memories, frozen: frozen.length }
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
