import { describe, it, expect } from "vitest"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import {
  artifactPath,
  candidatePrompt,
  describe as distillDescribe,
  gatherTranscript,
  parseCandidates,
  pendingCandidatesPath,
  renderArtifact,
  writeArtifact,
  type Candidate,
} from "../../hooks/lib/distill"

const candidates: Candidate[] = [
  { kind: "skill", name: "check-build", purpose: "Run the build and report failures.", steps: ["npm run build", "inspect output"], confidence: "high" },
  { kind: "command", name: "deploy-app", purpose: "Deploy the app to staging.", steps: ["git push staging main"], confidence: "medium" },
  { kind: "agent", name: "code-reviewer", purpose: "Review code for bugs.", steps: ["read diff", "list issues"], confidence: "low" },
]

describe("distill: candidatePrompt", () => {
  it("asks for repeated workflows and a JSON array", () => {
    const p = candidatePrompt("transcript here")
    expect(p).toContain("repeated multi-step workflows")
    expect(p).toContain("JSON array")
    expect(p).toContain("transcript here")
  })
})

describe("distill: parseCandidates", () => {
  it("parses a valid JSON array", () => {
    const out = parseCandidates(`[{"kind":"skill","name":"x","purpose":"p","steps":["a"],"confidence":"high"}]`)
    expect(out).toHaveLength(1)
    expect(out[0].kind).toBe("skill")
  })

  it("extracts from fenced json block", () => {
    const bt = String.fromCharCode(96) // backtick
    const inner = '[{"kind": "command", "name": "y", "purpose": "p", "steps": [], "confidence": "medium"}]'
    const fence = bt + bt + bt + "json\n" + inner + "\n" + bt + bt + bt
    const out = parseCandidates(fence)
    expect(out).toHaveLength(1)
    expect(out[0].kind).toBe("command")
  })

  it("defaults bad kind to skill and bad confidence to medium", () => {
    const out = parseCandidates('[{"kind":"weird","name":"z","purpose":"p","steps":[],"confidence":"bogus"}]')
    expect(out).toHaveLength(1)
    expect(out[0].kind).toBe("skill")
    expect(out[0].confidence).toBe("medium")
  })

  it("rejects names that are not kebab-case", () => {
    const out = parseCandidates('[{"kind":"skill","name":"Bad Name","purpose":"p","steps":[]},{"kind":"skill","name":"good-name","purpose":"p","steps":[]}]')
    expect(out).toHaveLength(1)
    expect(out[0].name).toBe("good-name")
  })

  it("rejects empty purpose", () => {
    const out = parseCandidates('[{"kind":"skill","name":"x","purpose":"","steps":[]}]')
    expect(out).toHaveLength(0)
  })

  it("returns [] on non-array", () => {
    expect(parseCandidates('{"kind":"skill"}')).toEqual([])
    expect(parseCandidates("no json here")).toEqual([])
  })
})

describe("distill: gatherTranscript", () => {
  it("picks up user and assistant text messages", () => {
    const msgs = [
      { type: "user", text: "hello" },
      { type: "assistant", content: [{ type: "text", text: "hi there" }] },
      { type: "system", text: "ignored" },
      { type: "assistant", content: [{ type: "image", data: "x" }] },
    ]
    const t = gatherTranscript(msgs)
    expect(t).toContain("USER: hello")
    expect(t).toContain("ASSISTANT: hi there")
    expect(t).not.toContain("system")
  })

  it("caps at the transcript cap", () => {
    const long = "x".repeat(200000)
    const t = gatherTranscript([{ type: "user", text: long }])
    expect(t.length).toBeLessThanOrEqual(60000)
  })
})

describe("distill: artifactPath", () => {
  const root = "/tmp/proj"
  it("maps skill to .opencode/distill/skills/<name>/SKILL.md", () => {
    expect(artifactPath(candidates[0], root)).toBe(path.join(root, ".opencode", "distill", "skills", "check-build", "SKILL.md"))
  })
  it("maps command to .opencode/distill/commands/<name>.md", () => {
    expect(artifactPath(candidates[1], root)).toBe(path.join(root, ".opencode", "distill", "commands", "deploy-app.md"))
  })
  it("maps agent to .opencode/distill/agents/<name>.md", () => {
    expect(artifactPath(candidates[2], root)).toBe(path.join(root, ".opencode", "distill", "agents", "code-reviewer.md"))
  })
})

describe("distill: renderArtifact", () => {
  it("renders skill with frontmatter and numbered steps", () => {
    const out = renderArtifact(candidates[0])
    expect(out).toContain("---")
    expect(out).toContain("name: check-build")
    expect(out).toContain("1. npm run build")
    expect(out).toContain("2. inspect output")
  })

  it("renders command with frontmatter and bulleted steps", () => {
    const out = renderArtifact(candidates[1])
    expect(out).toContain("name: deploy-app")
    expect(out).toContain("- git push staging main")
  })
})

describe("distill: writeArtifact", () => {
  let dir: string
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "distill-test-"))
  })

  it("writes a new artifact exclusively", () => {
    const result = writeArtifact(candidates[0], dir)
    expect(result).toBe("written")
    const file = path.join(dir, ".opencode", "distill", "skills", "check-build", "SKILL.md")
    expect(fs.existsSync(file)).toBe(true)
    const content = fs.readFileSync(file, "utf-8")
    expect(content).toContain("name: check-build")
  })

  it("does not overwrite an existing artifact", () => {
    const first = writeArtifact(candidates[0], dir)
    expect(first).toBe("written")
    const second = writeArtifact(candidates[0], dir)
    expect(second).toBe("duplicate")
  })
})

describe("distill: pendingCandidatesPath", () => {
  it("returns a path under .opencode/state/sessions/<id>", () => {
    const p = pendingCandidatesPath("/tmp/proj", "ses_abc")
    expect(p).toBe(path.join("/tmp/proj", ".opencode", "state", "sessions", "ses_abc", "distill-candidates.json"))
  })
})

describe("distill: describe", () => {
  it("summarizes candidates", () => {
    const out = distillDescribe(candidates)
    expect(out).toContain("1. [high] skill check-build")
    expect(out).toContain("2. [medium] command deploy-app")
    expect(out).toContain("3. [low] agent code-reviewer")
  })

  it("says none when empty", () => {
    expect(distillDescribe([])).toBe("No candidates found.")
  })
})
