/**
 * Comprehensive tests for the design-system plugin.
 *
 * Covers: config defaults + env overrides, menu items (all subcommands,
 * categories, ordering, unique ids), action dispatch mapping
 * (design/taste/skill/agent/inline), isDesignCmd, expandSubcommand
 * full definitions, executeSubcommand (inline design-md creation, agent
 * dispatch, error paths), formatMenu grouping.
 */

import { describe, test, expect } from "bun:test"
import * as fs from "fs"
import * as path from "path"
import { config } from "../src/config.ts"
import {
  buildMenuItems,
  formatMenu,
  expandSubcommand,
  actionFor,
  isDesignCmd,
} from "../src/menu.ts"
import { executeSubcommand, setProjectRoot, listMenuItems } from "../src/actions.ts"

// ── Config ──────────────────────────────────────────────────────────────

describe("config defaults", () => {
  test("all feature flags default true", () => {
    const cfg = config()
    expect(cfg.tasteGate).toBe(true)
    expect(cfg.designCommands).toBe(true)
    expect(cfg.agentDelegation).toBe(true)
    expect(cfg.skillDelegation).toBe(true)
  })

  test("flags overridable via env", () => {
    const origTaste = process.env.DESIGN_TASTE_GATE
    const origImp = process.env.DESIGN_COMMANDS
    process.env.DESIGN_TASTE_GATE = "false"
    process.env.DESIGN_COMMANDS = "false"
    expect(config().tasteGate).toBe(false)
    expect(config().designCommands).toBe(false)
    if (origTaste === undefined) delete process.env.DESIGN_TASTE_GATE
    else process.env.DESIGN_TASTE_GATE = origTaste
    if (origImp === undefined) delete process.env.DESIGN_COMMANDS
    else process.env.DESIGN_COMMANDS = origImp
  })

  test("any non-'false' value is treated as true", () => {
    const orig = process.env.DESIGN_TASTE_GATE
    process.env.DESIGN_TASTE_GATE = "0"
    expect(config().tasteGate).toBe(true)
    process.env.DESIGN_TASTE_GATE = "yes"
    expect(config().tasteGate).toBe(true)
    if (orig === undefined) delete process.env.DESIGN_TASTE_GATE
    else process.env.DESIGN_TASTE_GATE = orig
  })
})

// ── Menu items ──────────────────────────────────────────────────────────

