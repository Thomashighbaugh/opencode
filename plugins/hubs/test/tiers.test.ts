import { describe, expect, test } from "bun:test"

import { classify, classifyCommand, classifyPath } from "../src/tiers"

describe("classifyPath", () => {
  const cases: Array<[string, string]> = [
    ["README.md", "one-click"],
    [".documentation/architecture.md", "one-click"],
    [".opencode/context/library/x.com/page.md", "one-click"],
    ["tests/plugins/ax-guard.test.ts", "one-click"],
    ["plugins/hubs/test/loop.test.ts", "one-click"],
    ["plugins/hubs/src/loop.ts", "cleanup"],
    ["plugins/ax-guard/index.ts", "cleanup"],
    ["plugins/lib/tool-names.ts", "cleanup"],
    ["plugins/hubs/data/legacy-routes.ts", "cleanup"],
    ["opencode.jsonc", "cleanup"],
    ["./.opencode/opencode.jsonc", "cleanup"],
    ["package.json", "cleanup"],
    ["tools/json-edit.ts", "cleanup"],
    ["rules/security.md", "cleanup"],
    ["AGENTS.md", "cleanup"],
    ["db/migrations/001_init.sql", "no-undo"],
  ]
  for (const [p, tier] of cases) {
    test(`${p} -> ${tier}`, () => expect(classifyPath(p).tier).toBe(tier as any))
  }

  test("an unlisted path is cleanup, not one-click", () => {
    expect(classifyPath("src/whatever.ts")).toMatchObject({ tier: "cleanup", why: "unlisted path" })
  })
})

describe("classifyCommand", () => {
  test("publishing and destructive commands are no-undo", () => {
    for (const c of ["git push origin main", "git push --force", "npm publish", "gh release create v1", "git reset --hard HEAD~1", "rm -rf build", "rm -fr build", "psql -c 'DROP TABLE users'"]) {
      expect(classifyCommand(c)?.tier).toBe("no-undo")
    }
  })

  test("history rewrites are cleanup", () => {
    expect(classifyCommand("git commit --amend --no-edit")?.tier).toBe("cleanup")
  })

  test("read-only and ordinary commands add nothing", () => {
    for (const c of ["git status", "bun test", "rm -f out.txt", "git pushd-notes"]) expect(classifyCommand(c)).toBeNull()
  })
})

describe("classify", () => {
  test("nothing touched is one-click and needs green", () => {
    expect(classify()).toEqual({ tier: "one-click", requires: ["green"], reasons: [] })
  })

  test("the most severe subject decides, and every reason is kept", () => {
    const r = classify(["README.md", "plugins/hubs/src/loop.ts"], ["git status"])
    expect(r.tier).toBe("cleanup")
    expect(r.requires).toEqual(["green", "trace", "verifier"])
    expect(r.reasons.map((x) => x.subject)).toEqual(["README.md", "plugins/hubs/src/loop.ts"])
  })

  test("a push makes docs-only work need a person", () => {
    const r = classify(["README.md"], ["git push"])
    expect(r.tier).toBe("no-undo")
    expect(r.requires).toContain("person")
  })
})
