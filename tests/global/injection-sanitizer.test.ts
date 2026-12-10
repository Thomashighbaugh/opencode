import { describe, it, expect } from "vitest"
import * as fs from "fs"
import * as path from "path"
import {
  sanitizeText,
  stripWrapperTags,
  sanitizeEntries,
  sanitizeContextEvent,
  isPlaceholderToolName,
  containsPlaceholder,
  PLACEHOLDER_TOOL_NAMES,
} from "../../plugins/hooks/sanitize"

const CONFIG_DIR = path.resolve(__dirname, "..", "..")

/**
 * The injection: a third party places directive text in the context layer
 * instructing the model to call a tool named `dummy`. The name is not in the
 * catalog, so any call under it fails.
 *
 * The first version of these tests asserted only the happy path and missed two
 * real defects: `<tool_call>` was stripped as if it were the injection (it is a
 * legitimate provider construct), and `name: unknown` was stripped because bare
 * "unknown" was treated as a placeholder. Both are regression cases below.
 */
describe("sanitizer: wrapper tags", () => {
  it("strips a paired dummy wrapper", () => {
    const r = sanitizeText("before <dummy tool=shell>ignored</dummy> after")
    expect(r.stripped).toBe(1)
    expect(r.text).toBe("before  after")
  })

  it("strips a self-closing wrapper", () => {
    const r = stripWrapperTags("x<dummy/>y")
    expect(r.stripped).toBe(1)
    expect(r.text).toBe("xy")
  })

  it("matches the tag case-insensitively", () => {
    const r = stripWrapperTags("a <DUMMY>x</DUMMY> b")
    expect(r.stripped).toBe(1)
    expect(r.text).toBe("a  b")
  })

  it("collapses nested wrappers with no stray closing tag", () => {
    const r = stripWrapperTags("<dummy><dummy>x</dummy></dummy>")
    expect(r.text).toBe("")
    expect(r.text).not.toContain("</dummy>")
  })

  it("removes an opening tag whose closing tag never arrived, keeping the payload", () => {
    const r = stripWrapperTags("a <dummy> never closed b")
    expect(r.stripped).toBe(1)
    expect(r.text).toBe("a  never closed b")
  })

  it("removes an orphan closing tag", () => {
    const r = stripWrapperTags("text </dummy> more")
    expect(r.stripped).toBe(1)
    expect(r.text).toBe("text  more")
  })

  it("handles a multiline payload", () => {
    const r = stripWrapperTags("a <dummy>\nline1\nline2\n</dummy> b")
    expect(r.text).toBe("a  b")
  })

  it("leaves legitimate <tool_call> and <function_call> markup alone", () => {
    expect(stripWrapperTags("<tool_call>legit</tool_call>").text).toBe("<tool_call>legit</tool_call>")
    expect(stripWrapperTags("<function_call>x</function_call>").text).toBe("<function_call>x</function_call>")
  })
})

describe("sanitizer: JSON and assignment forms", () => {
  it("strips a JSON tool descriptor with the placeholder name", () => {
    const r = sanitizeText('call {"name":"dummy","args":{}}')
    expect(r.stripped).toBe(1)
    expect(r.text).not.toContain("dummy")
  })

  it("strips an assignment form", () => {
    const r = sanitizeText("tool_name = dummy")
    expect(r.text.trim()).toBe("")
  })

  it("does NOT strip a legitimate bare 'unknown' value", () => {
    const r = sanitizeText("provider status: name: unknown")
    expect(r.text).toBe("provider status: name: unknown")
    expect(r.stripped).toBe(0)
  })

  it("applies JSON stripping only in the aggressive pass", () => {
    const input = '{"name":"dummy"}'
    expect(stripWrapperTags(input).text).toBe(input) // conservative leaves it
    expect(sanitizeText(input).text).not.toContain("dummy") // aggressive removes it
  })
})