describe("menu items", () => {
  test("returns exactly 31 subcommands", () => {
    const items = buildMenuItems()
    expect(items.length).toBe(31)
  })

  test("every item has id, label, detail, category", () => {
    for (const it of buildMenuItems()) {
      expect(typeof it.id).toBe("string")
      expect(typeof it.label).toBe("string")
      expect(typeof it.detail).toBe("string")
      expect(typeof it.category).toBe("string")
      expect(it.id.length).toBeGreaterThan(0)
    }
  })

  test("subcommand ids are unique lowercase kebab-case", () => {
    const ids = buildMenuItems().map((it) => it.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  })

  test("all expected design subcommand IDs present (no prefix)", () => {
    const ids = new Set(buildMenuItems().map((it) => it.id))
    const expected = [
      "shape", "init", "document", "extract",
      "critique", "audit",
      "polish", "bolder", "quieter", "distill", "harden", "onboard",
      "animate", "colorize", "typeset", "layout", "delight", "overdrive",
      "clarify", "adapt", "optimize",
      "live", "generate",
    ]
    for (const id of expected) expect(ids.has(id)).toBe(true)
  })

  test("taste subcommands present", () => {
    const ids = new Set(buildMenuItems().map((it) => it.id))
    expect(ids.has("taste")).toBe(true)
    expect(ids.has("design-md")).toBe(true)
  })

  test("no menu entry advertises a deprecated alias", () => {
    // A menu is a list of things that work. An entry whose own description
    // says "deprecated" is a command the user can pick and get nothing for,
    // occupying a slot and a line of dialog to say so.
    for (const it of buildMenuItems()) {
      expect(it.detail.toLowerCase(), `${it.id} is still offered as deprecated`).not.toContain("deprecated")
    }
  })

  test("delegation subcommands present", () => {
    const ids = new Set(buildMenuItems().map((it) => it.id))
    expect(ids.has("redesign")).toBe(true)
    expect(ids.has("icon")).toBe(true)
    expect(ids.has("designer")).toBe(true)
    expect(ids.has("frontend-design")).toBe(true)
  })

  test("no docs commands (docs/readme/writer/agents-md live in knowledge-hub)", () => {
    const ids = new Set(buildMenuItems().map((it) => it.id))
    expect(ids.has("docs")).toBe(false)
    expect(ids.has("readme")).toBe(false)
    expect(ids.has("writer")).toBe(false)
    expect(ids.has("agents-md")).toBe(false)
  })

  test("categories cover all expected groups", () => {
    const cats = new Set(buildMenuItems().map((it) => it.category))
    expect(cats).toEqual(
      new Set(["Steer", "Evaluate", "Refine", "Enhance", "Fix", "Iterate", "Taste", "Social", "Delegation"]),
    )
  })

  test("ordering: Steer first, Delegation last", () => {
    const items = buildMenuItems()
    const firstCat = items[0]?.category
    const lastCat = items[items.length - 1]?.category
    expect(firstCat).toBe("Steer")
    expect(lastCat).toBe("Delegation")
  })

  test("no subcommand detail carries vendor branding", () => {
    for (const it of buildMenuItems()) {
      expect(it.detail.toLowerCase()).not.toContain("impeccable")
    }
  })

  test("listMenuItems equals buildMenuItems", () => {
    expect(listMenuItems()).toEqual(buildMenuItems())
  })
})

// ── formatMenu ──────────────────────────────────────────────────────────

describe("formatMenu", () => {
  test("groups items under category headers", () => {
    const out = formatMenu(buildMenuItems())
    for (const cat of ["Steer", "Evaluate", "Refine", "Enhance", "Fix", "Iterate", "Taste", "Social", "Delegation"]) {
      expect(out).toContain(`\n## ${cat}`)
    }
  })

  test("lists every item as a bullet", () => {
    const out = formatMenu(buildMenuItems())
    for (const it of buildMenuItems()) {
      expect(out).toContain(`• ${it.label} -`)
    }
  })
})

// ── isDesignCmd ─────────────────────────────────────────────────────

describe("isDesignCmd", () => {
  test("returns true for every design command", () => {
    const design = [
      "shape", "init", "document", "extract", "critique", "audit", "polish",
      "bolder", "quieter", "distill", "harden", "onboard", "animate",
      "colorize", "typeset", "layout", "delight", "overdrive", "clarify",
      "adapt", "optimize", "live", "generate",
    ]
    for (const id of design) expect(isDesignCmd(id)).toBe(true)
  })

  test("returns false for non-design commands", () => {
    expect(isDesignCmd("taste")).toBe(false)
    expect(isDesignCmd("design-md")).toBe(false)
    expect(isDesignCmd("redesign")).toBe(false)
    expect(isDesignCmd("designer")).toBe(false)
    expect(isDesignCmd("nonexistent")).toBe(false)
  })
})

describe("bundled playbook", () => {
  const pluginDir = path.resolve(import.meta.dir, "..")
  const skill = fs.readFileSync(path.join(pluginDir, "src", "design-skill.md"), "utf-8")

  test("every bundled reference link resolves", () => {
    // The skill shipped with 30 links into a reference tree that was never
    // added: an agent following the playbook would read files that do not
    // exist. Only link what is actually bundled.
    const links = [...skill.matchAll(/\]\((design-reference\/[^)]+)\)/g)].map((m) => m[1])
    expect(links.length).toBeGreaterThan(0)
    for (const rel of links) {
      expect(fs.existsSync(path.join(pluginDir, "src", rel)), `dead reference: ${rel}`).toBe(true)
    }
  })

  test("no link points outside the bundled design-reference tree", () => {
    const dead = [...skill.matchAll(/\]\(reference\/[^)]+\)/g)].map((m) => m[0])
    expect(dead, `links to a tree that is not bundled: ${dead.join(", ")}`).toEqual([])
  })
})

