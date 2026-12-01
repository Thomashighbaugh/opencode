/**
 * V2 goal wiring: read the finished assistant turn from OpenCode's DB, record it
 * against the goal budget, and ask for a continuation only when the goal is
 * still active and under budget.
 *
 * One opencode.db holds sessions in two schemas: V1 (`message` + `part`) and V2
 * (`session_v2` + `session_message`, parts inside data.content). readTurn tries
 * V1, then V2. Before the V2 path existed, V2 sessions read as null and /goal
 * never recorded, completed or continued in them.
 *
 * [goal:complete] is refused while a loop contract is open (goal-turn.ts loopGate).
 */
import { Database } from "bun:sqlite"
import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { blockGoal, buildContinueMessage, checkGoalMarkers, completeGoal, getGoal, recordTurn } from "./goal.ts"
import { loopGate, parseV2Turn, type Turn } from "./goal-turn.ts"

const SEEN = new Map<string, string>()
const V2_TOTALS = new Map<string, number>()

function dbPath(): string {
  return process.env.OPENCODE_DB?.trim() || join(homedir(), ".local/share/opencode/opencode.db")
}

function readV1(db: Database, sessionID: string): Turn | null {
  try {
    const msg = db.query(
      "SELECT id, data FROM message WHERE session_id = ? AND json_extract(data, '$.role') = 'assistant' ORDER BY time_created DESC LIMIT 1",
    ).get(sessionID) as any
    if (!msg) return null
    const info = JSON.parse(msg.data || "{}")
    const parts = db.query(
      "SELECT data FROM part WHERE message_id = ? ORDER BY time_created ASC, id ASC",
    ).all(msg.id) as any[]
    let text = ""
    let tools = 0
    for (const row of parts) {
      const p = JSON.parse(row.data || "{}")
      if (p.type === "text" && typeof p.text === "string") text += p.text + "\n"
      if (p.type === "tool") tools++
    }
    const tokens = Number(info.tokens?.input ?? 0) + Number(info.tokens?.output ?? 0) +
      Number(info.tokens?.cache?.read ?? 0) + Number(info.tokens?.cache?.write ?? 0)
    return { messageID: String(msg.id), text, tokens, tools }
  } catch {
    // Missing V1 tables are normal on a V2-only database.
    return null
  }
}

function readV2(db: Database, sessionID: string): Turn | null {
  try {
    const msg = db.query(
      "SELECT id, data FROM session_message WHERE session_id = ? AND type = 'assistant' ORDER BY seq DESC LIMIT 1",
    ).get(sessionID) as any
    if (!msg) return null
    const turn = parseV2Turn(String(msg.id), String(msg.data ?? ""))
    if (!turn) return null
    // V2 messages carry no token counts. session_v2 keeps running totals, so a
    // turn costs the delta since the last read; the first read counts 0.
    const row = db.query(
      "SELECT coalesce(tokens_input,0) + coalesce(tokens_output,0) + coalesce(tokens_cache_read,0) + coalesce(tokens_cache_write,0) AS t FROM session_v2 WHERE id = ?",
    ).get(sessionID) as any
    const total = Number(row?.t ?? 0)
    const previous = V2_TOTALS.get(sessionID)
    V2_TOTALS.set(sessionID, total)
    return { ...turn, tokens: previous === undefined ? 0 : Math.max(0, total - previous) }
  } catch {
    return null
  }
}

function readTurn(sessionID: string): Turn | null {
  const path = dbPath()
  if (!existsSync(path)) return null
  let db: Database | null = null
  try {
    db = new Database(path, { readonly: true })
    db.exec("PRAGMA busy_timeout=500")
    return readV1(db, sessionID) ?? readV2(db, sessionID)
  } catch {
    return null
  } finally {
    try { db?.close() } catch {}
  }
}

async function steer(ctx: any, sessionID: string, text: string): Promise<void> {
  try {
    await ctx.session.prompt({ sessionID, text, resume: true, delivery: "steer" })
  } catch {
    // A failed continuation must not break the hook pipeline.
  }
}

export async function maybeContinueGoal(ctx: any, directory: string, sessionID: string): Promise<void> {
  const state = getGoal(sessionID)
  if (!state || state.stopped) return
  const turn = readTurn(sessionID)
  if (!turn) return
  if (SEEN.get(sessionID) === turn.messageID) return
  SEEN.set(sessionID, turn.messageID)

  const marker = checkGoalMarkers(turn.text)
  if (marker.type === "complete") {
    const gate = loopGate(directory)
    if (!gate) {
      completeGoal(directory, sessionID, marker.evidence || "verified by assistant")
      return
    }
    // Refused: count the turn and continue within budget, leading with the reason.
    recordTurn(sessionID, turn.tokens, turn.text, turn.tools > 0)
    const next = buildContinueMessage(sessionID)
    if (next) await steer(ctx, sessionID, `${gate}\n\n${next}`)
    return
  }
  if (marker.type === "blocked") {
    blockGoal(directory, sessionID, marker.blocker || "blocked by assistant")
    return
  }

  recordTurn(sessionID, turn.tokens, turn.text, turn.tools > 0)
  const next = buildContinueMessage(sessionID)
  if (next) await steer(ctx, sessionID, next)
}
