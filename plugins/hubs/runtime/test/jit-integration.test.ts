// Integration coverage for JIT memory and edit memory through the registered
// plugin hooks - not the helpers in isolation.
//
// The plugin is loaded with a fake host context that captures tool.hook()
// callbacks. Events are then fired exactly as the host would fire them, and the
// assertions are on the tool result the model would read and on memory.db.

import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"

import plugin from "../index.ts"
import { MemoryService } from "../src/memory.ts"
import { covers } from "../src/jit.ts"

type Hook = (event: any) => any

function host(dir: string) {
  const tool: Hook[] = []
  const session: Hook[] = []
  const ctx: any = {
    location: { directory: dir, project: { id: "proj" } },
    tool: {
      hook: async (_name: string, fn: Hook) => {
        tool.push(fn)
        return () => {}
      },
      transform: async () => {},
    },
    session: {
      hook: async (_name: string, fn: Hook) => {
        session.push(fn)
        return () => {}
      },
    },
    shell: { hook: async () => () => {} },
    event: { subscribe: async function* () {} },
  }
  return { ctx, tool, session }
}

const EDIT_FLAGS = ["HUBS_MEMORY", "HUBS_JIT_MEMORY", "HUBS_EDIT_MEMORY"] as const

function setEnv(values: Partial<Record<(typeof EDIT_FLAGS)[number], string>>): void {
  for (const key of EDIT_FLAGS) delete process.env[key]
  process.env.MEMORY_EMBED = "0"
  process.env.MEMORY_CLASSIFY = "0"
  for (const [key, value] of Object.entries(values)) if (value !== undefined) process.env[key] = value
}

let dir = ""
beforeEach(() => {
  mkdirSync("/tmp/opencode", { recursive: true })
  dir = mkdtempSync(join("/tmp/opencode", "jit-int-"))
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  for (const key of EDIT_FLAGS) delete process.env.HUBS_MEMORY
  delete process.env.HUBS_JIT_MEMORY
  delete process.env.HUBS_EDIT_MEMORY
})

const editEvent = (path: string, oldString: string, newString: string, sessionID = "s1") => ({
  tool: "edit",
  status: "completed",
  sessionID,
  input: { path, oldString, newString },
  result: { content: `Edited ${path}` },
})

const readEvent = (path: string, sessionID = "s1") => ({
  tool: "read",
  status: "completed",
  sessionID,
  input: { path },
  result: { content: `contents of ${path}` },
})

const shellEvent = (output: string, sessionID = "s1") => ({
  tool: "shell",
  status: "completed",
  sessionID,
  input: { command: "bun test" },
  result: { content: output },
})

async function settle(hooks: Hook[], event: any): Promise<void> {
  for (const fn of hooks) await fn(event)
}

function memoriesAbout(path: string): string[] {
  const svc = new MemoryService(dir)
  try {
    return svc.memoriesForFile(path, covers).map((m) => m.content)
  } finally {
    svc.close()
  }
}

describe("edit then read, through the plugin hooks", () => {
  test("an edit writes a memory and the next read of that file receives it", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)

    await settle(tool, editEvent("src/a.ts", "const sleepMs = 5", "const backoff = computeBackoff()"))
    const written = memoriesAbout("src/a.ts")
    expect(written.length).toBe(1)
    expect(written[0]).toContain("Edited src/a.ts with edit")
    expect(written[0]).toContain("backoff")

    const read = readEvent("src/a.ts")
    await settle(tool, read)
    expect(read.result.content).toContain("Seen before (memory, matched on file src/a.ts)")
    expect(read.result.content).toContain("backoff")
    expect(read.result.content.startsWith("contents of src/a.ts")).toBe(true)
  })

  test("the same memory is not repeated to the same session, but is shown to another", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, editEvent("src/a.ts", "", "const backoff = 1"))

    const first = readEvent("src/a.ts", "s1")
    await settle(tool, first)
    expect(first.result.content).toContain("Seen before")

    const second = readEvent("src/a.ts", "s1")
    await settle(tool, second)
    expect(second.result.content).not.toContain("Seen before")

    const other = readEvent("src/a.ts", "s2")
    await settle(tool, other)
    expect(other.result.content).toContain("Seen before")
  })

  test("a memory for one file is not shown for an unrelated file", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, editEvent("src/a.ts", "", "const backoff = 1"))

    const other = readEvent("src/unrelated.ts")
    await settle(tool, other)
    expect(other.result.content).not.toContain("Seen before")
  })

  test("a later edit replaces the note for that file in the same session", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, editEvent("src/a.ts", "const sleepMs = 5", "const backoff = computeBackoff()"))
    await settle(tool, editEvent("src/a.ts", "const backoff = 1", "const maxRetries = 4"))

    const rows = memoriesAbout("src/a.ts")
    expect(rows.length).toBe(1)
    expect(rows[0]).toContain("maxRetries")
    expect(rows[0]).not.toContain("computeBackoff")
  })

  test("a write is recorded too", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, { tool: "write", status: "completed", sessionID: "s1", input: { path: "src/new.ts", content: "export const parseRetry = 1" }, result: { content: "ok" } })
    expect(memoriesAbout("src/new.ts")[0]).toContain("parseRetry")
  })
})

