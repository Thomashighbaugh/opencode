import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { MemoryService } from "../src/memory.ts"
import { appendToResult, jitBlock, jitEnabled, runtimeJitDeps, sawLine, targetPath, type JitDeps, type JitMemory } from "../src/jit.ts"

const ROOT = "/repo"
const mem = (id: number, category = "gotcha", score?: number): JitMemory => ({
  id,
  category,
  content: `Loop dead end [fix] memory ${id}`,
  ...(score === undefined ? {} : { score }),
})

function deps(byPath: JitMemory[] = [], bySaw: JitMemory[] = []) {
  const calls = { path: [] as string[], saw: [] as string[] }
  const d: JitDeps = {
    byPath: async (rel) => (calls.path.push(rel), byPath),
    bySaw: async (saw) => (calls.saw.push(saw), bySaw),
  }
  return { d, calls }
}

describe("sawLine", () => {
  test("finds failure lines", () => {
    expect(sawLine("ok\nsrc/a.ts(3,1): error TS2345: bad arg")).toContain("error TS2345")
    expect(sawLine("(fail) loop > settles [1ms]")).toContain("(fail)")
    expect(sawLine("TypeError: x is undefined")).toContain("TypeError")
  })

  test("ignores passing summaries and plain mentions", () => {
    expect(sawLine(" 221 pass\n 0 fail\nRan 221 tests")).toBeNull()
    expect(sawLine("const errors = []\nhandles errors fine")).toBeNull()
  })
})

describe("targetPath", () => {
  test("relativizes in-project paths and drops outside ones", () => {
    expect(targetPath(ROOT, { path: "/repo/auth/a.py" })).toBe("auth/a.py")
    expect(targetPath(ROOT, { filePath: "auth/a.py" })).toBe("auth/a.py")
    expect(targetPath(ROOT, { file: "/etc/hosts" })).toBeNull()
    expect(targetPath(ROOT, {})).toBeNull()
  })
})

describe("jitBlock", () => {
  test("a file tool injects path memories once per session", async () => {
    const { d, calls } = deps([mem(1), mem(2)])
    const seen = new Set<number>()
    const event = { tool: "edit", input: { path: "/repo/auth/a.py" } }
    const block = await jitBlock(ROOT, event, d, seen)
    expect(calls.path).toEqual(["auth/a.py"])
    expect(block).toContain("matched on file auth/a.py")
    expect(block).toContain("#1")
    expect([...seen]).toEqual([1, 2])
    expect(await jitBlock(ROOT, event, d, seen)).toBeNull()
  })

  test("caps at 3 memories", async () => {
    const { d } = deps([1, 2, 3, 4, 5].map((i) => mem(i)))
    const block = await jitBlock(ROOT, { tool: "read", input: { path: "auth/a.py" } }, d, new Set())
    expect(block!.split("\n").filter((l) => l.startsWith("- "))).toHaveLength(3)
  })

  test("a shell error recalls gotchas above the score floor only", async () => {
    const { d, calls } = deps([], [mem(1, "gotcha", 0.9), mem(2, "preference", 0.9), mem(3, "gotcha", 0.05)])
    const event = { tool: "shell", input: { command: "bun test" }, result: { content: "error: expect(received).toBe(expected)" } }
    const block = await jitBlock(ROOT, event, d, new Set())
    expect(calls.saw[0]).toContain("expect(received)")
    expect(block).toContain("#1")
    expect(block).not.toContain("#2")
    expect(block).not.toContain("#3")
  })

  test("clean shell output, outside paths and other tools do nothing", async () => {
    const { d, calls } = deps([mem(1)], [mem(2)])
    expect(await jitBlock(ROOT, { tool: "bash", result: { content: " 5 pass\n 0 fail" } }, d, new Set())).toBeNull()
    expect(await jitBlock(ROOT, { tool: "write", input: { path: "/etc/x" } }, d, new Set())).toBeNull()
    expect(await jitBlock(ROOT, { tool: "websearch", input: {} }, d, new Set())).toBeNull()
    expect(calls).toEqual({ path: [], saw: [] })
  })
})

describe("appendToResult / jitEnabled", () => {
  test("appends to string, part array, or output", () => {
    const a: any = { content: "x" }
    const b: any = { content: [{ type: "text", text: "x" }] }
    const c: any = { output: "x" }
    for (const r of [a, b, c]) expect(appendToResult(r, "M")).toBe(true)
    expect(a.content).toBe("x\n\nM")
    expect(b.content[1]).toEqual({ type: "text", text: "M" })
    expect(c.output).toBe("x\n\nM")
    expect(appendToResult(undefined, "M")).toBe(false)
  })

  test("HUBS_JIT_MEMORY=false turns it off", () => {
    expect(jitEnabled({})).toBe(true)
    expect(jitEnabled({ HUBS_JIT_MEMORY: "false" })).toBe(false)
  })
})

describe("runtimeJitDeps over a real MemoryService", () => {
  const ENV = { MEMORY_EMBED: process.env.MEMORY_EMBED, MEMORY_CLASSIFY: process.env.MEMORY_CLASSIFY }
  let dir = ""
  let ms: MemoryService
  let gotchaId = 0

  beforeAll(async () => {
    process.env.MEMORY_EMBED = "0"
    process.env.MEMORY_CLASSIFY = "0"
    dir = mkdtempSync(join(tmpdir(), "runtime-jit-"))
    ms = new MemoryService(dir, "proj")
    gotchaId = (
      await ms.learn({ content: "Loop dead end [fix] reorder middleware fails", category: "gotcha", files: ["auth/**"], project: "proj" })
    ).id
    await ms.learn({ content: "Prefer bun over npm", category: "preference", files: ["package.json"], project: "proj" })
  })

  afterAll(() => {
    ms.close()
    rmSync(dir, { recursive: true, force: true })
    if (ENV.MEMORY_EMBED === undefined) delete process.env.MEMORY_EMBED
    else process.env.MEMORY_EMBED = ENV.MEMORY_EMBED
    if (ENV.MEMORY_CLASSIFY === undefined) delete process.env.MEMORY_CLASSIFY
    else process.env.MEMORY_CLASSIFY = ENV.MEMORY_CLASSIFY
  })

  test("byPath matches fence globs stored in memory_files", async () => {
    const d = runtimeJitDeps(ms, dir)
    expect((await d.byPath("auth/refresh.py")).map((m) => m.id)).toEqual([gotchaId])
    expect(await d.byPath("billing/x.py")).toEqual([])
  })

  test("memoriesForNode follows derived_from links", () => {
    ms.db.addLink(gotchaId, "loop:fix", "loop", "derived_from")
    expect(ms.memoriesForNode("loop:fix").map((m) => m.id)).toEqual([gotchaId])
    expect(ms.memoriesForNode("loop:none")).toEqual([])
  })
})
