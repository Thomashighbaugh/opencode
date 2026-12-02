import { describe, expect, test } from "vitest"

import { isShellTool, shellCommand } from "../../plugins/lib/tool-names"

describe("isShellTool", () => {
  test("accepts both host names for the shell tool, any case", () => {
    for (const name of ["bash", "shell", "BASH", "Shell"]) expect(isShellTool(name)).toBe(true)
  })

  test("rejects other tools and junk", () => {
    for (const name of ["read", "edit", "", undefined, null, 42]) expect(isShellTool(name)).toBe(false)
  })
})

describe("shellCommand", () => {
  test("returns the command string or null", () => {
    expect(shellCommand({ command: "ls" })).toBe("ls")
    expect(shellCommand({ command: 3 })).toBeNull()
    expect(shellCommand(undefined)).toBeNull()
  })
})
