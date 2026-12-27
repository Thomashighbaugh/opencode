/**
 * plugins/hooks/distill.ts — Automatic distill-on-compaction.
 *
 * Decomposed from opencode-distill (jadmadi/opencode-distill):
 *   - gather transcript from session messages
 *   - detect repeated multi-step workflow candidates via LLM
 *   - parse + validate candidate schema
 *   - map kind -> per-project artifact path (.opencode/distill/{skills,commands,agents})
 *   - render artifact (frontmatter + purpose + steps)
 *   - exclusive write (never overwrite)
 *
 * No OpenCode SDK import: pure functions, testable in isolation.
 * The caller (compaction hook + chat.message hook) decides when to run
 * and where to write. Artifacts go into the current project's .opencode/,
 * never the global config root.
 */

import { mkdirSync, writeFileSync } from "fs"
import { dirname, join } from "path"

export type Kind = "skill" | "command" | "agent"

export interface Candidate {
  kind: Kind
  name: string
  purpose: string
  steps: string[]
  confidence: "high" | "medium" | "low"
}

const KINDS: Kind[] = ["skill", "command", "agent"]
const CONFIDENCES: ("high" | "medium" | "low")[] = ["high", "medium", "low"]
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/
const TRANSCRIPT_CAP = 60000

// Prompt sent to the model to find repeated multi-step workflows.
export function candidatePrompt(transcript: string): string {
  return [
    "Find repeated multi-step workflows in the session transcript below.",
    "A candidate must appear at least twice, or be a clearly reusable procedure.",
    "Return a JSON array and nothing else. Each item is:",
    '{"kind":"skill|command|agent","name":"kebab-case","purpose":"one sentence","steps":["..."],"confidence":"high|medium|low"}',
    "Prefer high-confidence, concrete workflows. If there are none, return [].",
    "",
    transcript,
  ].join("\n")
}

function isArray(text: string): boolean {
  try {
    return Array.isArray(JSON.parse(text))
  } catch {
    return false
  }
}

// Every balanced bracket pair at depth zero, ignoring brackets inside strings.
function scanArrays(text: string): string[] {
  const found: string[] = []
  let start = -1
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
    } else if (char === "[") {
      if (depth === 0) start = index
      depth += 1
    } else if (char === "]" && depth > 0) {
      depth -= 1
      if (depth === 0 && start !== -1) {
        found.push(text.slice(start, index + 1))
        start = -1
      }
    }
  }
  return found
}

function extractJson(raw: string): string | undefined {
  const fences = [...raw.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((match) => match[1].trim())
  for (const fence of fences) if (isArray(fence)) return fence
  for (const candidate of scanArrays(raw)) if (isArray(candidate)) return candidate
  return undefined
}

/** Parse and validate candidate objects from model output. */
export function parseCandidates(text: unknown): Candidate[] {
  const raw = typeof text === "string" ? text : ""
  const json = extractJson(raw)
  if (!json) return []
  try {
    const parsed = JSON.parse(json)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item === "object")
      .map((item: any) => ({
        kind: KINDS.includes(item.kind) ? item.kind : ("skill" as Kind),
        name: typeof item.name === "string" ? item.name.trim() : "",
        purpose: typeof item.purpose === "string" ? item.purpose.trim() : "",
        steps: Array.isArray(item.steps) ? item.steps.filter((s: unknown) => typeof s === "string") : [],
        confidence: CONFIDENCES.includes(item.confidence) ? item.confidence : ("medium" as const),
      }))
      // A name becomes a path segment and a frontmatter value, so only a safe
      // kebab-case name is accepted. This blocks path traversal and colons.
      .filter((c) => c.name && c.purpose && NAME_PATTERN.test(c.name))
  } catch {
    return []
  }
}

/** Gather user+assistant text from compaction event messages. Capped at TRANSCRIPT_CAP chars. */
export function gatherTranscript(messages: any[]): string {
  const lines: string[] = []
  let used = 0
  for (const m of messages) {
    let line = ""
    if (m?.type === "user") {
      line = `USER: ${m.text ?? ""}`
    } else if (m?.type === "assistant") {
      const content = Array.isArray(m.content) ? m.content : []
      const text = content
        .filter((p: any) => p?.type === "text")
        .map((p: any) => p.text ?? "")
        .join(" ")
      line = `ASSISTANT: ${text}`
    }
    if (!line) continue
    const block = line + "\n"
    if (used + block.length > TRANSCRIPT_CAP) {
      const room = TRANSCRIPT_CAP - used
      if (room > 0) lines.push(block.slice(0, room))
      break
    }
    lines.push(block)
    used += block.length
  }
  return lines.join("").slice(0, TRANSCRIPT_CAP)
}

