import { z } from "zod/v4"
import * as fs from "fs"
import * as path from "path"
import { isInsideRoot, isSafeSegment } from "./paths"
import type { ToolDefinition } from "./types"

const input = z.object({})

const ROOT = path.join(process.env.TMPDIR || "/tmp", "opencode", "git", "commit-messages")

/** Resolve the per-session message file, or an error string. */
function sessionFile(sessionID: string | undefined): { path: string } | { error: string } {
  if (!sessionID) return { error: "No session ID in tool context" }
  if (!isSafeSegment(sessionID)) return { error: `Invalid session ID: ${sessionID}` }
  const filePath = path.join(ROOT, sessionID)
  if (!isInsideRoot(ROOT, filePath)) return { error: `Invalid session ID: ${sessionID}` }
  return { path: filePath }
}

export default {
  name: "getCommitMessage",
  description: "Get the upserted commit message from $TMPDIR/opencode/git/commit-messages/sessionID folder",
  input,
  async execute(args, context) {
    // Not cached: the key would be the tool name plus `{}`, which is identical
    // for every session, so one session's draft was returned for another's.
    // Reading this file is a single small read.
    const target = sessionFile(context.sessionID)
    if ("error" in target) return { content: target.error }

    if (fs.existsSync(target.path)) {
      return { content: fs.readFileSync(target.path, "utf-8") }
    }

    return { content: `Commit message for session ID ${context.sessionID} does not exist` }
  },
} satisfies ToolDefinition<z.infer<typeof input>>
