import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import taskTodos from "../../tools/task-todos"
import modeState from "../../tools/mode-state"
import agentContext from "../../tools/agent-context"

/**
 * Both tools are small state machines that other skills drive by convention.
 * They had no behavioural coverage: only tool-shape assertions. The cases below
 * cover the transitions and the inputs that used to crash or silently no-op.
 */

let root: string
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "state-tools-"))
})
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

const runTodo = async (args: any): Promise<any> =>
  JSON.parse((await taskTodos.execute({ ...args }, { directory: root } as any)).content)

const runMode = async (args: any): Promise<any> =>
  JSON.parse((await modeState.execute({ ...args }, { directory: root, sessionID: "ses_x" } as any)).content)

const runCtx = async (args: any): Promise<any> =>
  JSON.parse((await agentContext.execute({ ...args }, { directory: root } as any)).content)

const todoFile = (): string => path.join(root, ".opencode", "state", "todos.json")

describe("taskTodos", () => {
  it("creates a list from strings and objects with defaults", async () => {
    const r = await runTodo({ action: "create", items: ["one", { content: "two", priority: "high" }] })
    expect(r.created).toBe(2)
    const todos = JSON.parse(fs.readFileSync(todoFile(), "utf-8")).todos
    expect(todos[0]).toEqual({ content: "one", status: "pending", priority: "medium" })
    expect(todos[1]).toEqual({ content: "two", status: "pending", priority: "high" })
  })

  it("adds a single item and appends to an existing list", async () => {
    await runTodo({ action: "create", items: ["one"] })
    const r = await runTodo({ action: "add", content: "two" })
    expect(r.added).toBe(1)
    expect(r.total).toBe(2)
    expect((await runTodo({ action: "get" })).todos.map((t: any) => t.content)).toEqual(["one", "two"])
  })

  it("refuses an add with neither content nor items instead of reporting a phantom one", async () => {
    await runTodo({ action: "create", items: ["one"] })
    const r = await runTodo({ action: "add" })
    expect(r.error).toMatch(/content or items required/)
    expect((await runTodo({ action: "get" })).todos).toHaveLength(1)
  })

  it("adds an array of items and reports the real count", async () => {
    const r = await runTodo({ action: "add", items: ["a", "b", "c"] })
    expect(r.added).toBe(3)
    expect(r.total).toBe(3)
  })

  it("updates by index and by content", async () => {
    await runTodo({ action: "create", items: ["one", "two"] })
    const byIndex = await runTodo({ action: "update", index: 0, status: "completed" })
    expect(byIndex.updated).toBe(0)
    const byContent = await runTodo({ action: "update", content: "two", status: "in_progress", priority: "high" })
    expect(byContent.task).toEqual({ content: "two", status: "in_progress", priority: "high" })
  })

  it("rejects an out-of-range or negative index without touching the list", async () => {
    await runTodo({ action: "create", items: ["one", "two"] })
    for (const index of [-2, 5]) {
      const r = await runTodo({ action: "update", index, status: "completed" })
      expect(r.error, `index ${index}`).toMatch(/Task not found/)
    }
    expect((await runTodo({ action: "get" })).todos.map((t: any) => t.status)).toEqual(["pending", "pending"])
  })

  it("rejects an invalid status or priority and leaves the item unchanged", async () => {
    await runTodo({ action: "create", items: ["one"] })
    expect((await runTodo({ action: "update", index: 0, status: "finished" })).error).toMatch(/Invalid status/)
    expect((await runTodo({ action: "update", index: 0, priority: "urgent" })).error).toMatch(/Invalid priority/)
    expect((await runTodo({ action: "get" })).todos[0]).toEqual({ content: "one", status: "pending", priority: "medium" })
  })

  it("next returns the first pending item, then falls back to in-progress", async () => {
    await runTodo({ action: "create", items: ["one", "two"] })
    expect((await runTodo({ action: "next" })).content).toBe("one")
    await runTodo({ action: "update", index: 0, status: "in_progress" })
    expect((await runTodo({ action: "next" })).content).toBe("two")
    await runTodo({ action: "update", index: 1, status: "completed" })
    expect((await runTodo({ action: "next" })).content).toBe("one")
  })

  it("next reports completion when nothing is left", async () => {
    await runTodo({ action: "create", items: ["one"] })
    await runTodo({ action: "update", index: 0, status: "completed" })
    expect((await runTodo({ action: "next" })).message).toMatch(/All tasks completed/)
  })

  it("summary counts by status and outstanding high priority", async () => {
    await runTodo({
      action: "create",
      items: [
        { content: "a", status: "completed", priority: "high" },
        { content: "b", status: "pending", priority: "high" },
        { content: "c", status: "in_progress", priority: "low" },
        { content: "d", status: "cancelled", priority: "low" },
      ],
    })
    const s = await runTodo({ action: "summary" })
    expect(s).toMatchObject({ total: 4, pending: 1, inProgress: 1, completed: 1, cancelled: 1, high: 1 })
  })

  it("clear empties the list", async () => {
    await runTodo({ action: "create", items: ["one"] })
    expect((await runTodo({ action: "clear" })).cleared).toBe(true)
    expect((await runTodo({ action: "get" })).todos).toEqual([])
  })

  it("treats a corrupt store as an empty list rather than throwing", async () => {
    fs.mkdirSync(path.dirname(todoFile()), { recursive: true })
    fs.writeFileSync(todoFile(), "{ not json")
    expect((await runTodo({ action: "get" })).todos).toEqual([])
  })
})

