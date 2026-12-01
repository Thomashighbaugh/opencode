/**
 * goal-turn.ts: pure helpers for goal-wire.ts, kept free of bun:sqlite so they
 * run under Vitest.
 *
 *   parseV2Turn  turn text and tool count from a V2 session_message row
 *   loopGate     why [goal:complete] must be refused while a loop contract is open
 *
 * loopGate reads the hubs loop state as plain JSON instead of importing hubs
 * code, so plugins/hooks stays independent of plugins/hubs.
 */

import * as fs from "node:fs"
import * as path from "node:path"

export type Turn = { messageID: string; text: string; tokens: number; tools: number }

/** V2 keeps a whole turn in one row: data.content is the array of parts. Tokens are filled in by the caller. */
export function parseV2Turn(id: string, data: string): Turn | null {
  let parsed: any
  try {
    parsed = JSON.parse(data || "{}")
  } catch {
    return null
  }
  const content: any[] = Array.isArray(parsed?.content) ? parsed.content : []
  let text = ""
  let tools = 0
  for (const part of content) {
    if (part?.type === "text" && typeof part.text === "string") text += part.text + "\n"
    if (part?.type === "tool") tools++
  }
  return { messageID: String(id), text, tokens: 0, tools }
}

/**
 * A loop contract settles (green or escalated) and releases the active slot in
 * the same write, so an active slot always means an open contract.
 */
export function loopGate(directory: string): string | null {
  const dir = path.join(directory, ".opencode", "state", "loop")
  let slug: unknown
  try {
    slug = JSON.parse(fs.readFileSync(path.join(dir, "active.json"), "utf-8"))?.slug
  } catch {
    return null
  }
  if (typeof slug !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null
  let contract: any
  try {
    contract = JSON.parse(fs.readFileSync(path.join(dir, `${slug}.json`), "utf-8"))
  } catch {
    return null
  }
  if (contract?.outcome) return null
  return (
    `[goal:complete] was not accepted: loop contract "${slug}" is still open. ` +
    `Run loopContract action=check. The goal can complete once the contract settles green; ` +
    `if check reports "gated", follow gate.next first.`
  )
}
