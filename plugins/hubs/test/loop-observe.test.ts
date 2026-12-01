import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { loadContract } from "../src/loop"
import { runLoopAction, type Git, type Runner } from "../tools/loop/index"
import { exitLessons, lessonLayer, recordLoopExit, type LoopMemoryDeps } from "../tools/loop/memory"
import { contractContextBlock, observeDesignCheck, observeToolRun } from "../tools/loop/observe"

let root = ""
beforeEach(() => {
  mkdirSync("/tmp/opencode", { recursive: true })
  root = mkdtempSync(join("/tmp/opencode", "observe-"))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const git = (files: string[] = []): Git => ({ head: () => "abc123", changed: () => files })
const pass: Runner = () => ({ exitCode: 0, tail: "" })
const failing = (cmd: string) => ({ tool: "shell", status: "completed", input: { command: cmd }, result: { content: "(fail) x > y\n1 fail", metadata: { exit: 1 } } })

function fakeDeps() {
  const calls = { learned: [] as any[], links: [] as any[][], nodes: [] as any[], edges: [] as any[] }
  let next = 1
  const deps: LoopMemoryDeps = {
    learn: async (i) => {
      calls.learned.push(i)
      return { id: next++ }
    },
    recall: async () => [],
    link: (...a) => void calls.links.push(a),
    upsertNode: (n) => void calls.nodes.push(n),
    upsertEdge: (e) => void calls.edges.push(e),
  }
  return { deps, calls }
}

describe("observeToolRun", () => {
  test("a failing green command run through the shell becomes an attempt", () => {
    runLoopAction(root, { action: "start", slug: "fx", task: "fix x", green: ["bun test x"] }, { git: git() })
    const r = observeToolRun(root, failing("bun test x"), { git: git() })
    expect(r?.note).toContain("exit 1")
    expect(loadContract(root, "fx")?.attempts.length).toBe(1)
    expect(loadContract(root, "fx")?.attempts[0].saw).toBe("(fail) x > y")
  })

  test("the same failure twice escalates and frees the slot", () => {
    runLoopAction(root, { action: "start", slug: "fx", task: "fix x", green: ["bun test x"] }, { git: git() })
    observeToolRun(root, failing("bun test x"), { git: git() })
    const r = observeToolRun(root, failing("timeout 60 bun test x"), { git: git() })
    expect(r?.settled?.outcome).toBe("escalate:same-saw")
    expect(r?.note).toContain("Stop:")
    expect(contractContextBlock(root)).toBeNull()
  })

  test("a passing run settles green", () => {
    runLoopAction(root, { action: "start", slug: "ok", task: "ok", green: ["true"] }, { git: git() })
    const r = observeToolRun(root, { tool: "bash", status: "completed", input: { command: "true" }, result: { content: "", metadata: { exit: 0 } } }, { git: git() })
    expect(r?.settled?.outcome).toBe("green")
  })

  test("commands that are not green checks are ignored", () => {
    runLoopAction(root, { action: "start", slug: "fx", task: "fix x", green: ["bun test x"] }, { git: git() })
    expect(observeToolRun(root, failing("ls"), { git: git() })).toBeNull()
    expect(observeToolRun(root, { tool: "read", input: { path: "a" } }, { git: git() })).toBeNull()
  })
})

describe("contractContextBlock", () => {
  test("shows task, fence and dead ends of the open contract", () => {
    runLoopAction(root, { action: "start", slug: "fx", task: "fix x", green: ["bun test x"], fence: ["src/a.ts"], deadEnds: ["retry the cache"] }, { git: git() })
    const b = contractContextBlock(root) ?? ""
    expect(b).toContain("fix x")
    expect(b).toContain("src/a.ts")
    expect(b).toContain("retry the cache")
  })
})

describe("frozen outputs and early-start edges", () => {
  test("green freezes changed files; a later loop on them lists the upstream", () => {
    writeFileSync(join(root, "a.txt"), "one")
    const g = git(["a.txt"])
    runLoopAction(root, { action: "start", slug: "up", task: "up", green: ["true"], fence: ["a.txt"] }, { git: g })
    runLoopAction(root, { action: "check" }, { run: pass, git: g })
    expect(Object.keys(loadContract(root, "up")?.frozen ?? {})).toEqual(["a.txt"])

    const down = runLoopAction(root, { action: "start", slug: "down", task: "down", green: ["true"], fence: ["a.txt"] }, { git: g })
    expect(down.upstream).toEqual([{ slug: "up", files: ["a.txt"], reopened: [] }])

    writeFileSync(join(root, "a.txt"), "two")
    const again = runLoopAction(root, { action: "start", slug: "down2", task: "down2", green: ["true"], fence: ["a.txt"] }, { git: g })
    expect(again.upstream[0].reopened).toEqual(["a.txt"])
  })

  test("the loop node produces its frozen files", async () => {
    const { deps, calls } = fakeDeps()
    await recordLoopExit({ ...(loadContractStub()), outcome: "green", frozen: { "a.txt": "h" } } as any, deps)
    expect(calls.edges).toContainEqual({ src: "loop:s", dst: "file:a.txt", type: "produces" })
  })
})

function loadContractStub() {
  return { slug: "s", task: "t", fence: ["a.txt"], deadEnds: [], attempts: [], runs: [], green: [], startedAt: "", exit: { sameSawLimit: 2, maxAttempts: 6, maxMinutes: 90 }, verdicts: [], baseRef: null }
}

describe("lessons land on their layer", () => {
  test("fence breaches are harness lessons, ordering is graph, the rest is loop", () => {
    expect(lessonLayer("edit outside the fence")).toBe("harness")
    expect(lessonLayer("ran before upstream loop finished")).toBe("graph")
    expect(lessonLayer("retry the cache")).toBe("loop")
  })

  test("each lesson links to its layer node and its exact fence files", async () => {
    const { deps, calls } = fakeDeps()
    const c = { ...loadContractStub(), outcome: "escalate:same-saw", deadEnds: ["retry the cache"], attempts: [{ expected: "pass", saw: "boom", at: "", approach: "retry the cache" }] } as any
    expect(exitLessons(c).map((l) => l.layer)).toEqual(["loop", "loop"])
    await recordLoopExit(c, deps)
    expect(calls.links).toContainEqual([1, "layer:loop", "layer", "owned_by"])
    expect(calls.links).toContainEqual([1, "file:a.txt", "file", "applies_to"])
  })
})

describe("observeDesignCheck", () => {
  const designEvent = (ok: boolean) => ({
    tool: "design_system",
    status: "completed",
    input: { subcommand: "taste", target: "index.html" },
    result: { content: `gate output\n\n[design-check] ${JSON.stringify({ subcommand: "taste", target: "index.html", ok, saw: ok ? null : "em dash in hero", check: "node gate.mjs index.html" })}` },
  })

  test("a failed design check becomes a loop attempt and a linked design lesson", async () => {
    runLoopAction(root, { action: "start", slug: "ui", task: "polish ui", green: ["true"] }, { git: git() })
    const { deps, calls } = fakeDeps()
    const r = await observeDesignCheck(root, designEvent(false), async () => deps, { git: git() })
    expect(loadContract(root, "ui")?.attempts[0].saw).toBe("em dash in hero")
    expect(r.note).toContain("design check taste failure")
    expect(calls.learned[0].files).toEqual(["index.html"])
    expect(calls.links).toContainEqual([1, "design-check:taste", "design-check", "derived_from"])
    expect(calls.links).toContainEqual([1, "loop:ui", "loop", "derived_from"])
  })

  test("a passing design check offers itself as a green check", async () => {
    const r = await observeDesignCheck(root, designEvent(true))
    expect(r.note).toContain("node gate.mjs index.html")
  })

  test("earlier design lessons are shown on the next design call", async () => {
    const { deps } = fakeDeps()
    deps.recall = async () => [{ id: 7, category: "gotcha", content: "Design check failed (taste on index.html): em dash in hero." }]
    const r = await observeDesignCheck(root, { tool: "design_system", input: { subcommand: "polish" }, result: { content: "" } }, async () => deps)
    expect(r.note).toContain("#7")
  })
})
