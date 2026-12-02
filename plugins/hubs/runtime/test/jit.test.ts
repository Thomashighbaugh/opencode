import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"

import { MemoryService } from "../src/memory.ts"
import {
  JIT_MAX_ITEMS,
  appendToResult,
  covers,
  globToRegExp,
  jitBlock,
  jitEnabled,
  runtimeJitDeps,
  sawLine,
  targetPath,
  type JitDeps,
  type JitMemory,
} from "../src/jit.ts"

const root = "/proj"

function fakeDeps(pathHits: JitMemory[] = [], sawHits: JitMemory[] = []) {
  const calls: { path: string[]; saw: string[] } = { path: [], saw: [] }
  const deps: JitDeps = {
    async byPath(rel) {
      calls.path.push(rel)
      return pathHits
    },
    async bySaw(saw) {
      calls.saw.push(saw)
      return sawHits
    },
  }
  return { deps, calls }
}

const gotcha = (id: number, content = "x"): JitMemory => ({ id, category: "gotcha", content })

describe("glob matching for memory_files", () => {
  test("exact paths and directory prefixes", () => {
    expect(covers("src/a.ts", "src/a.ts")).toBe(true)
    expect(covers("src/a.ts", "src/b.ts")).toBe(false)
    expect(covers("src", "src/a.ts")).toBe(true)
    expect(covers("src/", "src/a.ts")).toBe(true)
  })

  test("star within a segment, double star across segments", () => {
    expect(covers("src/*.ts", "src/a.ts")).toBe(true)
    expect(covers("src/*.ts", "src/nested/a.ts")).toBe(false)
    expect(covers("src/**/*.ts", "src/nested/deep/a.ts")).toBe(true)
    expect(covers("src/**", "src/nested/deep/a.ts")).toBe(true)
    expect(covers("**/*.md", "docs/a.md")).toBe(true)
  })

  test("glob metacharacters in a path are literal", () => {
    expect(globToRegExp("a+b(c).ts").test("a+b(c).ts")).toBe(true)
    expect(covers("a+b(c).ts", "aXbYcZts")).toBe(false)
  })
})

describe("targetPath", () => {
  test("project-relative, rejecting escapes", () => {
    expect(targetPath(root, { path: "src/a.ts" })).toBe("src/a.ts")
    expect(targetPath(root, { filePath: "/proj/src/a.ts" })).toBe("src/a.ts")
    expect(targetPath(root, { path: "/etc/passwd" })).toBe(null)
    expect(targetPath(root, {})).toBe(null)
  })
})

describe("sawLine", () => {
  test("finds a failure line, not the word error in prose", () => {
    expect(sawLine("ok\nsrc/a.ts(3,1): error TS2304: Cannot find name 'x'.")).toBe("src/a.ts(3,1): error TS2304: Cannot find name 'x'.")
    expect(sawLine("(fail) auth > redirect [2ms]")).toBe("(fail) auth > redirect [2ms]")
    expect(sawLine("no error handling here, just text")).toBe(null)
    expect(sawLine("")).toBe(null)
  })
})

describe("jitBlock", () => {
  test("a read on a known path appends its memories", async () => {
    const { deps } = fakeDeps([gotcha(1, "Do not mock the clock"), gotcha(2, "second")])
    const block = await jitBlock(root, { tool: "read", input: { path: "src/a.ts" } }, deps, new Set())
    expect(block).toContain("matched on file src/a.ts")
    expect(block).toContain("Do not mock the clock")
  })

  test("a shell failure recalls on that line, gotchas only", async () => {
    const { deps, calls } = fakeDeps([], [gotcha(3, "retry after reload"), { id: 4, category: "pattern", content: "ignore me" }])
    const ev = { tool: "shell", input: { command: "bun test" }, result: { content: "(fail) auth" } }
    const block = await jitBlock(root, ev, deps, new Set())
    expect(calls.saw).toEqual(["(fail) auth"])
    expect(block).toContain("#3")
    expect(block).not.toContain("#4")
  })

  test("caps at three items and shows each memory once per session", async () => {
    const hits = [gotcha(1), gotcha(2), gotcha(3), gotcha(4)]
    const { deps } = fakeDeps(hits)
    const seen = new Set<number>()
    const first = await jitBlock(root, { tool: "read", input: { path: "src/a.ts" } }, deps, seen)
    expect(first?.split("\n").length).toBe(1 + JIT_MAX_ITEMS)
    const second = await jitBlock(root, { tool: "read", input: { path: "src/a.ts" } }, deps, seen)
    expect(second).toContain("#4")
    expect(second).not.toContain("#1 ")
  })

  test("unrelated tools and clean output return null", async () => {
    const { deps } = fakeDeps([gotcha(1)], [gotcha(1)])
    expect(await jitBlock(root, { tool: "grep", input: { pattern: "x" } }, deps, new Set())).toBe(null)
    expect(await jitBlock(root, { tool: "shell", result: { content: "all good" } }, deps, new Set())).toBe(null)
    expect(await jitBlock(root, { tool: "edit", input: {} }, deps, new Set())).toBe(null)
  })
})