// ── actionFor dispatch ──────────────────────────────────────────────────

describe("actionFor", () => {
  test("taste maps to taste gate command", () => {
    expect(actionFor("taste")).toEqual({ type: "taste", command: "gate" })
  })

  test("design-md maps to inline design-md command", () => {
    expect(actionFor("design-md")).toEqual({ type: "inline", command: "design-md" })
  })

  test("every design command maps to type design with target=id", () => {
    const design = [
      "shape", "init", "document", "extract", "critique", "audit", "polish",
      "bolder", "quieter", "distill", "harden", "onboard", "animate",
      "colorize", "typeset", "layout", "delight", "overdrive", "clarify",
      "adapt", "optimize", "live", "generate",
    ]
    for (const id of design) {
      expect(actionFor(id)).toEqual({ type: "design", target: id })
    }
  })

  test("redesign maps to skill redesign-existing-projects", () => {
    expect(actionFor("redesign")).toEqual({
      type: "skill",
      skill: "redesign-existing-projects",
    })
  })

  test("icon maps to skill icon-generator", () => {
    expect(actionFor("icon")).toEqual({ type: "skill", skill: "icon-generator" })
  })

  test("designer maps to agent @designer", () => {
    expect(actionFor("designer")).toEqual({ type: "agent", agent: "@designer" })
  })

  test("frontend-design maps to agent @frontend-design", () => {
    expect(actionFor("frontend-design")).toEqual({ type: "agent", agent: "@frontend-design" })
  })

  test("unknown id maps to inline with command=id", () => {
    expect(actionFor("unknown-cmd")).toEqual({ type: "inline", command: "unknown-cmd" })
  })
})

// ── expandSubcommand ────────────────────────────────────────────────────

describe("expandSubcommand", () => {
  test("returns null for unknown subcommand", () => {
    expect(expandSubcommand("nope")).toBeNull()
    expect(expandSubcommand("")).toBeNull()
  })

  test("returns full definition for every subcommand", () => {
    for (const it of buildMenuItems()) {
      const def = expandSubcommand(it.id)
      expect(def).not.toBeNull()
      expect(def!).toContain(`${it.label} - ${it.id}`)
      expect(def!).toContain(`Category: ${it.category}`)
      expect(def!).toContain(`Description: ${it.detail}`)
      expect(def!).toContain("## Action")
      expect(def!).toContain(`Type:`)
    }
  })

  test("design definition includes Target", () => {
    const def = expandSubcommand("shape")
    expect(def).toContain("Target: shape")
  })

  test("skill definition includes Skill", () => {
    const def = expandSubcommand("redesign")
    expect(def).toContain("Skill: redesign-existing-projects")
  })

  test("agent definition includes Agent", () => {
    const def = expandSubcommand("designer")
    expect(def).toContain("Agent: @designer")
  })

  test("taste definition includes Command: gate", () => {
    const def = expandSubcommand("taste")
    expect(def).toContain("Command: gate")
  })

  test("design-md definition includes Command: design-md", () => {
    const def = expandSubcommand("design-md")
    expect(def).toContain("Command: design-md")
  })
})

// ── executeSubcommand ───────────────────────────────────────────────────

