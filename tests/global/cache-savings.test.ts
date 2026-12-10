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

const counters = (tokensSaved: number, hits: number, misses = 0) => ({ tokensSaved, hits, misses })

/**
 * CacheManager counters are per-process. These tests pin the property that made
 * the sidebar figure wrong: the reported total must be cumulative across folds
 * AND across a process restart, without double-counting.
 */
describe("cache savings accumulator", () => {
  it("sums the first snapshot", () => {
    const r = accumulateCacheSavings(dir, "ses_a", { tool: counters(400, 4), llm: counters(100, 2) })
    expect(r.tokensSaved).toBe(500)
    expect(r.hits).toBe(6)
    expect(r.misses).toBe(0)
  })

  it("adds only the delta on a later fold in the same process", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: counters(400, 4) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: counters(550, 5) })
    expect(r.tokensSaved).toBe(550) // 400 + 150
    expect(r.hits).toBe(5) // 4 + 1
  })

  it("keeps the total when the process restarts and counters fall", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: counters(1000, 10) })
    // New process: counters start over and report 300/3. That is all new work.
    const r = accumulateCacheSavings(dir, "ses_a", { tool: counters(300, 3) })
    expect(r.tokensSaved).toBe(1300)
    expect(r.hits).toBe(13)
  })

  it("is idempotent when nothing changed", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: counters(400, 4) })
    const r = accumulateCacheSavings(dir, "ses_a", { tool: counters(400, 4) })
    expect(r.tokensSaved).toBe(400)
    expect(r.hits).toBe(4)
  })

  it("isolates sessions", () => {
    accumulateCacheSavings(dir, "ses_a", { tool: counters(400, 4) })
    const b = accumulateCacheSavings(dir, "ses_b", { tool: counters(200, 2) })
    expect(b.tokensSaved).toBe(200)
    const a = accumulateCacheSavings(dir, "ses_a", { tool: counters(400, 4) })
    expect(a.tokensSaved).toBe(400)
  })

  it("ignores an invalid session id and writes nothing", () => {
    const r = accumulateCacheSavings(dir, "../escape", { tool: counters(400, 4) })
    expect(r.tokensSaved).toBe(0)
    expect(fs.existsSync(path.join(dir, ".opencode", "state", "sessions"))).toBe(false)
  })
})