/** Map candidate kind + name to a per-project artifact path under .opencode/distill/. */
export function artifactPath(candidate: Candidate, projectRoot: string): string {
  const distillDir = join(projectRoot, ".opencode", "distill")
  if (candidate.kind === "skill") return join(distillDir, "skills", candidate.name, "SKILL.md")
  if (candidate.kind === "command") return join(distillDir, "commands", `${candidate.name}.md`)
  return join(distillDir, "agents", `${candidate.name}.md`)
}

/** Render a candidate as a markdown artifact with YAML frontmatter. */
export function renderArtifact(candidate: Candidate): string {
  const description = JSON.stringify(candidate.purpose)
  const head = ["---", `name: ${candidate.name}`, `description: ${description}`, "---", "", candidate.purpose, ""]
  if (candidate.kind === "skill") {
    return [...head, "## Steps", ...candidate.steps.map((step, index) => `${index + 1}. ${step}`), ""].join("\n")
  }
  const bullets = candidate.steps.map((step) => `- ${step}`)
  return [...head, ...bullets, ""].join("\n")
}

/** Exclusive-write an artifact. Never overwrites an existing file. */
export function writeArtifact(candidate: Candidate, projectRoot: string): "written" | "duplicate" | "error" {
  const path = artifactPath(candidate, projectRoot)
  try {
    // Create the full parent directory (e.g. .../skills/<name>/ for skills,
    // .../commands/ for commands/agents).
    mkdirSync(dirname(path), { recursive: true })
  } catch {
    // best effort — writeFileSync will surface a real error if it still fails
  }
  try {
    writeFileSync(path, renderArtifact(candidate), { flag: "wx" })
    return "written"
  } catch (err: any) {
    if (err?.code === "EEXIST") return "duplicate"
    return "error"
  }
}

/**
 * Deterministic repeat detection: no LLM call, no out-of-band generation.
 * Splits the transcript into step-like lines and finds contiguous runs that
 * appear at least twice. Each repeated run becomes a candidate artifact.
 * Pure function — zero API calls, zero orphaned tool-call IDs.
 */
export function detectRepeats(transcript: string): Candidate[] {
  const lines = transcript
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    // Drop the USER:/ASSISTANT: prefixes so the same step matches across turns
    .map((l) => l.replace(/^(USER|ASSISTANT):\s*/, ""))

  const window = 3 // steps per candidate workflow
  const seen = new Map<string, { count: number; first: string[] }>()
  for (let i = 0; i + window <= lines.length; i++) {
    const seq = lines.slice(i, i + window).join("\n")
    const existing = seen.get(seq)
    if (existing) {
      existing.count++
    } else {
      seen.set(seq, { count: 1, first: [...seq.split("\n")] })
    }
  }

  const candidates: Candidate[] = []
  const emitted = new Set<string>()
  for (const [seq, info] of seen) {
    if (info.count < 2) continue
    const nameBase = info.first[0]?.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 40) || "repeat"
    const name = emitted.has(nameBase) ? `${nameBase}-${info.count}` : nameBase
    emitted.add(name)
    const steps = info.first.filter(Boolean)
    if (steps.length === 0) continue
    candidates.push({
      kind: "skill",
      name,
      purpose: `Repeated ${steps.length}-step workflow found ${info.count} time(s) in session`,
      steps,
      confidence: info.count >= 3 ? ("high" as const) : ("medium" as const),
    })
  }
  return candidates
}

/** Human-readable summary of candidates. */
export function describe(candidates: Candidate[]): string {
  if (candidates.length === 0) return "No candidates found."
  return candidates
    .map((candidate, index) => `${index + 1}. [${candidate.confidence}] ${candidate.kind} ${candidate.name}: ${candidate.purpose} (${candidate.steps.length} steps)`)
    .join("\n")
}

/** Pending-candidates state file path for a session. */
export function pendingCandidatesPath(projectRoot: string, sessionId: string): string {
  return join(projectRoot, ".opencode", "state", "sessions", sessionId, "distill-candidates.json")
}
