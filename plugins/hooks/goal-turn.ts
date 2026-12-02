/**
 * goal-turn.ts: pure helpers for goal-wire.ts, kept free of bun:sqlite so they
 * run under Vitest.
 *
 *   parseV2Turn  turn text and tool count from a V2 session_message row
 */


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

