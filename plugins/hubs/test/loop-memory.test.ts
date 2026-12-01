import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import { createContract, recordAttempt } from "../src/loop"
import { executeLoopTool, type Git } from "../tools/loop/index"
import { LESSON_PREFIX, exitLessons, recallDeadEnds, type LoopMemoryDeps } from "../tools/loop/memory"

function fake() {
  const learned: any[] = []
  const links: any[] = []
  const nodes: any[] = []
  const edges: any[] = []
  const deps: LoopMemoryDeps = {
    learn: async (i) => {
      learned.push(i)
      return { id: learned.length }
    },
    recall: async () => learned.map((l, i) => ({ id: i + 1, content: l.content, category: l.category })),
    link: (...a) => void links.push(a),
    upsertNode: (n) => void nodes.push(n),
    upsertEdge: (e) => void edges.push(e),
  }
  return { deps, learned, links, nodes, edges, memory: async () => deps }
}

const git: Git = { head: () => "abc", changed: () => ["README.md"] }

let root = ""
beforeEach(() => {
  fs.mkdirSync("/tmp/opencode", { recursive: true })
  root = fs.mkdtempSync(path.join("/tmp/opencode", "loop-mem-"))
})
afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

describe("exitLessons", () => {
  test("an open contract leaves nothing", () => {
    expect(exitLessons(createContract({ task: "t", green: ["true"] }))).toEqual([])
  })

  test("dead ends carry their SAW; recalled lessons are not re-learned", () => {
    let c = createContract({ task: "fix login", green: ["true"], fence: ["auth/**"], deadEnds: [`${LESSON_PREFIX} [old] ...`] })
    c = recordAttempt(c, { expected: "302 /login", saw: "302 /dashboard", approach: "reorder middleware" })
    c = { ...c, outcome: "escalate:same-saw" }
    const lessons = exitLessons(c)
    expect(lessons).toHaveLength(2)
    expect(lessons[0]!.content).toContain("reorder middleware. It failed with: 302 /dashboard")
    expect(lessons[1]!.content).toContain("escalate:same-saw")
    expect(lessons.every((l) => l.content.startsWith(LESSON_PREFIX))).toBe(true)
  })
})

describe("loop exit -> memory + graph", () => {
  test("settling writes gotcha memories, a loop node, file edges and links", async () => {
    const f = fake()
    const start = { action: "start", task: "Fix login redirect", green: ["true"], fence: ["auth/refresh.py", "auth/**"] }
    await executeLoopTool(root, start, f.memory, { git })
    await executeLoopTool(root, { action: "attempt", expected: "302 /login", saw: "302 /dashboard", approach: "reorder middleware" }, f.memory, { git })
    expect(f.learned).toHaveLength(0)
    const r = await executeLoopTool(root, { action: "attempt", expected: "302 /login", saw: "302 /dashboard" }, f.memory, { git })
    expect(r.decision).toBe("escalate:same-saw")
    expect(r.memory).toEqual({ node: "loop:fix-login-redirect", memories: [1, 2], frozen: 0 })
    expect(f.learned.every((l) => l.category === "gotcha")).toBe(true)
    expect(f.learned[0].files).toEqual(["auth/refresh.py", "auth/**"])
    expect(f.nodes[0]).toMatchObject({ id: "loop:fix-login-redirect", type: "loop" })
    expect(f.edges).toEqual([{ src: "loop:fix-login-redirect", dst: "file:auth/refresh.py", type: "uses" }])
    expect(f.links.filter((l) => l[3] === "derived_from").map((l) => l[1])).toEqual(["loop:fix-login-redirect", "loop:fix-login-redirect"])
    expect(f.links.filter((l) => l[3] === "owned_by")).toHaveLength(2)
    expect(f.links.filter((l) => l[3] === "applies_to").map((l) => l[1])).toEqual(["file:auth/refresh.py", "file:auth/refresh.py"])
  })

  test("the next start of a similar task recalls those dead ends", async () => {
    const f = fake()
    await executeLoopTool(root, { action: "start", task: "Fix login redirect", green: ["true"] }, f.memory, { git })
    await executeLoopTool(root, { action: "attempt", expected: "a", saw: "b", approach: "patch refresh.py:61" }, f.memory, { git })
    await executeLoopTool(root, { action: "attempt", expected: "a", saw: "b" }, f.memory, { git })
    const next = await executeLoopTool(root, { action: "start", task: "Fix login redirect again", green: ["true"] }, f.memory, { git })
    expect(next.recalledDeadEnds.length).toBeGreaterThan(0)
    expect(next.deadEnds.some((d: string) => d.includes("patch refresh.py:61"))).toBe(true)
  })

  test("a green settle records the node; memory failures never fail the action", async () => {
    const f = fake()
    await executeLoopTool(root, { action: "start", task: "docs", green: ["true"] }, f.memory, { git })
    const broken = async () => ({ ...f.deps, upsertNode: () => { throw new Error("graph locked") } })
    const r = await executeLoopTool(root, { action: "check" }, broken, { git, run: () => ({ exitCode: 0, tail: "" }) })
    expect(r.decision).toBe("green")
    expect(r.memory).toEqual({ error: "graph locked" })
  })

  test("no memory wiring behaves exactly like runLoopAction", async () => {
    const r = await executeLoopTool(root, { action: "start", task: "t", green: ["true"] }, undefined, { git })
    expect(r.recalledDeadEnds).toBeUndefined()
    expect(r.memory).toBeUndefined()
  })
})

describe("recallDeadEnds", () => {
  test("keeps only loop gotchas, deduplicated, capped", async () => {
    const deps: any = {
      recall: async () => [
        { id: 1, content: `${LESSON_PREFIX} [a] x`, category: "gotcha" },
        { id: 2, content: `${LESSON_PREFIX} [a] x`, category: "gotcha" },
        { id: 3, content: "Prefer bun over npm", category: "preference" },
        { id: 4, content: `${LESSON_PREFIX} [b] y`, category: "workflow" },
        { id: 5, content: `${LESSON_PREFIX} [c] z`, category: "gotcha" },
      ],
    }
    expect(await recallDeadEnds("task", [], deps)).toEqual([`${LESSON_PREFIX} [a] x`, `${LESSON_PREFIX} [c] z`])
    expect(await recallDeadEnds(" ", [], deps)).toEqual([])
  })
})