describe("executeSubcommand", () => {
  const tmpDir = fs.mkdtempSync(path.join("/tmp", "design-system-test-"))

  test("design-md inline creates DESIGN.md at project root", () => {
    setProjectRoot(tmpDir)
    const result = executeSubcommand("design-md")
    expect(result.ok).toBe(true)
    expect(fs.existsSync(path.join(tmpDir, "DESIGN.md"))).toBe(true)
    const content = fs.readFileSync(path.join(tmpDir, "DESIGN.md"), "utf-8")
    expect(content).toContain("# DESIGN.md")
    expect(content).toContain("Page Type & Site Kind")
    expect(content).toContain("Generated by /design-system design-md")
    // cleanup
    fs.rmSync(path.join(tmpDir, "DESIGN.md"))
  })

  test("design-md inline creates DESIGN.md at target path", () => {
    setProjectRoot(tmpDir)
    const target = path.join(tmpDir, "custom", "DESIGN.md")
    fs.mkdirSync(path.dirname(target), { recursive: true })
    const result = executeSubcommand("design-md", target)
    expect(result.ok).toBe(true)
    expect(fs.existsSync(target)).toBe(true)
    fs.rmSync(target, { recursive: true })
  })

  test("agent dispatch for designer returns instructions", () => {
    const result = executeSubcommand("designer")
    expect(result.ok).toBe(true)
    expect(result.output).toContain("Dispatch to @designer")
    expect(result.output).toContain("Designer agent")
    expect(result.output).toContain("Subcommand: designer")
  })

  test("agent dispatch for frontend-design returns instructions", () => {
    const result = executeSubcommand("frontend-design")
    expect(result.ok).toBe(true)
    expect(result.output).toContain("Dispatch to @frontend-design")
    expect(result.output).toContain("Subcommand: frontend-design")
  })

  test("unknown inline command returns error", () => {
    const result = executeSubcommand("not-a-real-command")
    expect(result.ok).toBe(false)
    expect(result.error).toContain("Unknown inline command")
  })

  test("design command dispatches to the skill", () => {
    const result = executeSubcommand("shape")
    expect(result.ok).toBe(true)
    expect(result.output).toContain("design")
    expect(result.output).toContain("shape")
  })

  test("taste attempts to run (gate found) or reports not-found", () => {
    const result = executeSubcommand("taste")
    expect(typeof result.ok).toBe("boolean")
    expect(typeof result.output).toBe("string")
    if (!result.ok) {
      expect(typeof result.error).toBe("string")
      expect(result.error!.length).toBeGreaterThan(0)
    }
  })

  test("skill with a bundled script runs it", () => {
    const result = executeSubcommand("redesign")
    expect(result.ok).toBe(true)
    expect(result.output).toContain("Redesign audit")
  })
})

// ── setProjectRoot ──────────────────────────────────────────────────────

describe("setProjectRoot", () => {
  test("changes the project root used by design-md default target", () => {
    const dir1 = fs.mkdtempSync(path.join("/tmp", "ds-root1-"))
    const dir2 = fs.mkdtempSync(path.join("/tmp", "ds-root2-"))
    try {
      setProjectRoot(dir1)
      executeSubcommand("design-md")
      expect(fs.existsSync(path.join(dir1, "DESIGN.md"))).toBe(true)
      fs.rmSync(path.join(dir1, "DESIGN.md"))

      setProjectRoot(dir2)
      executeSubcommand("design-md")
      expect(fs.existsSync(path.join(dir2, "DESIGN.md"))).toBe(true)
      expect(fs.existsSync(path.join(dir1, "DESIGN.md"))).toBe(false)
      fs.rmSync(path.join(dir2, "DESIGN.md"))
    } finally {
      fs.rmSync(dir1, { recursive: true, force: true })
      fs.rmSync(dir2, { recursive: true, force: true })
    }
  })
})

// ── Social card skills (vendored from kostja94/social-cards-skills) ─────

