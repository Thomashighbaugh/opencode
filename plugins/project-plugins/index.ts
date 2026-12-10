/**
 * project-plugins — loads project-local OpenCode 2 plugins.
 *
 * OpenCode 1.19.x omits the `plugins` key from project opencode.jsonc during
 * config resolution (V1 incompatibility), so project plugins listed there are
 * never loaded. This loader attempts to register each project plugin through
 * `ctx.plugin.add(...)`. In 1.19.x the host does not expose `ctx.tool` to
 * plugin setup, so custom plugin tools are not yet available to agents; the
 * plugin source is fixed and ready for a version that supports project plugins.
 */

import browserPlugin from "/home/tlh/Data/Projects/Jobs/simple-technical-resume/.opencode/plugins/browser/index.ts"
import resumeAuditPlugin from "/home/tlh/Data/Projects/Jobs/simple-technical-resume/.opencode/plugins/resume-audit/index.ts"
import jobSearchPlugin from "/home/tlh/Data/Projects/Jobs/simple-technical-resume/.opencode/plugins/job-search/index.ts"
import submitApplicationPlugin from "/home/tlh/Data/Projects/Jobs/simple-technical-resume/.opencode/plugins/submit-application/index.ts"
import jobTrackPlugin from "/home/tlh/Data/Projects/Jobs/simple-technical-resume/.opencode/plugins/job-track/index.ts"
import trackApplicationPlugin from "/home/tlh/Data/Projects/Jobs/simple-technical-resume/.opencode/plugins/track-application/index.ts"

const PLUGINS = [
  browserPlugin,
  resumeAuditPlugin,
  jobSearchPlugin,
  submitApplicationPlugin,
  jobTrackPlugin,
  trackApplicationPlugin,
]

export default {
  id: "project-plugins",
  async setup(ctx: any) {
    const pluginApi = ctx.plugin
    if (!pluginApi?.add) return

    for (const plugin of PLUGINS) {
      try {
        await pluginApi.add(plugin)
      } catch {
        // OpenCode 1.19.x does not expose ctx.tool to plugin setup;
        // plugin tools are not yet available to agents in this version.
      }
    }
  },
}
