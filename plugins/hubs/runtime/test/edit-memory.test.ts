import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"

import { MemoryService } from "../src/memory.ts"
import {
  changedIdentifiers,
  editMemory,
  editMemoryEnabled,
  editTarget,
  recordEditMemory,
  type EditMemoryState,
} from "../src/edit-memory.ts"

const root = "/proj"

const editEvent = (input: any, tool = "edit") => ({ tool, status: "completed", input })

describe("editTarget", () => {
  test("accepts the path fields the edit tools use", () => {
    expect(editTarget(root, { path: "src/a.ts" })).toBe("src/a.ts")
    expect(editTarget(root, { filePath: "/proj/src/a.ts" })).toBe("src/a.ts")
    expect(editTarget(root, { glob: "src/**/*.ts" })).toBe("src/**/*.ts")
  })

  test("rejects escapes, state files and vendored trees", () => {
    expect(editTarget(root, { path: "/etc/passwd" })).toBe(null)
    expect(editTarget(root, { path: ".opencode/state/loop/x.json" })).toBe(null)
    expect(editTarget(root, { path: "node_modules/pkg/index.js" })).toBe(null)
    expect(editTarget(root, {})).toBe(null)
  })
})

describe("changedIdentifiers", () => {
  test("names what appeared and what left, ignoring keywords", () => {
    const before = "function retry(fn) { const sleepMs = 10 }"
    const after = "function retry(fn) { const backoff = computeBackoff(fn); return backoff }"
    const { added, removed } = changedIdentifiers(before, after)
    expect(added).toEqual(["backoff", "computeBackoff"])
    expect(removed).toEqual(["sleepMs"])
  })

  test("caps the list and tolerates empty input", () => {
    const after = Array.from({ length: 12 }, (_, i) => `name${String(i).padStart(2, "0")}`).join(" ")
    expect(changedIdentifiers("", after).added.length).toBe(6)
    expect(changedIdentifiers("", "")).toEqual({ added: [], removed: [] })
  })

  test("drops plain prose words, keeps code names", () => {
    const { added } = changedIdentifiers("", "Field and Session together call createSession and SESSION_KEY")
    expect(added).toContain("createSession")
    expect(added).toContain("SESSION_KEY")
    expect(added).not.toContain("Field")
    expect(added).not.toContain("Session")
  })
})

describe("editMemory", () => {
  test("summarises an edit mechanically", () => {
    const note = editMemory(root, editEvent({ path: "src/a.ts", oldString: "const sleepMs = 5", newString: "const backoff = computeBackoff()" }))
    expect(note?.content).toBe("Edited src/a.ts with edit: added backoff, computeBackoff; removed sleepMs.")
    expect(note?.files).toEqual(["src/a.ts"])
    expect(note?.category).toBe("workflow")
  })

  test("works for write, and skips when nothing changed or the file is prose", () => {
    expect(editMemory(root, editEvent({ path: "src/new.ts", content: "export const parseRetry = 1" }, "write"))?.content).toContain("added parseRetry")
    expect(editMemory(root, editEvent({ path: "src/a.ts", oldString: "x", newString: "x" }))).toBe(null)
    expect(editMemory(root, editEvent({ path: "README.md", newString: "some new prose sentence" }))).toBe(null)
  })

  test("ignores other tools and failed edits", () => {
    expect(editMemory(root, editEvent({ path: "src/a.ts" }, "read"))).toBe(null)
    expect(editMemory(root, { tool: "edit", status: "error", input: { path: "src/a.ts", newString: "y" } })).toBe(null)
  })
})

describe("recordEditMemory", () => {
  let dir = ""
  beforeEach(() => {
    mkdirSync("/tmp/opencode", { recursive: true })
    dir = mkdtempSync(join("/tmp/opencode", "edit-mem-"))
    process.env.MEMORY_EMBED = "0"
    process.env.MEMORY_CLASSIFY = "0"
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  const count = (svc: MemoryService, q: string) => svc.memoriesForFile(q, (p, r) => p === r || p === "**/*.ts")

  test("one memory per file per session; a later edit replaces it", async () => {
    const svc = new MemoryService(dir)
    const state: EditMemoryState = new Map()
    const ev1 = { tool: "edit", status: "completed", input: { path: "src/a.ts", oldString: "const sleepMs = 5", newString: "const backoff = computeBackoff()" } }
    const id1 = await recordEditMemory(dir, ev1, svc, state, "s1")
    expect(id1).not.toBe(null)
    expect(count(svc, "src/a.ts").length).toBe(1)

    const ev2 = { tool: "edit", status: "completed", input: { path: "src/a.ts", oldString: "const backoff = 1", newString: "const maxRetries = 4" } }
    const id2 = await recordEditMemory(dir, ev2, svc, state, "s1")
    expect(id2).not.toBe(id1)
    const rows = count(svc, "src/a.ts")
    expect(rows.length).toBe(1)
    expect(rows[0].content).toContain("maxRetries")
    svc.close()
  })

  test("separate files get separate memories, and a later session replaces, not duplicates", async () => {
    const svc = new MemoryService(dir)
    const state: EditMemoryState = new Map()
    await recordEditMemory(dir, { tool: "edit", status: "completed", input: { path: "src/a.ts", newString: "alphaOne" } }, svc, state, "s1")
    await recordEditMemory(dir, { tool: "edit", status: "completed", input: { path: "src/b.ts", newString: "betaTwo" } }, svc, state, "s1")
    await recordEditMemory(dir, { tool: "edit", status: "completed", input: { path: "src/a.ts", newString: "gammaThree" } }, svc, state, "s2")
    expect(count(svc, "src/a.ts").length).toBe(1)
    expect(count(svc, "src/a.ts")[0].content).toContain("gammaThree")
    expect(count(svc, "src/b.ts").length).toBe(1)
    svc.close()
  })

  test("non-edit tools write nothing; the flag is honoured", async () => {
    const svc = new MemoryService(dir)
    const state: EditMemoryState = new Map()
    expect(await recordEditMemory(dir, { tool: "read", input: { path: "src/a.ts" } }, svc, state)).toBe(null)
    expect(editMemoryEnabled({})).toBe(true)
    expect(editMemoryEnabled({ HUBS_EDIT_MEMORY: "false" })).toBe(false)
    svc.close()
  })
})