describe("social card skills", () => {
  const pluginDir = path.resolve(import.meta.dir, "..")
  const SOCIAL: Array<[string, string]> = [
    ["og-image", "og-image-generator"],
    ["twitter-card", "twitter-card-image-generator"],
  ]

  test("each subcommand is a Social menu entry mapped to its bundled skill", () => {
    const items = buildMenuItems()
    for (const [id, skill] of SOCIAL) {
      const it = items.find((i) => i.id === id)
      expect(it?.category).toBe("Social")
      expect(actionFor(id)).toEqual({ type: "skill", skill })
      expect(expandSubcommand(id)).toContain(`Skill: ${skill}`)
    }
  })

  test("Social sits before Delegation in menu order", () => {
    const cats = buildMenuItems().map((i) => i.category)
    expect(cats.lastIndexOf("Social")).toBeLessThan(cats.indexOf("Delegation"))
  })

  test("each skill is bundled with frontmatter naming its directory", () => {
    for (const [, skill] of SOCIAL) {
      const md = fs.readFileSync(path.join(pluginDir, "skills", skill, "SKILL.md"), "utf-8")
      const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ""
      expect(fm.match(/^name:\s*(.+)$/m)?.[1]?.trim()).toBe(skill)
      expect((fm.match(/^description:\s*(.+)$/m)?.[1] ?? "").length).toBeGreaterThan(0)
      expect(fs.existsSync(path.join(pluginDir, "skills", skill, "LICENSE"))).toBe(true)
    }
  })

  test("every relative link in the skills and their references resolves", () => {
    const dead: string[] = []
    for (const [, skill] of SOCIAL) {
      const dir = path.join(pluginDir, "skills", skill)
      const refDir = path.join(dir, "references")
      const files = [path.join(dir, "SKILL.md"), ...(fs.existsSync(refDir) ? fs.readdirSync(refDir).filter((f) => f.endsWith(".md")).map((f) => path.join(refDir, f)) : [])]
      for (const file of files) {
        const md = fs.readFileSync(file, "utf-8")
        for (const m of md.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
          const link = m[1]
          if (/^[a-z]+:/i.test(link)) continue
          if (!fs.existsSync(path.resolve(path.dirname(file), link))) dead.push(`${path.relative(pluginDir, file)} -> ${link}`)
        }
      }
    }
    expect(dead, dead.join("\n")).toEqual([])
  })

  test("executeSubcommand inlines the bundled skill with its directory", () => {
    for (const [id, skill] of SOCIAL) {
      const r = executeSubcommand(id, "https://example.com/blog/post")
      expect(r.ok).toBe(true)
      expect(r.output).toContain(`Skill: ${skill}`)
      expect(r.output).toContain(`Skill directory: ${path.join(pluginDir, "skills", skill)}`)
      expect(r.output).toContain(`name: ${skill}`)
      expect(r.output).toContain("Scope: https://example.com/blog/post (named by the user)")
      // Must not send the agent to the global skills/ dir, where they do not exist.
      expect(r.output).not.toContain(`Load and follow skills/${skill}`)
    }
  })

  test("plugin setup registers both skills", async () => {
    const added: any[] = []
    const ctx = {
      skill: { transform: async (fn: any) => fn({ add: (s: any) => added.push(s) }) },
      location: { directory: fs.mkdtempSync(path.join("/tmp", "ds-setup-")) },
    }
    const plugin = (await import("../index.ts")).default
    const cleanup = await plugin.setup(ctx)
    await cleanup?.()
    const ids = added.map((s) => s.id)
    for (const [, skill] of SOCIAL) {
      expect(ids).toContain(skill)
      const entry = added.find((s) => s.id === skill)
      expect(entry.path).toBe(path.join(pluginDir, "skills", skill, "SKILL.md"))
      expect(entry.content).toContain(`name: ${skill}`)
    }
    fs.rmSync(ctx.location.directory, { recursive: true, force: true })
  })
})

// ── Command references (craft guidance adapted from interface-design) ───