describe("appendToResult", () => {
  test("string, parts array and output", () => {
    const a = { content: "base" }
    expect(appendToResult(a, "extra")).toBe(true)
    expect(a.content).toBe("base\n\nextra")
    const b = { content: [{ type: "text", text: "base" }] as any[] }
    expect(appendToResult(b, "extra")).toBe(true)
    expect(b.content.length).toBe(2)
    const c = { output: "base" }
    expect(appendToResult(c, "extra")).toBe(true)
    expect(c.output).toBe("base\n\nextra")
    expect(appendToResult({}, "x")).toBe(false)
  })
})

describe("jitEnabled", () => {
  test("on by default, off with the flag", () => {
    expect(jitEnabled({})).toBe(true)
    expect(jitEnabled({ HUBS_JIT_MEMORY: "false" })).toBe(false)
  })
})

describe("MemoryService.memoriesForFile", () => {
  let dir = ""
  beforeEach(() => {
    mkdirSync("/tmp/opencode", { recursive: true })
    dir = mkdtempSync(join("/tmp/opencode", "jit-"))
    process.env.MEMORY_EMBED = "0"
    process.env.MEMORY_CLASSIFY = "0"
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  test("exact path and glob both match, private memories are hidden", async () => {
    const svc = new MemoryService(dir)
    await svc.learn({ content: "exact file note", category: "gotcha", files: ["src/a.ts"], importance: 4 })
    await svc.learn({ content: "glob note", category: "gotcha", files: ["src/**/*.ts"], importance: 3 })
    await svc.learn({ content: "other file", category: "gotcha", files: ["lib/b.ts"], importance: 5 })
    await svc.learn({ content: "secret note", category: "gotcha", files: ["src/a.ts"], importance: 5, isPrivate: true })

    const hits = svc.memoriesForFile("src/deep/c.ts", covers)
    const contents = hits.map((h) => h.content)
    expect(contents).toContain("glob note")
    expect(contents).not.toContain("other file")
    expect(contents).not.toContain("secret note")

    const exact = svc.memoriesForFile("src/a.ts", covers)
    expect(exact.map((h) => h.content).sort()).toEqual(["exact file note", "glob note"])
    svc.close()
  })

  test("jit deps read through the memory service", async () => {
    const svc = new MemoryService(dir)
    await svc.learn({ content: "cache key is the dir", category: "gotcha", files: ["src/cache.ts"] })
    const deps = runtimeJitDeps(svc, dir)
    const hits = await deps.byPath("src/cache.ts")
    expect(hits.map((h) => h.content)).toContain("cache key is the dir")
    svc.close()
  })

  test("learn does not duplicate the FTS row, so forget works", async () => {
    const svc = new MemoryService(dir)
    const { id } = await svc.learn({ content: "one lexical row", category: "gotcha", files: ["src/a.ts"] })
    const raw = (svc.db as any).db
    const rows = raw.query("SELECT COUNT(*) n FROM memories_fts WHERE rowid = ?").get(id) as any
    expect(Number(rows.n)).toBe(1)
    expect(() => svc.forget(id)).not.toThrow()
    expect(svc.get(id)).toBeNull()
    expect(Number((raw.query("SELECT COUNT(*) n FROM memories_fts WHERE rowid = ?").get(id) as any).n)).toBe(0)
    svc.close()
  })

  test("forget works on a database that carries the old FTS triggers", async () => {
    const svc = new MemoryService(dir)
    const raw = (svc.db as any).db
    const { id } = await svc.learn({ content: "legacy trigger row", category: "gotcha" })
    // Recreate what older hub versions wrote: triggers that maintain FTS.
    raw.exec("CREATE TRIGGER memories_ai AFTER INSERT ON memories BEGIN INSERT INTO memories_fts(rowid, title, content) VALUES (new.id, new.title, new.content); END")
    raw.exec("CREATE TRIGGER memories_ad AFTER DELETE ON memories BEGIN INSERT INTO memories_fts(memories_fts, rowid, title, content) VALUES('delete', old.id, old.title, old.content); END")
    raw.exec("CREATE TRIGGER memories_au AFTER UPDATE ON memories BEGIN INSERT INTO memories_fts(memories_fts, rowid, title, content) VALUES('delete', old.id, old.title, old.content); INSERT INTO memories_fts(rowid, title, content) VALUES (new.id, new.title, new.content); END")
    expect(() => svc.forget(id)).not.toThrow()
    expect(svc.get(id)).toBeNull()
    const left = raw.query("SELECT COUNT(*) n FROM memories_fts WHERE rowid = ?").get(id) as any
    expect(Number(left.n)).toBe(0)
    const stillThere = raw.query("SELECT COUNT(*) n FROM sqlite_master WHERE type='trigger' AND name='memories_ad'").get() as any
    expect(Number(stillThere.n)).toBe(1)
    svc.close()
  })
})
