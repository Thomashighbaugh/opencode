import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import artifacts from "../../tools/artifacts"

/**
 * artifacts writes and unlinks files whose name comes from the model. Before
 * this file it had no behavioural coverage at all, and the name went straight
 * into path.join: an artifact called "../../escape" wrote outside the state
 * directory, and a manifest entry pointing at any absolute path could be
 * unlinked. Both are asserted below as refusals, not as crashes.
 */

let root: string

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "artifacts-"))
})

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

const run = async (args: any): Promise<any> => {
  const r = await artifacts.execute({ ...args }, { directory: root } as any)
  return JSON.parse(r.content)
}

const artifactDir = (skill: string): string => path.join(root, ".opencode", "state", "artifacts", skill)

describe("artifacts", () => {
  it("saves, loads, lists and deletes one artifact", async () => {
    const saved = await run({ action: "save", skill: "demo", name: "plan", content: "# Plan" })
    expect(saved.saved).toBe("plan")
    expect(fs.existsSync(path.join(artifactDir("demo"), "plan.md"))).toBe(true)

    const loaded = await run({ action: "load", skill: "demo", name: "plan" })
    expect(loaded.content).toBe("# Plan")

    const listed = await run({ action: "list", skill: "demo" })
    expect(listed.count).toBe(1)
    expect(listed.artifacts[0].name).toBe("plan")

    const deleted = await run({ action: "delete", skill: "demo", name: "plan" })
    expect(deleted.deleted).toBe("plan")
    expect(fs.existsSync(path.join(artifactDir("demo"), "plan.md"))).toBe(false)
  })

  it("stores JSON artifacts with a .json extension and reports the type", async () => {
    await run({ action: "save", skill: "demo", name: "data", content: '{"a":1}', type: "json" })
    const loaded = await run({ action: "load", skill: "demo", name: "data" })
    expect(loaded.type).toBe("json")
    expect(JSON.parse(loaded.content)).toEqual({ a: 1 })
  })

  it("get-latest returns the most recently written artifact", async () => {
    await run({ action: "save", skill: "demo", name: "first", content: "1" })
    await new Promise((r) => setTimeout(r, 10))
    await run({ action: "save", skill: "demo", name: "second", content: "2" })
    const latest = await run({ action: "get-latest", skill: "demo" })
    expect(latest.name).toBe("second")
  })

  it("list-all counts per skill", async () => {
    await run({ action: "save", skill: "alpha", name: "a", content: "a" })
    await run({ action: "save", skill: "beta", name: "b", content: "b" })
    await run({ action: "save", skill: "beta", name: "c", content: "c" })
    const all = await run({ action: "list-all" })
    const bySkill = Object.fromEntries(all.skills.map((s: any) => [s.skill, s.artifactCount]))
    expect(bySkill).toEqual({ alpha: 1, beta: 2 })
  })

  it("reports a missing artifact instead of throwing", async () => {
    expect((await run({ action: "load", skill: "demo", name: "nope" })).error).toMatch(/not found/)
    expect((await run({ action: "delete", skill: "demo", name: "nope" })).error).toMatch(/not found/)
  })

  it("rejects a traversal in the artifact name and writes nothing outside state", async () => {
    const escaped = path.join(root, "escaped.md")
    const r = await run({ action: "save", skill: "demo", name: "../../escaped", content: "x" })
    expect(r.error).toMatch(/Invalid artifact name/)
    expect(fs.existsSync(escaped)).toBe(false)
  })

  it("rejects a traversal in the skill name", async () => {
    const r = await run({ action: "save", skill: "../evil", name: "a", content: "x" })
    expect(r.error).toMatch(/Invalid skill name/)
    expect(fs.existsSync(path.join(root, "evil"))).toBe(false)
  })

  it("refuses to unlink a manifest entry that points outside the artifact dir", async () => {
    // A manifest is just a file; anything on disk could have written it.
    const victim = path.join(root, "victim.txt")
    fs.writeFileSync(victim, "keep me")
    const dir = artifactDir("demo")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(
      path.join(dir, "manifest.json"),
      JSON.stringify({ created: "", skill: "demo", artifacts: { bad: victim } }),
    )
    const r = await run({ action: "delete", skill: "demo", name: "bad" })
    expect(r.error).toMatch(/not found/)
    expect(fs.existsSync(victim)).toBe(true)
  })

  it("survives a corrupt manifest and can still save", async () => {
    const dir = artifactDir("demo")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "manifest.json"), "{ not json")
    const r = await run({ action: "save", skill: "demo", name: "plan", content: "x" })
    expect(r.saved).toBe("plan")
    // The manifest is rewritten in a usable state.
    expect(JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf-8")).artifacts.plan).toBeTruthy()
  })

  it("loads a corrupt manifest as 'not found' rather than throwing", async () => {
    const dir = artifactDir("demo")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "manifest.json"), "{ not json")
    const r = await run({ action: "load", skill: "demo", name: "plan" })
    expect(r.error).toMatch(/not found/)
  })

  it("rejects an unknown action", async () => {
    const r = await run({ action: "purge", skill: "demo" })
    expect(r.error).toMatch(/Unknown action/)
  })
})