describe("design command references", () => {
  const pluginDir = path.resolve(import.meta.dir, "..")
  const refDir = path.join(pluginDir, "src", "design-reference")
  const refs = fs.readdirSync(refDir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""))
  const skill = fs.readFileSync(path.join(pluginDir, "src", "design-skill.md"), "utf-8")
  const ADAPTED = ["shape", "layout", "typeset", "colorize", "animate", "polish", "critique", "extract"]
  const DESIGN = [
    "shape", "init", "document", "extract", "critique", "audit", "polish",
    "bolder", "quieter", "distill", "harden", "onboard", "animate",
    "colorize", "typeset", "layout", "delight", "overdrive", "clarify",
    "adapt", "optimize", "live", "generate",
  ]

  test("every reference belongs to a design command and is linked from the table", () => {
    for (const r of refs) {
      expect(isDesignCmd(r), r + ".md has no design command").toBe(true)
      expect(skill, r + ".md is not linked from the command table").toContain("](design-reference/" + r + ".md)")
    }
  })

  test("a command with a reference gets it inlined", () => {
    // The loader used to hard-code init and document; any other reference
    // file would have shipped and never reached the agent.
    for (const r of refs) {
      const out = executeSubcommand(r).output
      const heading = fs.readFileSync(path.join(refDir, r + ".md"), "utf-8").split("\n")[0]
      expect(out, r).toContain("COMMAND REFERENCE (" + r + ")")
      expect(out, r).toContain(heading)
      expect(out, r).toContain("===== PLAYBOOK =====")
    }
  })

  test("a command without a reference gets the playbook alone", () => {
    for (const c of DESIGN.filter((c) => !refs.includes(c))) {
      const out = executeSubcommand(c).output
      expect(out, c).not.toContain("COMMAND REFERENCE")
      expect(out, c).toContain("===== PLAYBOOK =====")
    }
  })

  test("adapted references credit the source and ship its license", () => {
    expect(fs.existsSync(path.join(refDir, "LICENSE-interface-design"))).toBe(true)
    for (const r of ADAPTED) {
      const md = fs.readFileSync(path.join(refDir, r + ".md"), "utf-8")
      expect(md, r).toContain("interface-design by Damola Akinleye")
      expect(md, r).toContain("LICENSE-interface-design")
      expect(md.includes("\u2014"), r + ".md contains an em dash").toBe(false)
    }
  })

  test("the playbook and references only name subcommands that exist", () => {
    // The playbook advertised doctor, foundations, and a detector hook that
    // the plugin never had.
    const ids = new Set(buildMenuItems().map((i) => i.id))
    const texts = [skill, ...refs.map((r) => fs.readFileSync(path.join(refDir, r + ".md"), "utf-8"))]
    for (const text of texts) {
      for (const m of text.matchAll(/\/?design-system ([a-z-]+)/g)) {
        expect(ids.has(m[1]), "names a missing subcommand: " + m[1]).toBe(true)
      }
    }
  })

  test("the aesthetic rule is inlined into every design command and agent dispatch", () => {
    const ruleFile = path.join(pluginDir, "src", "design-antislop.md")
    const heading = fs.readFileSync(ruleFile, "utf-8").split("\n")[0]
    for (const c of DESIGN) {
      const out = executeSubcommand(c).output
      expect(out, c).toContain("===== AESTHETIC RULE =====")
      expect(out, c).toContain(heading)
    }
    for (const a of ["designer", "frontend-design"]) {
      expect(executeSubcommand(a).output, a).toContain(heading)
    }
  })

  test("the aesthetic rule covers the five areas and keeps its exceptions", () => {
    const rule = fs.readFileSync(path.join(pluginDir, "src", "design-antislop.md"), "utf-8")
    for (const s of ["## DS-1 Typography", "## DS-2 Color", "## DS-3 Layout and components", "## DS-4 Motion", "## DS-5 Context-specific character", "## Delivery check"]) {
      expect(rule, s).toContain(s)
    }
    // A flat font ban contradicts the brief-wins principle and native platforms.
    expect(rule).toContain("The brief pins it")
    expect(rule).toContain("Roboto on native Android")
    for (const r of ["R-01", "R-05", "R-06", "R-19"]) expect(rule, r).toContain(r)
    expect(rule.includes("\u2014"), "rule contains an em dash").toBe(false)
  })

  test("the design agents defer to the rule instead of a flat font ban", () => {
    for (const a of ["designer", "frontend-design"]) {
      const md = fs.readFileSync(path.join(pluginDir, "agents", a + ".md"), "utf-8")
      expect(md, a).toContain("DS-1")
      expect(md.toLowerCase(), a).not.toContain("(not arial, inter")
      expect(md, a).not.toContain("NEVER use: overused")
    }
  })

  test("design-md writes the sections extract records into", () => {
    const dir = fs.mkdtempSync(path.join("/tmp", "ds-system-"))
    try {
      setProjectRoot(dir)
      expect(executeSubcommand("design-md").ok).toBe(true)
      const md = fs.readFileSync(path.join(dir, "DESIGN.md"), "utf-8")
      for (const s of ["## Visual Direction", "Depth strategy", "## Tokens", "## Patterns", "## Decisions", "## Constraints"]) {
        expect(md, s).toContain(s)
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