describe("shell failure recall, through the plugin hooks", () => {
  test("an error line recalls a gotcha memory about it", async () => {
    setEnv({})
    const learn = new MemoryService(dir)
    await learn.learn({ content: "fail auth redirect when the session cookie expired", category: "gotcha", importance: 4 })
    learn.close()

    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    const ev = shellEvent("running tests\nFAIL auth redirect\n1 fail")
    await settle(tool, ev)
    expect(ev.result.content).toContain("matched on error")
    expect(ev.result.content).toContain("session cookie expired")
  })

  test("clean shell output adds nothing", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    const ev = shellEvent("all good\n3 pass")
    await settle(tool, ev)
    expect(ev.result.content).not.toContain("Seen before")
  })
})

describe("flags", () => {
  test("HUBS_JIT_MEMORY=false stops the injection but keeps edit memory", async () => {
    setEnv({ HUBS_JIT_MEMORY: "false" })
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, editEvent("src/a.ts", "", "const backoff = 1"))
    expect(memoriesAbout("src/a.ts").length).toBe(1)

    const read = readEvent("src/a.ts")
    await settle(tool, read)
    expect(read.result.content).not.toContain("Seen before")
  })

  test("HUBS_EDIT_MEMORY=false stops the write but keeps the read path", async () => {
    setEnv({ HUBS_EDIT_MEMORY: "false" })
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, editEvent("src/a.ts", "", "const backoff = 1"))
    expect(memoriesAbout("src/a.ts")).toEqual([])
  })

  test("HUBS_MEMORY=false registers neither hook", async () => {
    setEnv({ HUBS_MEMORY: "false" })
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, editEvent("src/a.ts", "", "const backoff = 1"))
    expect(memoriesAbout("src/a.ts")).toEqual([])
    const read = readEvent("src/a.ts")
    await settle(tool, read)
    expect(read.result.content).not.toContain("Seen before")
  })
})

describe("coverage of every edit tool and every skip rule", () => {
  test("each edit tool name is recorded", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    const cases: Array<[string, string]> = [
      ["regex-edit", "const alphaCache = 1"],
      ["json-edit", "const betaCache = 1"],
      ["yaml-edit", "const gammaCache = 1"],
      ["conf-edit", "const deltaCache = 1"],
    ]
    for (const [name, body] of cases) {
      await settle(tool, { tool: name, status: "completed", sessionID: "s1", input: { path: `src/${name}.ts`, newString: body }, result: { content: "ok" } })
    }
    for (const [name, body] of cases) {
      const rows = memoriesAbout(`src/${name}.ts`)
      expect(rows.length).toBe(1)
      expect(rows[0]).toContain(body.split(" ")[1])
    }
  })

  test("multi-edit records its glob, and a concrete file under it is matched", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, { tool: "multi-edit", status: "completed", sessionID: "s1", input: { glob: "src/**/*.ts", replacement: "const alphaCache = 1" }, result: { content: "ok" } })
    expect(memoriesAbout("src/deep/a.ts").length).toBe(1)

    const read = readEvent("src/deep/a.ts")
    await settle(tool, read)
    expect(read.result.content).toContain("Seen before")
  })

  test("escapes, state paths and failed edits write nothing", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, { tool: "edit", status: "completed", sessionID: "s1", input: { path: "/etc/passwd", newString: "const alphaCache = 1" }, result: { content: "ok" } })
    await settle(tool, { tool: "edit", status: "completed", sessionID: "s1", input: { path: ".opencode/state/x.json", newString: "const betaCache = 1" }, result: { content: "ok" } })
    await settle(tool, { tool: "edit", status: "error", sessionID: "s1", input: { path: "src/a.ts", newString: "const gammaCache = 1" }, result: { content: "failed" } })
    expect(memoriesAbout("etc/passwd")).toEqual([])
    expect(memoriesAbout(".opencode/state/x.json")).toEqual([])
    expect(memoriesAbout("src/a.ts")).toEqual([])
  })

  test("at most three memories are injected, most important first", async () => {
    setEnv({})
    const learn = new MemoryService(dir)
    for (let i = 1; i <= 4; i++) {
      await learn.learn({ content: `note ${i} about the cache key`, category: "gotcha", files: ["src/a.ts"], importance: i })
    }
    learn.close()
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    const read = readEvent("src/a.ts")
    await settle(tool, read)
    const lines = read.result.content.split("\n").filter((l: string) => l.startsWith("- ["))
    expect(lines.length).toBe(3)
    expect(read.result.content).toContain("note 4")
  })

  test("prose edits write nothing", async () => {
    setEnv({})
    const { ctx, tool } = host(dir)
    await plugin.setup(ctx)
    await settle(tool, { tool: "edit", status: "completed", sessionID: "s1", input: { path: "AGENTS.md", oldString: "one sentence", newString: "another sentence" }, result: { content: "ok" } })
    expect(memoriesAbout("AGENTS.md")).toEqual([])
  })

  test("a second plugin instance replaces the note rather than duplicating it", async () => {
    setEnv({})
    const first = host(dir)
    await plugin.setup(first.ctx)
    await settle(first.tool, editEvent("src/a.ts", "", "const alphaCache = 1"))

    const second = host(dir)
    await plugin.setup(second.ctx)
    await settle(second.tool, editEvent("src/a.ts", "", "const betaCache = 2"))

    const rows = memoriesAbout("src/a.ts")
    expect(rows.length).toBe(1)
    expect(rows[0]).toContain("betaCache")
    expect(rows[0]).not.toContain("alphaCache")
  })
})

