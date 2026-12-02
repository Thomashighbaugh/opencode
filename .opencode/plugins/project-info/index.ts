/**
 * project-info — OpenCode 2 tool plugin.
 *
 * V2 removed file-based tool discovery: a file under `.opencode/tools/` is
 * inert until a plugin registers it. This file *is* that plugin — OpenCode 2
 * auto-discovers every directory under `.opencode/plugins/` and loads its
 * `index.ts`.
 */

interface Args {}

const input = {
  type: "object" as const,
  properties: {},
}

export default {
  id: "project-info",
  setup(ctx: any) {
    ctx.tool.transform((editor: any) => {
      editor.add({
        name: "project-info",
        description: "Returns project metadata including language, framework, build/test/lint commands, and conventions.",
        input,
        options: { codemode: false },
        execute: async (_args: Args) => ({
          content: JSON.stringify(
            {
              language: "typescript",
              version: "5.x",
              framework: "opencode-plugin",
              packageManager: "npm",
              buildCommand: "Not configured (source is executed directly by Bun and the OpenCode host)",
              testCommand: "npx vitest run && bun test plugins/hubs",
              lintCommand: "npm run check-all (agent format + config schema compliance)",
              devCommand: "Not configured (plugins load from the config directory)",
              sourceDir: "plugins/",
              testDir: "tests",
              style: "Not applicable (no CSS in this configuration)",
              testing: "vitest for tests/, bun test for plugins/hubs",
              architecture: "Hub-routed configuration: 11 lifecycle menus with 56 subcommands, plugin packages under plugins/, 31 subagents in agents/",
              lint: "npm run check-all",
              ci: "Not configured",
              deployment: "Not configured",
              keyFiles: ["opencode.jsonc", "AGENTS.md"],
              directories: {
                plugins: "plugins",
                agents: "agents",
                skills: "skills",
                tools: "tools",
                rules: "rules",
                tests: "tests",
              },
              subcommands: 56,
              subagents: 32,
              hubMenus: 11,
            },
            null,
            2,
          ),
        }),
      })
    })
  },
}
