/**
 * ax-guard — server entrypoint (OpenCode 2).
 *
 * Rejects bash commands whose first HTTP step is curl/wget, or a throwaway
 * python/node parser fetches a URL. The rejection message names the ax call to
 * use instead, so the correction is in the error the model reads.
 *
 * This is the enforcement half of `rules/ax-first.md`; the rule alone was being
 * diluted across sixteen instruction files, especially in research runs.
 */

import { axGuard } from "./guard.ts"
import { isShellTool, shellCommand } from "../lib/tool-names.ts"

export default {
  id: "ax-guard",
  async setup(ctx: any) {
    await ctx.tool.hook("execute.before", (event: any) => {
      // The host names the shell tool `bash` or `shell` depending on the session.
      if (!isShellTool(event.tool)) return
      const command = shellCommand(event.input)
      if (command === null) return
      const rejection = axGuard(command)
      if (rejection) throw new Error(rejection)
    })
  },
}
