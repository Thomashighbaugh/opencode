import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import saveCommitMessage from "../../tools/save-commit-message"
import getCommitMessage from "../../tools/get-commit-message"

/**
 * These two write and read a per-session file under $TMPDIR, keyed by the
 * session id from the tool context. Neither validated that id, and a missing
 * one made path.join throw. The id is not user input, but it is not
 * guaranteed to be a single safe segment either.
 */

const TMP = path.join(os.tmpdir(), "commit-msg-test")

beforeEach(() => {
  process.env.TMPDIR = TMP
  fs.mkdirSync(TMP, { recursive: true })
})

afterEach(() => {
  fs.rmSync(TMP, { recursive: true, force: true })
})

const ctx = (sessionID?: string): any => ({ sessionID })

describe("commit message tools", () => {
  it("round-trips a message for one session", async () => {
    const saved = await saveCommitMessage.execute({ commitMessage: "feat: x" }, ctx("ses_abc"))
    expect(saved.content).toMatch(/upserted/)
    const got = await getCommitMessage.execute({}, ctx("ses_abc"))
    expect(got.content).toBe("feat: x")
  })

  it("upserts rather than appending", async () => {
    await saveCommitMessage.execute({ commitMessage: "first" }, ctx("ses_abc"))
    await saveCommitMessage.execute({ commitMessage: "second" }, ctx("ses_abc"))
    expect((await getCommitMessage.execute({}, ctx("ses_abc"))).content).toBe("second")
  })

  it("isolates sessions", async () => {
    await saveCommitMessage.execute({ commitMessage: "a" }, ctx("ses_a"))
    await saveCommitMessage.execute({ commitMessage: "b" }, ctx("ses_b"))
    expect((await getCommitMessage.execute({}, ctx("ses_a"))).content).toBe("a")
    expect((await getCommitMessage.execute({}, ctx("ses_b"))).content).toBe("b")
  })

  it("reports a missing message instead of throwing", async () => {
    expect((await getCommitMessage.execute({}, ctx("ses_none"))).content).toMatch(/does not exist/)
  })

  it("answers a missing session id instead of crashing on path.join", async () => {
    expect((await getCommitMessage.execute({}, ctx(undefined))).content).toMatch(/No session ID/)
    const r = await saveCommitMessage.execute({ commitMessage: "x" }, ctx(undefined))
    expect(JSON.parse(r.content).error).toMatch(/No session ID/)
  })

  it("refuses a traversal session id and writes nothing outside the root", async () => {
    const r = await saveCommitMessage.execute({ commitMessage: "x" }, ctx("../../escape"))
    expect(JSON.parse(r.content).error).toMatch(/Invalid session ID/)
    expect(fs.existsSync(path.join(TMP, "escape"))).toBe(false)
  })
})
