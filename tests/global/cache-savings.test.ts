import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"
import { accumulateCacheSavings } from "../../plugins/hooks/session"

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cache-savings-"))
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

const c = (tokensSaved: number, hits: number, misses = 0) => ({ tokensSaved, hits, misses })

/**
 * CacheManager counters are per-process. The property that made the sidebar
 * figure wrong is that the total must be cumulative across folds AND across a
 * process restart, without double-counting, per namespace. The first version of
 * these tests checked only a single namespace's happy path; the cases below are
 * the ones that actually distinguish a correct accumulator from a sum().
 */
describe("cache savings accumulator", () => {
  it("starts a fresh session from missing-file state", () => {
    const r = accumulateCacheSavings(dir, "ses_new", {})
    expect(r.tokensSaved).toBe(0)
    expect(r.hits).toBe(0)
  })

  it("sums the first snapshot across namespaces", () => {
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(400, 4), llm: c(100, 2) })
    expect(r.tokensSaved).toBe(500)
    expect(r.hits).toBe(6)
  })

  it("adds only the delta on a later fold in the same process", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(400, 4) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(550, 5) })
    expect(r.tokensSaved).toBe(550)
    expect(r.hits).toBe(5)
  })

  it("keeps the total when a process restarts and the counter falls", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(1000, 10) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(300, 3) })
    expect(r.tokensSaved).toBe(1300)
    expect(r.hits).toBe(13)
  })

  it("resets one namespace without disturbing another", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(1000, 10), llm: c(500, 5) })
    // tool restarts (fell), llm keeps growing.
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(100, 1), llm: c(600, 6) })
    expect(r.tokensSaved).toBe(1700) // 1500 + 100 (tool) + 100 (llm)
    expect(r.hits).toBe(17)
  })

  it("keeps a namespace's contribution when it is absent from a later snapshot", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(100, 1), llm: c(50, 1) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(120, 2) })
    expect(r.tokensSaved).toBe(170) // 150 + 20; llm's 50 is retained
  })

  it("tracks misses alongside hits", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(100, 2, 3) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(100, 2, 5) })
    expect(r.misses).toBe(5)
  })

  it("is idempotent when nothing changed", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(400, 4) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: c(400, 4) })
    expect(r.tokensSaved).toBe(400)
    expect(r.hits).toBe(4)
  })

  it("isolates sessions", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: c(400, 4) })
    const b = accumulateCacheSavings(dir, "ses_b", { tool: c(200, 2) })
    expect(b.tokensSaved).toBe(200)
    const a = accumulateCacheSavings(dir, "ses_a", { tool: c(400, 4) })
    expect(a.tokensSaved).toBe(400)
  })

  it("recovers from a corrupted record file", () => {
    const stateDir = path.join(dir, ".opencode", "state", "sessions", "ses_bad")
    fs.mkdirSync(stateDir, { recursive: true })
    fs.writeFileSync(path.join(stateDir, "cache-savings.json"), "not json")
    const r = accumulateCacheSavings(dir, "ses_bad", { tool: c(10, 1) })
    expect(r.tokensSaved).toBe(10)
  })

  it("ignores an invalid session id and writes nothing", () => {
    const r = accumulateCacheSavings(dir, "../escape", { tool: c(400, 4) })
    expect(r.tokensSaved).toBe(0)
    expect(fs.existsSync(path.join(dir, ".opencode", "state", "sessions"))).toBe(false)
  })
})
