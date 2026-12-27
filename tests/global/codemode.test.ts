import { describe, it, expect } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"
import { loadConfig } from "../helpers/load-config"

/**
 * codemode.test.ts — Code Mode (programmatic tool calling) adoption.
 *
 * Custom plugin tools and MCP tools are called inside `execute` as
 * `tools.<name>(...)`, not on the provider's native tool list. The registration
 * option is per tool, so a single `codemode: false` silently takes a tool back
 * out of the catalog. These assertions catch that drift.
 */

const CONFIG_DIR = path.resolve(__dirname, "..", "..")
const read = (...parts: string[]) => fs.readFileSync(path.join(CONFIG_DIR, ...parts), "utf-8")
const { config } = loadConfig(CONFIG_DIR)!

describe("Code Mode: MCP servers", () => {
  it("keeps every MCP server in Code Mode", () => {
    const servers = ((config.mcp as any)?.servers ?? {}) as Record<string, any>
    expect(Object.keys(servers).length).toBeGreaterThan(0)
    for (const [name, server] of Object.entries(servers)) {
      expect(server.codemode, `${name} opts out of Code Mode`).not.toBe(false)
    }
  })
})

describe("Code Mode: plugin tool registration", () => {
  const entries = [
    ["plugins", "tools", "index.ts"],
    ["plugins", "hubs", "index.ts"],
    ["plugins", "hubs", "tools", "library", "index.ts"],
    ["plugins", "browse", "index.ts"],
    [".opencode", "plugins", "project-info", "index.ts"],
  ]

  it.each(entries)("%s registers no native-only tool", (...parts: string[]) => {
    const src = read(...parts)
    expect(src).not.toMatch(/options:\s*\{\s*codemode:\s*false\s*\}/)
  })

  it("pins the core tools whose signatures rules and agents rely on", () => {
    const src = read("plugins", "tools", "index.ts")
    expect(src).toMatch(/codemode:\s*PINNED\.has\(tool\.name\)\s*\?\s*\{\s*pinned:\s*true\s*\}\s*:\s*true/)

    const pinned = [
      "agentContext",
      "artifacts",
      "codeSearch",
      "conf-edit",
      "graphQuery",
      "json-edit",
      "listAgents",
      "loadSkill",
      "modeState",
      "multi-edit",
      "regex-edit",
      "runSkillScript",
      "taskTodos",
      "yaml-edit",
    ]
    const block = /const PINNED = new Set\(\[([\s\S]*?)\]\)/.exec(src)?.[1] ?? ""
    for (const name of pinned) {
      expect(block, `${name} is no longer pinned`).toContain(`"${name}"`)
    }
  })

  it("pins hubMenu, the entry point for every hub command", () => {
    const hubs = read("plugins", "hubs", "index.ts")
    expect(hubs).toMatch(/name:\s*"hubMenu",\s*\n\s*options:\s*\{\s*codemode:\s*\{\s*pinned:\s*true\s*\}\s*\}/)
  })

  it("leaves built-in tools native (full_codemode WIP flag off)", () => {
    const experimental = (config.experimental ?? {}) as Record<string, unknown>
    expect(experimental.full_codemode).not.toBe(true)
  })
})
