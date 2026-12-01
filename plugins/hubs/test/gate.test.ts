import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"

import { runLoopAction, type Git, type Runner } from "../tools/loop/index"

let root = ""
beforeEach(() => {
  mkdirSync("/tmp/opencode", { recursive: true })
  root = mkdtempSync(join("/tmp/opencode", "gate-"))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const T = new Date("2026-12-01T09:00:00Z")
const pass: Runner = () => ({ exitCode: 0, tail: "" })
const git = (files: string[]): Git => ({ head: () => "abc123", changed: () => files })
function clock() {
  let t = 0
  return () => new Date(T.getTime() + (t += 1000))
}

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

  test("plugin code settles green without a verifier verdict", () => {
    const g = git(["plugins/hubs/src/loop.ts"])
    const now = clock()
    runLoopAction(root, { action: "start", task: "code", green: ["true"] }, { git: g, now })
    const r = runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    expect(r.decision).toBe("green")
    expect(r.gate.missing).toEqual([])
  })

  test("a migration settles green without a person", () => {
    const g = git(["db/migrations/001.sql"])
    const now = clock()
    runLoopAction(root, { action: "start", task: "migrate", green: ["true"] }, { git: g, now })
    const r = runLoopAction(root, { action: "check" }, { run: pass, git: g, now })
    expect(r.decision).toBe("green")
    expect(r.gate).toMatchObject({ tier: "no-undo", missing: [] })
  })

  test("verdict input is validated", () => {
    runLoopAction(root, { action: "start", task: "v", green: ["true"] }, { git: git([]) })
    expect(() => runLoopAction(root, { action: "verdict", by: "me", pass: true })).toThrow(/by=verifier/)
    expect(() => runLoopAction(root, { action: "verdict", by: "verifier" })).toThrow(/pass=true/)
  })
})
