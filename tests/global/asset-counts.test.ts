import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(__dirname, "../..")
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), "utf-8")

function dirs(p: string): string[] {
  return fs
    .readdirSync(path.join(ROOT, p), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
}

function walkSkillFiles(dir: string, out: string[] = []): string[] {
  const abs = path.join(ROOT, dir)
  if (!fs.existsSync(abs)) return out
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue
    const rel = path.join(dir, entry.name)
    if (entry.isDirectory()) walkSkillFiles(rel, out)
    else if (entry.name === "SKILL.md") out.push(rel)
  }
  return out
}

describe("asset counts match the README", () => {
  const readme = read("README.md")

  it("skills: 55 global, plugin-bundled, and the distinct total", () => {
    const global = dirs("skills").length
    const pluginNames = new Set(
      walkSkillFiles("plugins").map((p) => path.basename(path.dirname(p)))
    )
    const distinct = new Set([...dirs("skills"), ...pluginNames]).size

    expect(global).toBe(55)
    expect(pluginNames.size).toBeGreaterThan(80)
    expect(readme).toContain(`${global} global, ${pluginNames.size} bundled (${distinct} distinct)`)
  })

  it("tools: registered count includes the hubs library tool", () => {
    const registrar = read("plugins/tools/index.ts")
    // One import per tool module; cache-utils is a helper, never registered.
    const registered = (registrar.match(/from "\.\.\/\.\.\/tools\//g) ?? []).length
    const libraryTool = fs.existsSync(path.join(ROOT, "plugins/hubs/tools/library/index.ts")) ? 1 : 0
    const total = registered + libraryTool

    expect(readme).toContain(`${total} registered through the V2 plugin API`)
  })

  it("agents: one primary plus subagents across three locations", () => {
    const shared = fs.readdirSync(path.join(ROOT, "agents")).filter((f) => f.endsWith(".md")).length
    const hubs = fs.readdirSync(path.join(ROOT, "plugins/hubs/data/agents")).filter((f) => f.endsWith(".md")).length
    const design = fs.readdirSync(path.join(ROOT, "plugins/design-system/agents")).filter((f) => f.endsWith(".md")).length
    const subagents = shared - 1 + hubs + design

    expect(readme).toContain(`${subagents} subagents`)
  })

  it("hub menus and subcommands", () => {
    const registry = JSON.parse(read("plugins/hubs/data/hubs/spec-registry.json"))
    const keys = Object.keys(registry)
    const hubs = new Set(keys.map((k) => k.split("/")[0])).size
    expect(readme).toContain(`${hubs} lifecycle hubs, ${keys.length} subcommands`)
  })
})
