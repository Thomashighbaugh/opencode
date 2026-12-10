import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(__dirname, "../..")
const HUBS = path.join(ROOT, "plugins/hubs/data/hubs")
const REGISTRY = path.join(HUBS, "spec-registry.json")

/**
 * spec-registry.json is generated from the spec files and committed. If a spec
 * is added or renamed without regenerating it, the menu silently loses the
 * subcommand. This test is the freshness check.
 */
describe("spec registry matches the spec files", () => {
  const registry = JSON.parse(fs.readFileSync(REGISTRY, "utf-8")) as Record<string, unknown>

  it("every subcommand spec has a registry entry", () => {
    const missing: string[] = []
    for (const hub of fs.readdirSync(HUBS, { withFileTypes: true })) {
      if (!hub.isDirectory()) continue
      for (const file of fs.readdirSync(path.join(HUBS, hub.name))) {
        if (!file.endsWith(".ts") || file === "index.ts") continue
        const key = `${hub.name}/${file.replace(/\.ts$/, "")}`
        if (!(key in registry)) missing.push(key)
      }
    }
    expect(missing, `specs missing from registry: ${missing.join(", ")}`).toEqual([])
  })

  it("every registry entry has a spec file", () => {
    const orphaned = Object.keys(registry).filter(
      (key) => !fs.existsSync(path.join(HUBS, `${key}.ts`))
    )
    expect(orphaned, `registry entries with no spec: ${orphaned.join(", ")}`).toEqual([])
  })
})
