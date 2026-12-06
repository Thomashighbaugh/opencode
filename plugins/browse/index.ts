/**
 * browse — keeps the browse browser available to every session.
 *
 * The browse MCP is only as good as the browser behind it: with no browser
 * connected, every browse call fails. This plugin owns that browser end to end,
 * so the human never starts it and no session has to remember to.
 *
 *   on setup        → ensure Xvfb :99 + Chromium with the extension (idempotent)
 *   browse-browser  → status / provision / start / stop / restart / pair, for diagnosis
 *
 * State (extension, paired profile, pid files, logs) lives in the gitignored
 * `.opencode/state/browse/`, so a pairing made once serves every later session
 * in every project. The desktop display never appears here: this runs on :99.
 */

import { ensure, execute, description, input, name } from "./browser.ts"

export default {
  id: "browse",

  async setup(ctx: any) {
    if (ctx?.tool?.transform) {
      await ctx.tool.transform((editor: any) => {
        editor.add({
          name,
          description,
          input,
          options: { codemode: false },
          execute: async (args: any) => execute(args),
        })
      })
    }

    // Not awaited: the first run downloads the extension, and a slow or failing
    // start must never hold up the session or the plugin load.
    if (process.env.VITEST || process.env.NODE_ENV === "test" || process.env.BROWSE_NO_AUTOSTART) return
    void ensure().catch(() => {})
  },
}
