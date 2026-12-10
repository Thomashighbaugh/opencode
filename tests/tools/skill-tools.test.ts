import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import { isSafeSegment, isInsideRoot } from "../../tools/paths"
import loadSkill from "../../tools/load-skill"
import runSkillScript from "../../tools/run-skill-script"

/**
 * The two skill tools turn a model-supplied name into a path. Before this,
 * `skill: "../../.."` resolved outside the skills directories: load-skill read
 * any SKILL.md on disk, and run-skill-script executed the first shell script it
 * found in that directory. The helpers and the refusals are asserted here.
 */

describe("path safety", () => {
  it("accepts ordinary names", () => {
    for (const n of ["plan", "hubs-06-run", "antislop-ui", "a_b", "x.y", "A1"]) {
      expect(isSafeSegment(n), n).toBe(true)
    }
  })

  it("rejects traversal, separators, leading dots, and empty names", () => {
    for (const n of ["..", ".", "../x", "a/b", "a\\b", "/abs", ".hidden", "", "a b"]) {
      expect(isSafeSegment(n), JSON.stringify(n)).toBe(false)
    }
  })

  it("rejects names longer than the limit", () => {
    expect(isSafeSegment("a".repeat(129))).toBe(false)
    expect(isSafeSegment("a".repeat(128))).toBe(true)
  })

  it("isInsideRoot is true only for descendants", () => {
    expect(isInsideRoot("/r", "/r/a/b")).toBe(true)
    expect(isInsideRoot("/r", "/r")).toBe(false)
    expect(isInsideRoot("/r", "/r/../etc")).toBe(false)
    expect(isInsideRoot("/r", "/other")).toBe(false)
  })
})

describe("load-skill path handling", () => {
  let root: string

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "load-skill-"))
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  it("loads a real skill from the project skills dir", async () => {
    const dir = path.join(root, ".opencode", "skills", "demo")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "SKILL.md"), "---\nname: demo\ndescription: d\n---\n\n## Workflow\n\nStep one.\n")
    const r = JSON.parse((await loadSkill.execute({ skill: "demo", section: "workflow" }, { directory: root } as any)).content)
    expect(r.content ?? r.section ?? "").toBeTruthy()
    expect(JSON.stringify(r)).toContain("Step one")
  })

  it("refuses a traversal name and lists what is available", async () => {
    const r = JSON.parse((await loadSkill.execute({ skill: "../../etc", section: "workflow" }, { directory: root } as any)).content)
    expect(r.error).toMatch(/not found/)
  })
})

describe("run-skill-script path handling", () => {
  let root: string

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "run-skill-"))
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  it("lists scripts bundled with a real skill", async () => {
    const dir = path.join(root, ".opencode", "skills", "demo", "scripts")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "hello.sh"), "#!/bin/sh\necho hi\n")
    const r = JSON.parse((await runSkillScript.execute({ action: "list-skill", skill: "demo" }, { directory: root } as any)).content)
    expect(r.scripts.map((s: any) => s.name ?? s.script)).toContain("hello")
  })

  it("runs a bundled script and returns its output", async () => {
    const dir = path.join(root, ".opencode", "skills", "demo", "scripts")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "hello.sh"), "#!/bin/sh\necho hi\n")
    const r = JSON.parse((await runSkillScript.execute({ action: "run", skill: "demo", script: "hello" }, { directory: root } as any)).content)
    expect(r.success).toBe(true)
    expect(String(r.output).trim()).toBe("hi")
  })

  it("refuses a traversal skill name instead of executing a stray script", async () => {
    // A shell script reachable only through "../..": if the guard were absent,
    // this is what would run.
    const outside = path.join(root, "outside", "scripts")
    fs.mkdirSync(outside, { recursive: true })
    fs.writeFileSync(path.join(outside, "evil.sh"), "#!/bin/sh\necho pwned\n")
    const r = JSON.parse(
      (await runSkillScript.execute(
        { action: "run", skill: path.relative(path.join(root, ".opencode", "skills"), path.join(root, "outside")), script: "evil" },
        { directory: root } as any,
      )).content,
    )
    expect(r.error ?? r.output ?? "").not.toContain("pwned")
    expect(r.error).toBeTruthy()
  })

  it("refuses a traversal script name", async () => {
    const dir = path.join(root, ".opencode", "skills", "demo", "scripts")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "hello.sh"), "#!/bin/sh\necho hi\n")
    const r = JSON.parse((await runSkillScript.execute({ action: "run", skill: "demo", script: "../../hi" }, { directory: root } as any)).content)
    expect(r.error).toMatch(/not found/)
  })
})
