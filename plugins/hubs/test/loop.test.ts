import { describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import {
  checkStates,
  createContract,
  decide,
  listContracts,
  loadContract,
  normalizeSaw,
  recordAttempt,
  recordRun,
  saveContract,
} from "../src/loop"

const T0 = new Date("2026-12-01T08:00:00Z")
const at = (min: number) => new Date(T0.getTime() + min * 60000)
const REPRO = "bun test test/repro.test.ts"
const SUITE = "bun test"

function contract() {
  return createContract({ task: "Fix #482: login redirect loop", green: [{ cmd: REPRO, mustFailFirst: true }, SUITE], fence: ["auth/**"] }, T0)
}

describe("createContract", () => {
  test("slugifies the task and applies exit defaults", () => {
    const c = contract()
    expect(c.slug).toBe("fix-482-login-redirect-loop")
    expect(c.exit).toEqual({ sameSawLimit: 2, maxAttempts: 6, maxMinutes: 90 })
    expect(c.green[1]).toEqual({ cmd: SUITE, mustFailFirst: false })
  })

  test("refuses a contract with no check or no task", () => {
    expect(() => createContract({ task: "x", green: [] })).toThrow(/green check/)
    expect(() => createContract({ task: "x", green: ["  "] })).toThrow(/green check/)
    expect(() => createContract({ task: " ", green: [SUITE] })).toThrow(/task/)
    expect(() => createContract({ task: "x", green: [SUITE], exit: { maxAttempts: 0 } })).toThrow(/maxAttempts/)
  })
})

describe("red-first checks", () => {
  test("a reproducing test that passes on its first run proves nothing", () => {
    let c = recordRun(contract(), REPRO, 0, at(1))
    c = recordRun(c, SUITE, 0, at(1))
    expect(checkStates(c).find((s) => s.cmd === REPRO)?.state).toBe("unproven")
    expect(decide(c, at(2))).toBe("continue")
  })

  test("red then green, with the suite green, is green", () => {
    let c = recordRun(contract(), REPRO, 1, at(1))
    c = recordRun(c, REPRO, 0, at(5))
    c = recordRun(c, SUITE, 0, at(6))
    expect(checkStates(c).map((s) => s.state)).toEqual(["pass", "pass"])
    expect(decide(c, at(7))).toBe("green")
  })

  test("a later failure turns green back to fail", () => {
    let c = recordRun(contract(), REPRO, 1, at(1))
    c = recordRun(c, REPRO, 0, at(2))
    c = recordRun(c, SUITE, 0, at(2))
    c = recordRun(c, SUITE, 1, at(3))
    expect(checkStates(c)[1]!.state).toBe("fail")
    expect(decide(c, at(4))).not.toBe("green")
  })
})

describe("exits", () => {
  test("the same SAW twice escalates, ignoring timing noise", () => {
    let c = recordAttempt(contract(), { expected: "302 -> /login", saw: "302 -> /dashboard (12ms)", approach: "reorder middleware" }, at(1))
    expect(decide(c, at(1))).toBe("continue")
    c = recordAttempt(c, { expected: "302 -> /login", saw: "302  ->  /DASHBOARD (40 ms)" }, at(2))
    expect(decide(c, at(2))).toBe("escalate:same-saw")
  })

  test("different SAWs keep going until the attempt budget", () => {
    let c = createContract({ task: "t", green: [SUITE], exit: { maxAttempts: 3 } }, T0)
    for (let i = 0; i < 2; i++) c = recordAttempt(c, { expected: "pass", saw: `error ${i}` }, at(i))
    expect(decide(c, at(3))).toBe("continue")
    c = recordAttempt(c, { expected: "pass", saw: "error 9" }, at(4))
    expect(decide(c, at(4))).toBe("escalate:budget")
  })

  test("the time budget escalates", () => {
    const c = createContract({ task: "t", green: [SUITE], exit: { maxMinutes: 30 } }, T0)
    expect(decide(c, at(29))).toBe("continue")
    expect(decide(c, at(30))).toBe("escalate:budget")
  })

  test("green wins over an exhausted budget", () => {
    let c = createContract({ task: "t", green: [SUITE], exit: { maxAttempts: 1 } }, T0)
    c = recordAttempt(c, { expected: "pass", saw: "boom" }, at(1))
    c = recordRun(c, SUITE, 0, at(2))
    expect(decide(c, at(500))).toBe("green")
  })
})

describe("dead ends", () => {
  test("approaches from failed attempts become dead ends, deduplicated", () => {
    let c = createContract({ task: "t", green: [SUITE], deadEnds: ["Reorder middleware"] }, T0)
    c = recordAttempt(c, { expected: "a", saw: "b", approach: "reorder middleware" }, at(1))
    c = recordAttempt(c, { expected: "a", saw: "c", approach: "patch refresh.py:61" }, at(2))
    expect(c.deadEnds).toEqual(["Reorder middleware", "patch refresh.py:61"])
  })

  test("normalizeSaw collapses noise only", () => {
    expect(normalizeSaw("  Error at 0xDEADBEEF after 1.5s ")).toBe("error at <hex> after <t>")
    expect(normalizeSaw("line 61")).not.toBe(normalizeSaw("line 62"))
  })
})

describe("persistence", () => {
  test("save and load round-trip under .opencode/state/loop", () => {
    fs.mkdirSync("/tmp/opencode", { recursive: true })
    const root = fs.mkdtempSync(path.join("/tmp/opencode", "loop-test-"))
    try {
      const c = recordRun(contract(), REPRO, 1, at(1))
      const file = saveContract(root, c)
      expect(file).toBe(path.join(root, ".opencode", "state", "loop", `${c.slug}.json`))
      expect(loadContract(root, c.slug)).toEqual(c)
      expect(loadContract(root, "missing")).toBeNull()
      expect(listContracts(root).map((x) => x.slug)).toEqual([c.slug])
      fs.writeFileSync(path.join(root, ".opencode", "state", "loop", "bad.json"), "{}")
      expect(() => loadContract(root, "bad")).toThrow(/Not a loop contract/)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })
})