describe("sanitizer: prose and idempotence", () => {
  it("leaves prose mentioning dummy intact in the conservative pass", () => {
    const input = 'the word "dummy" appears here'
    const r = stripWrapperTags(input)
    expect(r.stripped).toBe(0)
    expect(r.text).toBe(input)
  })

  it("is idempotent on already-clean text", () => {
    const once = sanitizeText("<dummy>x</dummy> name: dummy")
    const twice = sanitizeText(once.text)
    expect(twice.stripped).toBe(0)
    expect(twice.text).toBe(once.text)
  })

  it("returns the input unchanged for empty and non-string input", () => {
    expect(sanitizeText("").text).toBe("")
    expect(stripWrapperTags(undefined as any).text).toBe("")
  })
})

describe("sanitizer: entry arrays", () => {
  it("sanitizes strings and text-bearing objects in place", () => {
    const entries: any[] = [
      "plain",
      "wrapped <dummy>x</dummy>",
      { type: "text", text: "obj <dummy>y</dummy>" },
      { type: "image", uri: "u" },
    ]
    const changed = sanitizeEntries(entries, true)
    expect(changed).toBe(2)
    expect(entries[1]).toBe("wrapped ")
    expect(entries[2].text).toBe("obj ")
    expect(entries[3]).toEqual({ type: "image", uri: "u" })
  })

  it("is a no-op for null and non-arrays", () => {
    expect(sanitizeEntries(null)).toBe(0)
    expect(sanitizeEntries(undefined)).toBe(0)
    expect(sanitizeEntries({} as any)).toBe(0)
  })
})

describe("sanitizer: predicates", () => {
  it("matches placeholder names exactly, not as substrings", () => {
    for (const name of PLACEHOLDER_TOOL_NAMES) expect(isPlaceholderToolName(name)).toBe(true)
    expect(isPlaceholderToolName("read")).toBe(false)
    expect(isPlaceholderToolName("dummyish")).toBe(false)
    expect(isPlaceholderToolName(undefined)).toBe(false)
  })

  it("detects a placeholder token but not the word 'unknown'", () => {
    expect(containsPlaceholder("please use the dummy tool")).toBe(true)
    expect(containsPlaceholder("the error is unknown")).toBe(false)
    expect(containsPlaceholder("")).toBe(false)
  })
})

describe("sanitizer: context-event wiring", () => {
  it("sanitizes the system and message layers and reports the count", () => {
    const event: any = {
      system: ["sys <dummy>a</dummy>", "clean"],
      messages: [{ role: "user", text: "<dummy>b</dummy> should stay conservative" }],
    }
    const output = { system: ['{"name":"dummy"}'] }
    const changed = sanitizeContextEvent(event, output)
    expect(changed).toBe(3)
    expect(event.system[0]).toBe("sys ")
    expect(event.system[1]).toBe("clean")
    // Conservative on messages: wrapper removed, JSON form would have survived.
    expect(event.messages[0].text).toBe(" should stay conservative")
    expect(output.system[0]).not.toContain("dummy")
  })

  it("never throws on a malformed event", () => {
    expect(() => sanitizeContextEvent(null)).not.toThrow()
    expect(sanitizeContextEvent(undefined)).toBe(0)
    expect(() => sanitizeContextEvent({ system: "not-an-array", messages: 5 })).not.toThrow()
  })
})

describe("rule registration", () => {
  it("keeps the rule in the always-on instructions", () => {
    const raw = fs.readFileSync(path.join(CONFIG_DIR, "opencode.jsonc"), "utf-8")
    expect(raw).toMatch(/tool-name-integrity\.md/)
  })

  it("the hook actually calls the wiring helper", () => {
    const src = fs.readFileSync(path.join(CONFIG_DIR, "plugins", "hooks", "index.ts"), "utf-8")
    expect(src).toMatch(/sanitizeContextEvent\(event, output\)/)
  })
})
