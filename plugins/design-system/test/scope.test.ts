/**
 * With no target, design_system works on the project it runs in. It used to
 * print "Target: (user-specified)", which sent the agent back to ask the user
 * which page to polish.
 */

import { describe, test, expect, afterAll } from "bun:test"
import { execFileSync } from "child_process"
import * as fs from "fs"
import * as path from "path"
import { executeSubcommand, resolveScope, setProjectRoot } from "../src/actions.ts"

const dirs: string[] = []
afterAll(() => {
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true })
})

function project(opts: { git?: boolean; commit?: boolean; lock?: string } = {}): string {
  const dir = fs.mkdtempSync(path.join("/tmp", "ds-scope-"))
  dirs.push(dir)
  fs.mkdirSync(path.join(dir, "src"))
  fs.mkdirSync(path.join(dir, "node_modules", "lib"), { recursive: true })
  fs.writeFileSync(path.join(dir, "src", "App.tsx"), "export const App = () => null\n")
  fs.writeFileSync(path.join(dir, "src", "app.css"), "body { margin: 0 }\n")
  fs.writeFileSync(path.join(dir, "src", "util.ts"), "export const x = 1\n")
  fs.writeFileSync(path.join(dir, "node_modules", "lib", "x.css"), "a{}\n")
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ scripts: { dev: "vite" } }))
  if (opts.lock) fs.writeFileSync(path.join(dir, opts.lock), "")
  const git = (...a: string[]) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: dir, stdio: "ignore" })
  if (opts.git) {
    git("init", "-q")
    if (opts.commit) {
      git("add", "-A")
      git("commit", "-q", "-m", "init")
    }
  }
  return dir
}

describe("resolveScope", () => {
  test("no target: the project is the target and the agent must not ask", () => {
    const dir = project()
    setProjectRoot(dir)
    const s = resolveScope()
    expect(s).toContain("Scope: the project at " + dir)
    expect(s).toContain("Do not ask the user")
    expect(s).not.toContain("user-specified")
  })

  test("uncommitted UI changes come first and non-UI files are left out", () => {
    const dir = project({ git: true })
    setProjectRoot(dir)
    const s = resolveScope()
    expect(s).toContain("Uncommitted UI changes (2)")
    expect(s).toContain("src/App.tsx")
    expect(s).toContain("src/app.css")
    expect(s).not.toContain("util.ts")
    expect(s).not.toContain("node_modules")
  })

  test("a clean tree falls back to the project's UI files", () => {
    const dir = project({ git: true, commit: true })
    setProjectRoot(dir)
    const s = resolveScope()
    expect(s).toContain("No uncommitted UI changes, so the scope is the project's UI (2 files)")
    expect(s).toContain("src/App.tsx")
    expect(s).not.toContain("node_modules")
  })

  test("outside a git repo it still lists the UI files", () => {
    const dir = project()
    setProjectRoot(dir)
    expect(resolveScope()).toContain("src/App.tsx")
  })

  test("the render line uses the project's dev script and package manager", () => {
    setProjectRoot(project())
    expect(resolveScope()).toContain("Render: run npm run dev")
    setProjectRoot(project({ lock: "pnpm-lock.yaml" }))
    expect(resolveScope()).toContain("Render: run pnpm dev")
  })

  test("a named target narrows the scope", () => {
    const dir = project()
    setProjectRoot(dir)
    expect(resolveScope("src/App.tsx")).toContain("Scope: src/App.tsx (named by the user), in the project at " + dir)
  })

  test("an empty project says so instead of asking for a target", () => {
    const dir = fs.mkdtempSync(path.join("/tmp", "ds-empty-"))
    dirs.push(dir)
    setProjectRoot(dir)
    expect(resolveScope()).toContain("No UI files found")
  })
})

describe("every dispatch carries the project scope", () => {
  test("design commands, bundled skills, and agents", () => {
    const dir = project({ git: true })
    setProjectRoot(dir)
    for (const c of ["polish", "critique", "layout", "og-image", "designer", "frontend-design"]) {
      const out = executeSubcommand(c).output
      expect(out, c).toContain("Scope: the project at " + dir)
      expect(out, c).toContain("src/App.tsx")
      expect(out, c).not.toContain("user-specified")
    }
  })

  test("the polish and critique references follow the Scope block, not a diff or a named page", () => {
    const ref = (n: string) => fs.readFileSync(path.join(import.meta.dir, "..", "src", "design-reference", n + ".md"), "utf-8")
    for (const n of ["polish", "critique"]) {
      expect(ref(n), n).toContain("Scope block")
      expect(ref(n), n).not.toContain("branch's UI diff")
      expect(ref(n), n).not.toContain("outside the diff")
    }
  })

  test("the TUI points the actions at the project it was opened in", () => {
    const tui = fs.readFileSync(path.join(import.meta.dir, "..", "tui.tsx"), "utf-8")
    expect(tui).toContain("setProjectRoot(directory)")
  })
})
