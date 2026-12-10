import { z } from "zod/v4"
import { isSafeSegment } from "./paths"
import type { ToolDefinition } from "./types"

const input = z.object({})

export default {
  name: "getSessionID",
  description: "Get current session ID",
  input,
  async execute(args, context) {
    // Not cached. The cache key is the tool name plus `{}`, which is identical
    // for every session, so the first session's id was answered for all of them
    // until the TTL expired — and callers key session-scoped state on it.
    const sessionID = context.sessionID
    if (!sessionID) return { content: JSON.stringify({ error: "No session ID in tool context" }) }
    if (!isSafeSegment(sessionID)) return { content: JSON.stringify({ error: `Invalid session ID: ${sessionID}` }) }
    return { content: sessionID }
  },
} satisfies ToolDefinition<z.infer<typeof input>>
