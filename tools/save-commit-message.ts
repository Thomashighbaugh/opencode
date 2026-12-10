import { z } from "zod/v4"
import * as fs from "fs"
import * as path from "path"
import { isInsideRoot, isSafeSegment } from "./paths"
import type { ToolDefinition } from "./types"

const input = z.object({
  commitMessage: z.string().describe("Commit message"),
})

const ROOT = path.join(process.env.TMPDIR || "/tmp", "opencode", "git", "commit-messages")

/** Resolve the per-session message file, or an error string. */
function sessionFile(sessionID: string | undefined): { path: string } | { error: string } {
  if (!sessionID) return { error: "No session ID in tool context" }
  // The id becomes a directory name. It normally looks like `ses_...`, but it
  // is not something this tool should trust to be one path segment.
  if (!isSafeSegment(sessionID)) return { error: `Invalid session ID: ${sessionID}` }
  const filePath = path.join(ROOT, sessionID)
  if (!isInsideRoot(ROOT, filePath)) return { error: `Invalid session ID: ${sessionID}` }
  return { path: filePath }
}

export default {
  name: "saveCommitMessage",
  description: "Upsert commits message in $TMPDIR/opencode/git/commit-messages/sessionID folder",
  input,
  async execute(args, context) {
    const target = sessionFile(context.sessionID)
    if ("error" in target) {
      return { content: JSON.stringify({ success: false, error: target.error }) }
    }

    fs.mkdirSync(path.dirname(target.path), { recursive: true })
    fs.writeFileSync(target.path, args.commitMessage)

    return { content: "Commit message upserted successfully" }
  },
} satisfies ToolDefinition<z.infer<typeof input>>
