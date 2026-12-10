import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import agentCache from "../../tools/agent-cache"

/**
 * The agent cache exists to avoid re-running a subagent when nothing changed.
 * The property that makes it safe is the inverse: when something DID change,
 * it must miss. It hashed file contents from the start, but nothing asserted
 * that the invalidation actually fires.
 */

let root: string
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "agent-cache-"))
  process.env.OPENCODE_SESSION_ID = "ses_test"
})
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

const run = async (args: any): Promise<any> =>
  JSON.parse((await agentCache.execute({ ...args }, { directory: root, sessionID: "ses_test" } as any)).content)

describe("agent-cache", () => {
  it("misses before anything is saved", async () => {
    const r = await run({ action: "load", agentType: "executor", taskPrompt: "do x" })
    expect(r.hit).toBe(false)
    expect(r.reason).toBe("no-cache-entry")
  })

  it("hits after a save with the same prompt", async () => {
    await run({ action: "save", agentType: "executor", taskPrompt: "do x", output: "done" })
    const r = await run({ action: "load", agentType: "executor", taskPrompt: "do x" })
    expect(r.hit).toBe(true)
    expect(r.output).toBe("done")
  })

  it("misses when the prompt differs", async () => {
    await run({ action: "save", agentType: "executor", taskPrompt: "do x", output: "done" })
    expect((await run({ action: "load", agentType: "executor", taskPrompt: "do y" })).hit).toBe(false)
  })

  it("isolates agent types", async () => {
    await run({ action: "save", agentType: "executor", taskPrompt: "same", output: "e" })
    expect((await run({ action: "load", agentType: "reviewer", taskPrompt: "same" })).hit).toBe(false)
  })

  it("misses when a referenced file changes", async () => {
    const f = path.join(root, "a.ts")
    fs.writeFileSync(f, "export const a = 1\n")
    await run({ action: "save", agentType: "executor", taskPrompt: "review", output: "v1", filePaths: [f] })
    expect((await run({ action: "load", agentType: "executor", taskPrompt: "review", filePaths: [f] })).hit).toBe(true)

    fs.writeFileSync(f, "export const a = 2\n")
    const after = await run({ action: "load", agentType: "executor", taskPrompt: "review", filePaths: [f] })
    // The file hash is part of the key, so a change is a plain miss. (The
    // files-changed branch only covers a change racing the lookup.)
    expect(after.hit).toBe(false)
  })

  it("misses when a referenced file appears after a missing-file save", async () => {
    const f = path.join(root, "later.ts")
    await run({ action: "save", agentType: "executor", taskPrompt: "p", output: "o", filePaths: [f] })
    expect((await run({ action: "load", agentType: "executor", taskPrompt: "p", filePaths: [f] })).hit).toBe(true)
    fs.writeFileSync(f, "now it exists\n")
    expect((await run({ action: "load", agentType: "executor", taskPrompt: "p", filePaths: [f] })).hit).toBe(false)
  })

  it("invalidates one entry by key", async () => {
    const saved = await run({ action: "save", agentType: "executor", taskPrompt: "k", output: "o" })
    await run({ action: "invalidate", key: saved.key })
    expect((await run({ action: "load", agentType: "executor", taskPrompt: "k" })).hit).toBe(false)
  })

  it("invalidates every entry for an agent type", async () => {
    await run({ action: "save", agentType: "executor", taskPrompt: "one", output: "1" })
    await run({ action: "save", agentType: "executor", taskPrompt: "two", output: "2" })
    await run({ action: "save", agentType: "reviewer", taskPrompt: "three", output: "3" })

    await run({ action: "invalidate", agentType: "executor" })

    expect((await run({ action: "load", agentType: "executor", taskPrompt: "one" })).hit).toBe(false)
    expect((await run({ action: "load", agentType: "executor", taskPrompt: "two" })).hit).toBe(false)
    expect((await run({ action: "load", agentType: "reviewer", taskPrompt: "three" })).hit).toBe(true)
  })

  it("requires agentType and taskPrompt for save and load", async () => {
    expect((await run({ action: "save", agentType: "executor" })).error).toMatch(/required/)
    expect((await run({ action: "load", taskPrompt: "x" })).error).toMatch(/required/)
  })

  it("requires a key or agentType to invalidate", async () => {
    expect((await run({ action: "invalidate" })).error).toMatch(/key or agentType required/)
  })

  it("rejects an unknown action", async () => {
    expect((await run({ action: "nope" })).error).toMatch(/Unknown action/)
  })
})
