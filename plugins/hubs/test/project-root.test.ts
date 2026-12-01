import { afterAll, afterEach, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as path from "node:path"

import { hubSummaries, resume, route, status } from "../src/core"

const ENV_ROOT = process.env.HUBS_PROJECT_ROOT
const made: string[] = []

function tmpRoot(tag: string): string {
  fs.mkdirSync("/tmp/opencode", { recursive: true })
  const dir = fs.mkdtempSync(path.join("/tmp/opencode", `hub-root-${tag}-`))
  made.push(dir)
  return dir
}

afterEach(() => {
  if (ENV_ROOT === undefined) delete process.env.HUBS_PROJECT_ROOT
  else process.env.HUBS_PROJECT_ROOT = ENV_ROOT
})
afterAll(() => {
  for (const d of made) fs.rmSync(d, { recursive: true, force: true })
})

const stateful = hubSummaries().find((h) => h.hasState)!

describe("explicit project root", () => {
  test("status reads state under the root it is given, per call", () => {
    const a = tmpRoot("a")
    const b = tmpRoot("b")
    const sa: any = status(stateful.name, a)
    const sb: any = status(stateful.name, b)
    expect(sa.ok && sb.ok).toBe(true)
    expect(String(sa.payload.state.path).startsWith(a)).toBe(true)
    expect(String(sb.payload.state.path).startsWith(b)).toBe(true)
  })

  test("an explicit root beats HUBS_PROJECT_ROOT", () => {
    const env = tmpRoot("env")
    const mine = tmpRoot("mine")
    process.env.HUBS_PROJECT_ROOT = env
    const r: any = route(stateful.name, stateful.subcommands[0]!, undefined, mine)
    expect(r.ok).toBe(true)
    expect(String(r.payload.state.path).startsWith(mine)).toBe(true)
  })

  test("HUBS_PROJECT_ROOT is read per call, not cached from the first one", () => {
    const first = tmpRoot("first")
    const second = tmpRoot("second")
    process.env.HUBS_PROJECT_ROOT = first
    status(stateful.name)
    process.env.HUBS_PROJECT_ROOT = second
    const s: any = status(stateful.name)
    expect(String(s.payload.state.path).startsWith(second)).toBe(true)
  })

  test("resume takes the root too", () => {
    const a = tmpRoot("resume")
    const r: any = resume(stateful.name, a)
    expect(r.ok).toBe(true)
    expect(String(r.payload.statePath).startsWith(a)).toBe(true)
  })
})
