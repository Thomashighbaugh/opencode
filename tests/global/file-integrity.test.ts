import { describe, it, expect } from "vitest"
import * as fs from "fs"
import * as path from "path"
import { loadConfig } from "../helpers/load-config"
import { resolveInstruction, resolvePlugin, scanEntities } from "../helpers/resolve-refs"
import { isLegacySkill } from "../helpers/legacy-skills"

/**
 * file-integrity.test.ts — "declared" means "resolves to real content".
 *
 * The first version of this file read a directory and then asserted that the
 * files it had just read existed. That cannot fail unless the filesystem lies,
 * and it passed while files were empty, truncated, or missing the frontmatter
 * that makes them loadable. Every assertion below now checks a property of the
 * content: a resolved path, a parseable frontmatter block, a body long enough
 * to be an instruction rather than a stub.
 */

const CONFIG_DIR = path.resolve(__dirname, "..", "..")
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/
/** Shared tool libraries, not tool definitions. */
const LIBRARY_TOOL_FILES = new Set(["cache-utils.ts", "types.ts", "paths.ts"])

function frontmatterOf(raw: string): string | null {
  return raw.match(FRONTMATTER)?.[1] ?? null
}

/** Body text with the frontmatter block removed. */
function bodyOf(raw: string): string {
  return raw.replace(FRONTMATTER, "").trim()
}

function fieldOf(fm: string, key: string): string | null {
  return fm.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]?.trim() ?? null
}

