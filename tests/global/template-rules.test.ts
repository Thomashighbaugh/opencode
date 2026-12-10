import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(__dirname, "../..")
const TEMPLATES = path.join(ROOT, "templates/projects")
const RULES = path.join(ROOT, "rules")

/**
 * Archetype scaffolds carry copies of rules/. A copy that drifts ships stale
 * guidance to every project scaffolded from that archetype. Sixteen of the
 * forty-three copies had drifted before this test existed.
 */
describe("template rule copies do not drift from rules/", () => {
  const archetypes = fs.existsSync(TEMPLATES)
    ? fs.readdirSync(TEMPLATES, { withFileTypes: true }).filter((d) => d.isDirectory())
    : []

  it("every copy is byte-identical to its source", () => {
    const drifted: string[] = []

    for (const archetype of archetypes) {
      const dir = path.join(TEMPLATES, archetype.name, "rules")
      if (!fs.existsSync(dir)) continue
      for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
        const source = path.join(RULES, file)
        if (!fs.existsSync(source)) continue
        const copy = fs.readFileSync(path.join(dir, file), "utf-8")
        if (copy !== fs.readFileSync(source, "utf-8")) {
          drifted.push(`templates/projects/${archetype.name}/rules/${file}`)
        }
      }
    }

    expect(drifted, `drifted copies: ${drifted.length}`).toEqual([])
  })
})
