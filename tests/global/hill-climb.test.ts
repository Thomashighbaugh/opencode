import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

const CONFIG_DIR = path.resolve(__dirname, "..", "..")
const MEASURE = path.join(CONFIG_DIR, "skills", "hill-climb", "scripts", "measure.ts")

let dir = ""
const file = () => path.join(dir, "f.txt")
const run = (...args: string[]) => spawnSync("bun", [MEASURE, "--dir", dir, ...args], { encoding: "utf8" })
const lines = (n: number) => fs.writeFileSync(file(), "x\n".repeat(n))
const COUNT = `echo "lines $(wc -l < f.txt | tr -d ' ')"`

describe("hill-climb measure.ts", () => {
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "hill-climb-"))
  })
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

  it("baselines, keeps an improvement, reverts a regression, and reports the target", () => {
    lines(4)
    const base = run("--id", "t", "--baseline", "--cmd", COUNT, "--extract", "lines (\\d+)", "--direction", "lower", "--target", "1")
    expect(base.status, base.stderr).toBe(0)
    expect(base.stdout).toContain("baseline 4")

    lines(2)
    const keep = run("--id", "t", "--note", "shrink")
    expect(keep.status).toBe(0)
    expect(keep.stdout).toContain("KEEP")

    lines(5)
    const revert = run("--id", "t", "--note", "grow")
    expect(revert.status).toBe(1)
    expect(revert.stdout).toContain("REVERT")
    expect(revert.stdout).toContain("Revert this change")

    lines(1)
    const done = run("--id", "t", "--note", "shrink more")
    expect(done.status).toBe(0)
    expect(done.stdout).toContain("TARGET REACHED")

    const ledger = fs
      .readFileSync(path.join(dir, ".opencode", "state", "hill-climb", "t.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l).verdict)
    expect(ledger).toEqual(["BASELINE", "KEEP", "REVERT", "KEEP"])
  })

  it("REVERTs a gain when the guard fails", () => {
    lines(4)
    const base = run("--id", "g", "--baseline", "--cmd", COUNT, "--extract", "lines (\\d+)", "--direction", "lower", "--guard", "test ! -f broken", "--runs", "1")
    expect(base.status, base.stderr).toBe(0)
    lines(1)
    fs.writeFileSync(path.join(dir, "broken"), "")
    const r = run("--id", "g")
    expect(r.status).toBe(1)
    expect(r.stdout).toContain("REVERT")
    expect(r.stdout).toContain("Guard failed")
  })

  it("stops with STALLED after the patience count of misses", () => {
    lines(3)
    run("--id", "s", "--baseline", "--cmd", COUNT, "--extract", "lines (\\d+)", "--direction", "lower", "--patience", "2", "--runs", "1")
    run("--id", "s", "--note", "no change 1")
    const r = run("--id", "s", "--note", "no change 2")
    expect(r.stdout).toContain("STALLED")
  })

  it("treats a command with no extract as pass/fail", () => {
    const r = run("--id", "p", "--baseline", "--cmd", "true", "--runs", "1")
    expect(r.status).toBe(0)
    expect(r.stdout).toContain("baseline 1")
  })

  it("fails the baseline when the extract matches nothing", () => {
    const r = run("--id", "q", "--baseline", "--cmd", "echo hi", "--extract", "n=(\\d+)", "--runs", "1")
    expect(r.status).toBe(2)
    expect(r.stderr).toContain("no number")
  })

  it("rejects an unsafe id", () => {
    const r = run("--id", "../x", "--baseline", "--cmd", "true")
    expect(r.status).toBe(2)
  })
})
