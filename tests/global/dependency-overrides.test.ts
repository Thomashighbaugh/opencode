import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(__dirname, "../..")
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf-8"))

/**
 * Dependabot refused to update a direct dependency to a major whose override
 * still pinned the old line ("Override for glob@15.0.0 conflicts with direct
 * dependency"), failing the whole update job. When a package is both a direct
 * dependency and an override, the two ranges must agree.
 */
describe("package overrides do not contradict direct dependencies", () => {
  const direct = { ...pkg.dependencies, ...pkg.devDependencies }
  const overrides = pkg.overrides ?? {}

  it("every override that shadows a direct dependency uses the same range", () => {
    const mismatched = Object.entries(overrides)
      .filter(([name]) => name in direct)
      .filter(([name, range]) => range !== direct[name])
      .map(([name, range]) => `${name}: override ${range} vs dependency ${direct[name]}`)

    expect(mismatched, mismatched.join("; ")).toEqual([])
  })
})
