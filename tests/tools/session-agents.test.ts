import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import getSessionID from "../../tools/get-session-id"
import listAgents from "../../tools/list-agents"

/**
 * getSessionID was cached by tool name plus `{}` — a key identical for every
 * session — so it returned the first caller's id to everyone else until the TTL
 * expired. Skills key session-scoped state on that value.
 */

describe("getSessionID", () => {
  it("returns the session id from the tool context", async () => {
    const r = await getSessionID.execute({}, { sessionID: "ses_one" } as any)
    expect(r.content).toBe("ses_one")
  })

  it("returns each session's own id, not the first one seen", async () => {
    const a = await getSessionID.execute({}, { sessionID: "ses_a" } as any)
    const b = await getSessionID.execute({}, { sessionID: "ses_b" } as any)
    expect(a.content).toBe("ses_a")
    expect(b.content).toBe("ses_b")
  })

  it("answers a missing session id instead of returning undefined", async () => {
    const r = await getSessionID.execute({}, {} as any)
    expect(JSON.parse(r.content).error).toMatch(/No session ID/)
  })

  it("rejects a non-segment session id", async () => {
    const r = await getSessionID.execute({}, { sessionID: "../x" } as any)
    expect(JSON.parse(r.content).error).toMatch(/Invalid session ID/)
  })
})

describe("listAgents", () => {
  let root: string

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "list-agents-"))
    const dir = path.join(root, ".opencode", "agents")
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(
      path.join(dir, "alpha.md"),
      "---\nname: alpha\ndescription: First agent\nmode: subagent\n---\n\nBody.\n",
    )
    // CRLF frontmatter is valid and used to be skipped silently.
    fs.writeFileSync(
      path.join(dir, "beta.md"),
      "---\r\nname: beta\r\ndescription: Second agent\r\nmode: subagent\r\n---\r\n\r\nBody.\r\n",
    )
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  const run = async (args: any): Promise<any> =>
    JSON.parse((await listAgents.execute({ ...args }, { directory: root } as any)).content)

  it("lists project agents with their metadata", async () => {
    const r = await run({ action: "list" })
    const names = (r.agents ?? []).map((a: any) => a.name)
    expect(names).toContain("alpha")
    expect(names).toContain("beta")
    const alpha = (r.agents ?? []).find((a: any) => a.name === "alpha")
    expect(alpha.description).toBe("First agent")
    expect(alpha.mode).toBe("subagent")
  })

  it("gets one agent's metadata", async () => {
    const r = await run({ action: "get", agent: "alpha" })
    expect(r.name ?? r.agent?.name).toBe("alpha")
  })

  it("returns the agent body for get-content", async () => {
    const r = await run({ action: "get-content", agent: "alpha" })
    expect(JSON.stringify(r)).toContain("Body.")
  })

  it("reports an unknown agent", async () => {
    const r = await run({ action: "get", agent: "nope" })
    expect(JSON.stringify(r)).toMatch(/not found|Failed/i)
  })

  it("refuses a traversal agent name", async () => {
    const r = await run({ action: "get-content", agent: "../../etc/passwd" })
    expect(JSON.stringify(r)).toMatch(/not found|Failed|Invalid/i)
  })
})
