import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import { activeSlug, defaultRunner, registerLoopTool, runLoopAction, type Runner } from "../tools/loop/index"

let root = ""
beforeEach(() => {
  fs.mkdirSync("/tmp/opencode", { recursive: true })
  root = fs.mkdtempSync(path.join("/tmp/opencode", "loop-tool-"))
})
afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

/** A runner whose exit codes are scripted per command. */
function scripted(codes: Record<string, number[]>): Runner {
  return (cmd) => ({ exitCode: codes[cmd]!.shift() ?? 0, tail: `out of ${cmd}` })
}

const REPRO = "bun test repro"
const SUITE = "bun test"
const start = { action: "start", task: "Fix #482", green: [{ cmd: REPRO, mustFailFirst: true }, SUITE], fence: ["auth/**"] }

describe("loopContract actions", () => {
  test("start saves the contract and makes it active", () => {
    const r = runLoopAction(root, start)
    expect(r).toMatchObject({ slug: "fix-482", resumed: false, decision: "continue" })
    expect(activeSlug(root)).toBe("fix-482")
    expect(fs.existsSync(path.join(root, ".opencode/state/loop/fix-482.json"))).toBe(true)
  })

  test("start on an unsettled contract resumes it", () => {
    runLoopAction(root, start)
    runLoopAction(root, { action: "attempt", expected: "a", saw: "b", approach: "x" })
    expect(runLoopAction(root, start)).toMatchObject({ resumed: true, attempts: 1, deadEnds: ["x"] })
  })

  test("red, then green, settles green and releases the active slot", () => {
    runLoopAction(root, start)
    const run = scripted({ [REPRO]: [1, 0], [SUITE]: [0, 0] })
    const first = runLoopAction(root, { action: "check" }, { run })
    expect(first.decision).toBe("continue")
    expect(first.failures).toEqual([{ cmd: REPRO, exitCode: 1, tail: `out of ${REPRO}` }])
    const second = runLoopAction(root, { action: "check" }, { run })
    expect(second.decision).toBe("green")
    expect(activeSlug(root)).toBeNull()
    expect(runLoopAction(root, { action: "check", slug: "fix-482" }, { run }).note).toMatch(/settled as green/)
  })

  test("a reproducing test that passes immediately is flagged, not green", () => {
    runLoopAction(root, start)
    const r = runLoopAction(root, { action: "check" }, { run: scripted({ [REPRO]: [0], [SUITE]: [0] }) })
    expect(r.decision).toBe("continue")
    expect(String((r.unproven as string[])[0])).toMatch(/proves nothing/)
  })

  test("the same SAW twice escalates", () => {
    runLoopAction(root, start)
    runLoopAction(root, { action: "attempt", expected: "302 /login", saw: "302 /dashboard" })
    const r = runLoopAction(root, { action: "attempt", expected: "302 /login", saw: "302 /Dashboard" })
    expect(r.decision).toBe("escalate:same-saw")
    expect(activeSlug(root)).toBeNull()
  })

  test("errors are explicit", () => {
    expect(() => runLoopAction(root, { action: "check" })).toThrow(/no active loop contract/)
    expect(() => runLoopAction(root, { action: "start", task: "t", green: [] })).toThrow(/green check/)
    runLoopAction(root, start)
    expect(() => runLoopAction(root, { action: "attempt", expected: "a" })).toThrow(/expected and saw/)
    expect(() => runLoopAction(root, { action: "nope" })).toThrow(/Unknown action/)
  })

  test("status lists contracts when none is active", () => {
    expect(runLoopAction(root, { action: "status" })).toEqual({ active: null, contracts: [] })
    runLoopAction(root, start)
    expect(runLoopAction(root, { action: "status" })).toMatchObject({ active: "fix-482", slug: "fix-482" })
  })
})

describe("defaultRunner", () => {
  test("reports real exit codes and output tail", () => {
    expect(defaultRunner("echo hi; exit 3", root, 10_000)).toEqual({ exitCode: 3, tail: "hi" })
    expect(defaultRunner("true", root, 10_000).exitCode).toBe(0)
  })
})

describe("registration", () => {
  test("registers loopContract and returns errors as JSON instead of throwing", async () => {
    const tools: any[] = []
    registerLoopTool({ add: (t: any) => tools.push(t) }, root)
    expect(tools[0].name).toBe("loopContract")
    const out = await tools[0].execute({ action: "check" })
    expect(JSON.parse(out.content).error).toMatch(/no active loop contract/)
  })
})
