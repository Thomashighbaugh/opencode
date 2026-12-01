import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import { consumeApproval, grantApproval, hasApproval, touchesApprovals } from "../src/approvals"
import { runLoopAction, wallGuard, type Git, type Runner } from "../tools/loop/index"

let root = ""
beforeEach(() => {
  fs.mkdirSync("/tmp/opencode", { recursive: true })
  root = fs.mkdtempSync(path.join("/tmp/opencode", "gate-"))
})
afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

const T = new Date("2026-12-01T09:00:00Z")
const pass: Runner = () => ({ exitCode: 0, tail: "" })
const git = (files: string[]): Git => ({ head: () => "abc123", changed: () => files })
function clock() {
  let t = 0
  return () => new Date(T.getTime() + t++ * 1000)
}

describe("approvals", () => {
  test("a grant is used once", () => {
    grantApproval(root, "publish", { now: T })
    expect(hasApproval(root, "publish", new Date(T.getTime() + 60000))).toBe(true)
    expect(consumeApproval(root, "publish", T)).toBe(true)
    expect(consumeApproval(root, "publish", T)).toBe(false)
  })

  test("a grant expires after its TTL", () => {
    grantApproval(root, "publish", { now: T, ttlMinutes: 5 })
    expect(hasApproval(root, "publish", new Date(T.getTime() + 5 * 60000))).toBe(false)
  })

  test("kinds are restricted to slug characters", () => {
    expect(() => grantApproval(root, "../escape")).toThrow(/Invalid approval kind/)
  })

  test("touchesApprovals spots the directory", () => {
    expect(touchesApprovals("echo {} > .opencode/state/approvals/publish.json")).toBe(true)
    expect(touchesApprovals("cat .opencode/state/loop/x.json")).toBe(false)
  })
})

describe("tier gate in check", () => {
  test("records HEAD as the base ref", () => {
    const r = runLoopAction(root, { action: "start", task: "docs", green: ["true"] }, { git: git([]) })
    expect(r.baseRef).toBe("abc123")
  })

  test("a docs-only change settles green on green", () => {
    const g = git(["README.md"])
    runLoopAction(root, { action: "start", task: "docs", green: ["true"] }, { git: g })
    const r = runLoopAction(root, { action: "check" }, { run: pass, git: g })
    expect(r.decision).toBe("green")
    expect(r.gate).toMatchObject({ tier: "one-click", missing: [] })
  })

  test("plugin code needs a passing verifier verdict recorded after the last run", () => {
    const g = git(["plugins/hubs/src/loop.ts"])
    const now = clock()
    runLoopAction(root, { action: "start", task: "code", green: ["true"] }, { git: g, now })
    const r1 = runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    expect(r1.decision).toBe("gated")
    expect(r1.gate.missing).toEqual(["verifier"])
    expect(r1.gate.next[0]).toMatch(/@verifier/)
    expect(runLoopAction(root, { action: "verdict", by: "verifier", pass: false }, { git: g, now }).decision).toBe("gated")
  })

  test("a passing verdict settles a gated contract", () => {
    const g = git(["plugins/hubs/src/loop.ts"])
    const now = clock()
    runLoopAction(root, { action: "start", task: "code", green: ["true"] }, { git: g, now })
    runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    const r = runLoopAction(root, { action: "verdict", by: "verifier", pass: true, note: "diff reviewed" }, { git: g, now })
    expect(r.decision).toBe("green")
  })

  test("a verdict older than the last run does not count", () => {
    const g = git(["plugins/hubs/src/loop.ts"])
    const now = clock()
    runLoopAction(root, { action: "start", task: "code", green: ["false-first"] }, { git: g, now })
    const fail: Runner = () => ({ exitCode: 1, tail: "red" })
    runLoopAction(root, { action: "check" }, { run: fail, git: g, now })
    runLoopAction(root, { action: "verdict", by: "verifier", pass: true }, { git: g, now })
    const r = runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    expect(r.decision).toBe("gated")
    expect(r.gate.missing).toEqual(["verifier"])
  })

  test("a migration needs a person, and the grant is used up", () => {
    const g = git(["db/migrations/001.sql"])
    const now = clock()
    runLoopAction(root, { action: "start", task: "migrate", green: ["true"] }, { git: g, now })
    const r1 = runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    expect(r1.decision).toBe("gated")
    expect(r1.gate.missing).toEqual(["person"])
    expect(r1.gate.next[0]).toMatch(/\/hubs-approve loop migrate/)
    grantApproval(root, "loop-migrate", { now: now() })
    const r2 = runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    expect(r2.decision).toBe("green")
    expect(hasApproval(root, "loop-migrate", now())).toBe(false)
  })

  test("verdict input is validated", () => {
    runLoopAction(root, { action: "start", task: "v", green: ["true"] }, { git: git([]) })
    expect(() => runLoopAction(root, { action: "verdict", by: "me", pass: true })).toThrow(/by=verifier/)
    expect(() => runLoopAction(root, { action: "verdict", by: "verifier" })).toThrow(/pass=true/)
  })
})

describe("wallGuard", () => {
  test("git push needs a one-shot approval under both shell names", () => {
    const guard = wallGuard(root)
    expect(() => guard({ tool: "shell", input: { command: "git push origin main" } })).toThrow(/hubs-approve publish/)
    grantApproval(root, "publish")
    expect(() => guard({ tool: "bash", input: { command: "git push origin main" } })).not.toThrow()
    expect(() => guard({ tool: "bash", input: { command: "git push origin main" } })).toThrow(/hubs-approve publish/)
    expect(() => guard({ tool: "shell", input: { command: "npm publish" } })).toThrow()
  })

  test("ordinary commands and tools pass", () => {
    const guard = wallGuard(root)
    for (const command of ["git status", "bun test", "git commit -q -m 'auto: 2 file(s)'"]) {
      expect(() => guard({ tool: "shell", input: { command } })).not.toThrow()
    }
    expect(() => guard({ tool: "read", input: { path: ".opencode/state/approvals/publish.json" } })).not.toThrow()
  })

  test("the agent cannot write its own approval", () => {
    const guard = wallGuard(root)
    expect(() => guard({ tool: "shell", input: { command: "echo '{}' > .opencode/state/approvals/publish.json" } })).toThrow(/person in the TUI/)
    expect(() => guard({ tool: "write", input: { path: path.join(root, ".opencode/state/approvals/publish.json") } })).toThrow(/person in the TUI/)
    expect(() => guard({ tool: "multi-edit", input: { glob: ".opencode/state/approvals/*.json" } })).toThrow()
  })
})
