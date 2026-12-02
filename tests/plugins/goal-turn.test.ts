import { afterEach, beforeEach, describe, expect, test } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"

import { parseV2Turn } from "../../plugins/hooks/goal-turn"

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