describe("modeState", () => {
  const stateFile = (mode: string): string => path.join(root, ".opencode", "state", `${mode}-state.json`)

  it("starts a mode with the prompt and session recorded", async () => {
    const r = await runMode({ action: "start", mode: "autopilot", prompt: "do the thing" })
    expect(r.started).toBe("autopilot")
    const state = JSON.parse(fs.readFileSync(stateFile("autopilot"), "utf-8"))
    expect(state.active).toBe(true)
    expect(state.prompt).toBe("do the thing")
    expect(state.session_id).toBe("ses_x")
  })

  it("seeds ralph with iteration and ultrawork with a reinforcement count", async () => {
    await runMode({ action: "start", mode: "ralph", prompt: "loop" })
    expect(JSON.parse(fs.readFileSync(stateFile("ralph"), "utf-8")).iteration).toBe(1)
    await runMode({ action: "start", mode: "ultrawork", prompt: "go wide" })
    expect(JSON.parse(fs.readFileSync(stateFile("ultrawork"), "utf-8")).reinforcement_count).toBe(0)
  })

  it("requires a prompt to start and a supported mode", async () => {
    expect((await runMode({ action: "start", mode: "autopilot" })).error).toMatch(/Prompt required/)
    expect((await runMode({ action: "start", mode: "nonsense", prompt: "x" })).error).toMatch(/Supported/)
  })

  it("stops a running mode and records completion", async () => {
    await runMode({ action: "start", mode: "team", prompt: "x" })
    const stopped = await runMode({ action: "stop", mode: "team" })
    expect(stopped.stopped).toBe("team")
    const state = JSON.parse(fs.readFileSync(stateFile("team"), "utf-8"))
    expect(state.active).toBe(false)
    expect(state.completed_at).toBeTruthy()
  })

  it("reports a stop for a mode that was never started", async () => {
    expect((await runMode({ action: "stop", mode: "team" })).error).toMatch(/No active team mode/)
  })

  it("status reports inactive for an unstarted mode", async () => {
    expect(await runMode({ action: "status", mode: "ralph" })).toEqual({ active: false, mode: "ralph" })
  })

  it("updates phase, iteration and arbitrary data", async () => {
    await runMode({ action: "start", mode: "ralph", prompt: "x" })
    const updated = await runMode({ action: "update", mode: "ralph", phase: "build", iteration: 3, data: { note: "n" } })
    expect(updated.state.current_phase).toBe("build")
    expect(updated.state.iteration).toBe(3)
    expect(updated.state.note).toBe("n")
  })

  it("lists only active modes", async () => {
    await runMode({ action: "start", mode: "ralph", prompt: "x" })
    await runMode({ action: "start", mode: "team", prompt: "y" })
    await runMode({ action: "stop", mode: "team" })
    const list = await runMode({ action: "list-active" })
    expect(list.count).toBe(1)
    expect(list.activeModes[0].mode).toBe("ralph")
  })

  it("refuses a mode name that is not supported, on every action", async () => {
    // "mode" becomes "<mode>-state.json"; a traversal would write outside state.
    for (const action of ["start", "stop", "status", "update", "progress"]) {
      const r = await runMode({ action, mode: "../../escape", prompt: "x" })
      expect(r.error, action).toMatch(/Unknown mode/)
    }
    expect(fs.existsSync(path.join(root, "..", "escape-state.json"))).toBe(false)
  })

  it("progress reports elapsed minutes and iteration", async () => {
    await runMode({ action: "start", mode: "ralph", prompt: "x" })
    const p = await runMode({ action: "progress", mode: "ralph" })
    expect(p.active).toBe(true)
    expect(p.iteration).toBe(1)
    expect(p.duration).toBeGreaterThanOrEqual(0)
  })

  it("treats a corrupt state file as no state", async () => {
    fs.mkdirSync(path.dirname(stateFile("ralph")), { recursive: true })
    fs.writeFileSync(stateFile("ralph"), "{ not json")
    expect((await runMode({ action: "status", mode: "ralph" })).active).toBe(false)
  })
})

describe("agentContext", () => {
  it("round-trips project memory and the notepad", async () => {
    await runCtx({ action: "update-memory", data: { stack: ["ts"] } })
    await runCtx({ action: "update-notepad", data: "note text" })
    const ctx = await runCtx({ action: "get" })
    expect(ctx.projectMemory).toEqual({ stack: ["ts"] })
    expect(ctx.notepad).toBe("note text")
  })

  it("clears a mode state file", async () => {
    const dir = path.join(root, ".opencode", "state")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "ralph-state.json"), JSON.stringify({ active: true }))
    expect((await runCtx({ action: "clear-mode", mode: "ralph" })).cleared).toBe("ralph")
    expect(fs.existsSync(path.join(dir, "ralph-state.json"))).toBe(false)
  })

  it("refuses a traversal mode name instead of unlinking outside state", async () => {
    const outside = path.join(root, "victim-state.json")
    fs.writeFileSync(outside, "keep")
    const r = await runCtx({ action: "clear-mode", mode: "../victim" })
    expect(r.error).toMatch(/Invalid mode name/)
    expect(fs.existsSync(outside)).toBe(true)
  })
})
