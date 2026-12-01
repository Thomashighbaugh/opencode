import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import { createContract, fenceViolation, globToRegExp, inFence, staticPrefix } from "../src/loop"
import { fenceGuard, runLoopAction } from "../tools/loop/index"

describe("globToRegExp / inFence", () => {
  test("** crosses directories, * does not", () => {
    expect(globToRegExp("auth/**").test("auth/a/b.py")).toBe(true)
    expect(globToRegExp("auth/*.py").test("auth/a/b.py")).toBe(false)
    expect(globToRegExp("auth/*.py").test("auth/refresh.py")).toBe(true)
    expect(globToRegExp("**/*.md").test("README.md")).toBe(true)
    expect(globToRegExp("**/*.md").test("docs/a/b.md")).toBe(true)
  })

  test("a bare path covers itself and everything below", () => {
    expect(inFence("auth/refresh.py", ["auth"])).toBe(true)
    expect(inFence("auth", ["auth/"])).toBe(true)
    expect(inFence("authz/x.py", ["auth"])).toBe(false)
    expect(inFence("./auth/refresh.py", ["auth/refresh.py"])).toBe(true)
  })

  test("an empty fence allows everything", () => {
    expect(inFence("anything/at/all", [])).toBe(true)
  })

  test("staticPrefix stops at the first wildcard segment", () => {
    expect(staticPrefix("auth/**/*.py")).toBe("auth")
    expect(staticPrefix("**/*.py")).toBe("")
    expect(staticPrefix("a/b/c.ts")).toBe("a/b/c.ts")
  })
})

describe("fenceViolation", () => {
  const root = "/repo"
  const c = createContract({ task: "fix", green: ["bun test"], fence: ["auth/**", "tests/auth.test.ts"] })

  test("edits inside the fence pass, outside fail with the fence named", () => {
    expect(fenceViolation(root, c, "edit", { path: "/repo/auth/refresh.py" })).toBeNull()
    expect(fenceViolation(root, c, "write", { path: "tests/auth.test.ts" })).toBeNull()
    const v = fenceViolation(root, c, "edit", { path: "/repo/billing/x.py" })
    expect(v).toContain("billing/x.py")
    expect(v).toContain("auth/**")
  })

  test("covers the whole edit family and their path fields", () => {
    expect(fenceViolation(root, c, "regex-edit", { file: "migrations/001.sql" })).not.toBeNull()
    expect(fenceViolation(root, c, "json-edit", { file: "package.json" })).not.toBeNull()
    expect(fenceViolation(root, c, "Edit", { filePath: "/repo/README.md" })).not.toBeNull()
  })

  test("read-only tools, state and temp files are never fenced", () => {
    expect(fenceViolation(root, c, "read", { path: "/repo/billing/x.py" })).toBeNull()
    expect(fenceViolation(root, c, "write", { path: ".opencode/state/ideation/plan.md" })).toBeNull()
    expect(fenceViolation(root, c, "write", { path: "/tmp/opencode/scratch.ts" })).toBeNull()
  })

  test("paths outside the project are out of fence", () => {
    expect(fenceViolation(root, c, "write", { path: "/etc/hosts" })).toMatch(/outside the project/)
    expect(fenceViolation(root, c, "write", { path: "../other/x" })).toMatch(/outside the project/)
  })

  test("multi-edit is checked only when it really writes", () => {
    expect(fenceViolation(root, c, "multi-edit", { glob: "**/*.py" })).toBeNull()
    expect(fenceViolation(root, c, "multi-edit", { glob: "**/*.py", dryRun: false })).toMatch(/glob/)
    expect(fenceViolation(root, c, "multi-edit", { glob: "auth/**/*.py", dryRun: false })).toBeNull()
    expect(fenceViolation(root, c, "multi-edit", { glob: "*.py", cwd: "auth", dryRun: false })).toBeNull()
  })

  test("multi-edit globs in the temp dir pass only when outside the project", () => {
    expect(fenceViolation(root, c, "multi-edit", { glob: "*.ts", cwd: "/tmp/opencode/scratch", dryRun: false })).toBeNull()
    expect(fenceViolation(root, c, "multi-edit", { glob: "*.conf", cwd: "/etc", dryRun: false })).toMatch(/outside the project/)
    const tmpRoot = "/tmp/opencode/proj"
    expect(fenceViolation(tmpRoot, c, "multi-edit", { glob: "billing/**/*.py", dryRun: false })).toMatch(/glob/)
    expect(fenceViolation(tmpRoot, c, "edit", { path: "/tmp/opencode/proj/billing/x.py" })).toMatch(/billing/)
  })

  test("no fence means no wall", () => {
    const open = createContract({ task: "t", green: ["bun test"] })
    expect(fenceViolation(root, open, "edit", { path: "/repo/anything.ts" })).toBeNull()
  })
})

describe("fenceGuard (the execute.before hook)", () => {
  let root = ""
  beforeEach(() => {
    fs.mkdirSync("/tmp/opencode", { recursive: true })
    root = fs.mkdtempSync(path.join("/tmp/opencode", "fence-"))
  })
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

  test("is inert with no active contract", () => {
    expect(() => fenceGuard(root)({ tool: "edit", input: { path: path.join(root, "x.ts") } })).not.toThrow()
  })

  test("throws outside the active fence, and stops once the contract settles", () => {
    runLoopAction(root, { action: "start", task: "fix", green: ["true"], fence: ["auth/**"] })
    const guard = fenceGuard(root)
    expect(() => guard({ tool: "edit", input: { path: path.join(root, "auth/a.py") } })).not.toThrow()
    expect(() => guard({ tool: "edit", input: { path: path.join(root, "billing/a.py") } })).toThrow(/loop fence/)
    runLoopAction(root, { action: "check" }, { run: () => ({ exitCode: 0, tail: "" }) })
    expect(() => guard({ tool: "edit", input: { path: path.join(root, "billing/a.py") } })).not.toThrow()
  })
})
