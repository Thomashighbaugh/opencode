import { afterEach, beforeEach, describe, expect, test } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"

import { loopGate, parseV2Turn } from "../../plugins/hooks/goal-turn"

describe("parseV2Turn", () => {
  test("joins text parts and counts tool parts, ignoring reasoning", () => {
    const data = JSON.stringify({
      content: [
        { type: "reasoning", text: "thinking" },
        { type: "tool", name: "shell" },
        { type: "text", text: "[goal:evidence] 214/214 pass" },
        { type: "tool", name: "read" },
        { type: "text", text: "[goal:complete]" },
      ],
    })
    expect(parseV2Turn("m1", data)).toEqual({
      messageID: "m1",
      text: "[goal:evidence] 214/214 pass\n[goal:complete]\n",
      tokens: 0,
      tools: 2,
    })
  })

  test("bad or empty data", () => {
    expect(parseV2Turn("m", "{not json")).toBeNull()
    expect(parseV2Turn("m", "")).toEqual({ messageID: "m", text: "", tokens: 0, tools: 0 })
  })
})

describe("loopGate", () => {
  let root = ""
  const loop = () => path.join(root, ".opencode", "state", "loop")
  beforeEach(() => {
    fs.mkdirSync("/tmp/opencode", { recursive: true })
    root = fs.mkdtempSync(path.join("/tmp/opencode", "goal-gate-"))
  })
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

  test("no loop state means no gate", () => {
    expect(loopGate(root)).toBeNull()
  })

  test("an open active contract refuses completion and names it", () => {
    fs.mkdirSync(loop(), { recursive: true })
    fs.writeFileSync(path.join(loop(), "active.json"), JSON.stringify({ slug: "fix-482" }))
    fs.writeFileSync(path.join(loop(), "fix-482.json"), JSON.stringify({ version: 1, slug: "fix-482", outcome: null }))
    expect(loopGate(root)).toMatch(/fix-482.*still open/)
  })

  test("a settled contract does not gate", () => {
    fs.mkdirSync(loop(), { recursive: true })
    fs.writeFileSync(path.join(loop(), "active.json"), JSON.stringify({ slug: "done" }))
    fs.writeFileSync(path.join(loop(), "done.json"), JSON.stringify({ version: 1, slug: "done", outcome: "green" }))
    expect(loopGate(root)).toBeNull()
  })

  test("a slug that could escape the directory is ignored", () => {
    fs.mkdirSync(loop(), { recursive: true })
    fs.writeFileSync(path.join(loop(), "active.json"), JSON.stringify({ slug: "../../x" }))
    expect(loopGate(root)).toBeNull()
  })
})
