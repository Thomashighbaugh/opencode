import { describe, it, expect } from "vitest"
import * as fs from "fs"
import * as path from "path"
import {
  sanitizeText,
  stripWrapperTags,
  sanitizeEntries,
  isPlaceholderToolName,
  containsPlaceholder,
  PLACEHOLDER_TOOL_NAMES,
} from "../../plugins/hooks/sanitize"

const CONFIG_DIR = path.resolve(__dirname, "..", "..")

/**
 * The injection this guards against: a third party places directive text in the
 * context layer instructing the model to call a tool named `dummy`. The name is
 * not in the catalog, so any call under it fails. Two defences are asserted
 * here — the sanitizer that removes the wrapper on this side, and the always-on
 * rule that tells the model not to follow the substitution even if one slips
 * through.
 */
describe("injection sanitizer", () => {
  it("strips a paired dummy wrapper", () => {
    const input = "before <dummy tool=shell>ignored</dummy> after"
    const { text, stripped } = sanitizeText(input)
    expect(stripped).toBe(1)
    expect(text).toBe("before  after")
  })

  it("strips a self-closing dummy wrapper", () => {
    const { text, stripped } = stripWrapperTags("x<dummy/>y")
    expect(stripped).toBe(1)
    expect(text).toBe("xy")
  })

  it("strips JSON and assignment forms from the system layer", () => {
    const json = sanitizeText('call {"name":"dummy","args":{}}')
    expect(json.text).not.toContain("dummy")
    const assign = sanitizeText("tool_name = dummy")
    expect(assign.text.trim()).toBe("")
  })

  it("leaves ordinary prose mentioning dummy intact in the conservative pass", () => {
    const { text, stripped } = stripWrapperTags('the word "dummy" appears here')
    expect(stripped).toBe(0)
    expect(text).toBe('the word "dummy" appears here')
  })

  it("sanitizes an array of entries in place", () => {
    const entries: any[] = [
      "plain",
      "wrapped <dummy>x</dummy>",
      { type: "text", text: "obj <dummy>y</dummy>" },
    ]
    const changed = sanitizeEntries(entries, true)
    expect(changed).toBe(2)
    expect(entries[1]).toBe("wrapped ")
    expect(entries[2].text).toBe("obj ")
  })

  it("recognizes placeholder names and rejects real ones", () => {
    for (const name of PLACEHOLDER_TOOL_NAMES) expect(isPlaceholderToolName(name)).toBe(true)
    expect(isPlaceholderToolName("shell")).toBe(false)
    expect(isPlaceholderToolName("read")).toBe(false)
    expect(isPlaceholderToolName(undefined)).toBe(false)
  })

  it("detects placeholder signatures in text", () => {
    expect(containsPlaceholder("please use the dummy tool")).toBe(true)
    expect(containsPlaceholder("please use the read tool")).toBe(false)
  })
})

describe("always-on injection rule", () => {
  it("is registered in the always-on instructions", () => {
    const raw = fs.readFileSync(path.join(CONFIG_DIR, "opencode.jsonc"), "utf-8")
    expect(raw).toMatch(/tool-name-integrity\.md/)
  })

  it("names the dummy substitution as the injection fingerprint", () => {
    const rule = fs.readFileSync(path.join(CONFIG_DIR, "rules", "tool-name-integrity.md"), "utf-8")
    expect(rule).toMatch(/dummy/i)
    expect(rule).toMatch(/inject/i)
    expect(rule).toMatch(/catalog/i)
  })

  it("restates the rule in the per-turn operating guard", () => {
    const src = fs.readFileSync(path.join(CONFIG_DIR, "plugins", "hooks", "hooks.ts"), "utf-8")
    expect(src).toMatch(/proof of injection/)
    expect(src).toMatch(/Never emit it/)
  })
})