describe("file integrity", () => {
  const configRoot = loadConfig(CONFIG_DIR)
  if (!configRoot) throw new Error(`No opencode.json(c) in ${CONFIG_DIR}`)
  const { config, configDir } = configRoot

  describe("instructions files", () => {
    const instructions = (config.instructions as string[]) ?? []

    it("declares at least one instructions file", () => {
      expect(instructions.length).toBeGreaterThan(0)
    })

    it("does not register the same instruction twice", () => {
      const seen = new Map<string, number>()
      for (const p of instructions) seen.set(p, (seen.get(p) ?? 0) + 1)
      const dupes = [...seen].filter(([, n]) => n > 1).map(([p]) => p)
      expect(dupes, `instructions registered more than once: ${dupes.join(", ")}`).toEqual([])
    })

    it.each(instructions)("instruction resolves and carries content: %s", (instPath: string) => {
      const resolved = resolveInstruction(instPath, configDir)
      expect(resolved, `Instruction not found: ${instPath}`).toBeTruthy()
      // A path that escapes the config dir means resolveInstruction silently
      // fell back to the global config, and the file this repo thinks it loads
      // is not the one OpenCode loads.
      expect(
        path.resolve(resolved!).startsWith(path.resolve(configDir) + path.sep),
        `Instruction ${instPath} resolved outside the config dir: ${resolved}`,
      ).toBe(true)
      const raw = fs.readFileSync(resolved!, "utf-8")
      expect(raw.trim().length, `${instPath} is empty`).toBeGreaterThan(200)
    })
  })

  describe("plugin paths", () => {
    const plugins = (config.plugins as string[]) ?? (config.plugin as string[]) ?? []

    it("declares at least one plugin", () => {
      expect(plugins.length).toBeGreaterThan(0)
    })

    it.each(plugins)("plugin resolves to a loadable entrypoint: %s", (pluginPath: string) => {
      const resolved = resolvePlugin(pluginPath, configDir)
      expect(resolved, `Plugin not found: ${pluginPath}`).toBeTruthy()
      if (resolved!.startsWith("@")) return // npm package, resolved by the host
      const stat = fs.statSync(resolved!)
      if (stat.isDirectory()) {
        // A directory plugin without an index or a package manifest is a path
        // that exists and loads nothing.
        const entry = ["index.ts", "index.js", "package.json"].find((f) =>
          fs.existsSync(path.join(resolved!, f)),
        )
        expect(entry, `${pluginPath} has no index.ts, index.js, or package.json`).toBeTruthy()
      }
    })
  })

  describe("agent files", () => {
    const agents = scanEntities("agent", CONFIG_DIR)

    it("finds at least one agent file", () => {
      expect(agents.length).toBeGreaterThan(0)
    })

    it.each(agents)("agent $name has frontmatter and an instruction body", ({ name, path: agentPath }) => {
      const raw = fs.readFileSync(agentPath, "utf-8")
      const fm = frontmatterOf(raw)
      expect(fm, `${name}: no frontmatter, so the agent has no description`).toBeTruthy()
      expect(fieldOf(fm!, "description"), `${name}: no description`).toBeTruthy()
      // Shape validation lives in feature-package; this asserts the file is an
      // instruction and not a stub with frontmatter and nothing under it.
      expect(bodyOf(raw).length, `${name}: body is too short to be a prompt`).toBeGreaterThan(200)
    })
  })

  describe("skill files", () => {
    const skills = scanEntities("skill", CONFIG_DIR)

    it("finds at least one skill", () => {
      expect(skills.length).toBeGreaterThan(0)
    })

    it.each(skills)("skill $name is loadable or a declared legacy directory", ({ name, path: skillPath }) => {
      const raw = fs.readFileSync(skillPath, "utf-8")
      const fm = frontmatterOf(raw)
      if (isLegacySkill(name)) {
        expect(fm, `${name} is on the legacy allowlist but now has frontmatter — remove it from the list`).toBeNull()
        expect(bodyOf(raw).length, `${name}: legacy SKILL.md is empty`).toBeGreaterThan(100)
        return
      }
      expect(fm, `${name}: no frontmatter, so the loader cannot see this skill`).toBeTruthy()
      expect(fieldOf(fm!, "description"), `${name}: no frontmatter description`).toBeTruthy()
      expect(bodyOf(raw).length, `${name}: body is empty`).toBeGreaterThan(100)
    })
  })

  describe("tool files", () => {
    const toolsDir = path.join(CONFIG_DIR, "tools")
    const toolFiles = fs
      .readdirSync(toolsDir)
      .filter((f) => f.endsWith(".ts") && !LIBRARY_TOOL_FILES.has(f))
      .map((f) => ({ name: f.replace(/\.ts$/, ""), path: path.join(toolsDir, f) }))

    it("finds at least one tool file", () => {
      expect(toolFiles.length).toBeGreaterThan(0)
    })

    it.each(toolFiles)("tool $name is a definition with a name, schema and executor", ({ name, path: toolPath }) => {
      const raw = fs.readFileSync(toolPath, "utf-8")
      expect(raw, `${name}: no default export`).toMatch(/export\s+default\s*\{/)
      expect(raw, `${name}: does not satisfy ToolDefinition`).toMatch(/satisfies\s+ToolDefinition/)
      const def = raw.slice(raw.indexOf("export default"))
      // Without a name the registration has nothing to register; without an
      // input schema the host cannot validate args; without execute the tool
      // advertises itself and does nothing.
      expect(def, `${name}: no name field`).toMatch(/^\s*name:\s*["'`][^"'`]+["'`]/m)
      expect(def, `${name}: no description field`).toMatch(/^\s*description:\s*/m)
      expect(def, `${name}: no input schema wired into the definition`).toMatch(/^\s*input,\s*$/m)
      expect(def, `${name}: no execute function`).toMatch(/\bexecute\s*\(/)
    })
  })

  describe("rule files", () => {
    const rulesDir = path.join(CONFIG_DIR, "rules")
    // AGENTS.md is the on-demand rules index, not a rule.
    const ruleFiles = fs
      .readdirSync(rulesDir)
      .filter((f) => f.endsWith(".md") && f !== "AGENTS.md")
      .map((f) => ({ name: f.replace(/\.md$/, ""), path: path.join(rulesDir, f) }))

    it("finds at least one rule file", () => {
      expect(ruleFiles.length).toBeGreaterThan(0)
    })

    it.each(ruleFiles)("rule $name declares matching frontmatter and a body", ({ name, path: rulePath }) => {
      const raw = fs.readFileSync(rulePath, "utf-8")
      const fm = frontmatterOf(raw)
      expect(fm, `${name}: no frontmatter`).toBeTruthy()
      // The graph indexes rules by frontmatter name; a mismatch puts the rule
      // under a node id that nothing referencing the filename resolves to.
      expect(fieldOf(fm!, "name"), `${name}: frontmatter name does not match the filename`).toBe(name)
      expect(fieldOf(fm!, "description"), `${name}: no description`).toBeTruthy()
      expect(bodyOf(raw).length, `${name}: body is empty`).toBeGreaterThan(100)
    })
  })
})
