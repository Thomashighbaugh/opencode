/**
 * TUI entrypoint (OpenCode 2).
 *
 * Faces:
 *   /<hub-name>        → picker over that hub's subcommands, submits the routed payload
 *   /hubs-settings    → display scope + token estimates
 *   sidebar           → skill list with loaded marks, hub tags, token estimates
 *
 * The picker is the reason this package exists: MCP prompts are flat commands,
 * and the host exposes no selection API through MCP. `ui.dialog.select` is the
 * only searchable chooser in V2.
 */

import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import type { Plugin } from "@opencode/plugin/tui"

import { Service, config } from "./runtime/src/service.ts"
import { MemoryService } from "./runtime/src/memory.ts"
import { readMemoryState } from "./runtime/src/inject.ts"
import { REQUIRED_MODELS, isCached } from "../../skills/vectorize-context/scripts/onnx-runtime.ts"
import { readGraphCounts } from "./data/skills/graph-context/scripts/graphlib.ts"

import { hub, hubNames, render, renderIndex, route, getDelegation } from "./src/core"
import { loadSubcommandSpecFull } from "./data/hub-data"
import {
  extractLoadedSkills,
  type SkillScope,
} from "./src/skills"

const definePlugin = (plugin: Plugin.Definition): Plugin.Definition => plugin

type Prefs = { collapsed: boolean; scope: SkillScope; tokens: boolean }

function themeColor(color: any, fallback: string): string | undefined {
  try {
    if (color == null) return fallback
    // OpenTUI <text fg={...}> accepts string | RGBA directly
    return color
  } catch {
    return fallback
  }
}

/** Sidebar widths are fixed, so counts are abbreviated: 12, 1.2k, 3.4m. */
function compact(n: number): string {
  if (!Number.isFinite(n)) return "0"
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}m`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(Math.round(n))
}

export default definePlugin({
  id: "hubs",
  setup(ctx) {
    const directory: string | undefined = ctx.location?.directory
    if (directory) process.env.HUBS_PROJECT_ROOT = directory

    // Sidebar runtime rows. Both read local state only: no inference request.
    const projectID = String((ctx.location as any)?.project?.id ?? "")
    let runtimeService: any = null
    let memoryService: any = null
    try {
      runtimeService = new Service(directory ?? process.cwd(), projectID, config())
      memoryService = new MemoryService(directory ?? process.cwd(), projectID)
    } catch {}
    const [tokenLine, setTokenLine] = createSignal("token · —")
    const [memoryLine, setMemoryLine] = createSignal("memory · —")
    const [graphLine, setGraphLine] = createSignal("graph · —")

    const [prefs, mutatePrefs] = ctx.storage.store<Prefs>("prefs", {
      initial: { collapsed: false, scope: "hubs", tokens: true },
    })
    const [loaded, setLoaded] = createSignal<ReadonlySet<string>>(new Set<string>())
    // Which hub menus are expanded in the sidebar. Left click toggles; right click
    // opens the picker (the same dialog the MCP list opens).
    const [expanded, setExpanded] = createSignal<ReadonlySet<string>>(new Set<string>())
    const toggleMenu = (name: string) =>
      setExpanded((previous) => {
        const next = new Set(previous)
        if (next.has(name)) next.delete(name)
        else next.add(name)
        return next
      })

    const toast = (message: string, variant: "info" | "warning" | "error" = "info") =>
      ctx.ui.toast.show({ title: "Hubs", message, variant })

    const ensureSession = async (): Promise<string | undefined> => {
      const route = ctx.ui.router.current()
      const existing = route?.type === "session" ? route.sessionID : undefined
      if (existing) return existing
      let sessionID: string | undefined
      try {
        const created = await (ctx.client.session.create as any)({ directory, title: "hubs" })
        sessionID = (created as any)?.data?.id ?? (created as any)?.id
        if (sessionID && typeof (ctx.ui.router as any).navigate === "function") {
          try { (ctx.ui.router as any).navigate({ type: "session", sessionID }) } catch {}
        }
      } catch (error) {
        toast(`Could not create session: ${error instanceof Error ? error.message : String(error)}`, "error")
        return undefined
      }
      if (!sessionID) toast("Open a session first", "warning")
      return sessionID
    }

    /**
     * The routed payload is reference material, not conversation. Send it as a
     * synthetic message: the model reads it, the transcript never renders it,
     * and the visible turn stays the task the user typed.
     *
     * Hosts without `session.synthetic` fall back to the old single prompt, which
     * puts the payload back in the visible message — correctness over looks.
     */
    const submitSubcommand = async (payload: string, label: string, task: string) => {
      if (!payload.trim()) {
        toast(`Nothing to send: ${label} produced an empty payload`, "error")
        return
      }
      const sessionID = await ensureSession()
      if (!sessionID) return
      const visible = task.trim() || `Run ${label}`
      const synthetic = (ctx.client.session as any).synthetic
      try {
        if (typeof synthetic !== "function") {
          await ctx.client.session.prompt({
            sessionID,
            text: `${payload}\n\n${visible}`,
            resume: true,
            delivery: "steer",
          })
          return
        }
        await synthetic.call(ctx.client.session, {
          sessionID,
          text: payload,
          description: label,
          delivery: "queue",
          resume: false,
        })
        await ctx.client.session.prompt({ sessionID, text: visible, resume: true, delivery: "steer" })
      } catch (error) {
        toast(`Could not submit: ${error instanceof Error ? error.message : String(error)}`, "error")
      }
    }

    // A subcommand is a prefix, not the whole request: ask for the task text,
    // then send the payload behind the scenes.
    // An empty Enter re-opens the prompt instead of sending a task-less turn.
    const askAndSubmit = async (payload: string, title: string) => {
      for (;;) {
        const task = await ctx.ui.dialog.prompt({
          title,
          placeholder: "Describe the task (Enter to send, Esc to cancel)",
        })
        if (typeof task !== "string") return
        if (task.trim()) return submitSubcommand(payload, title, task)
        toast("Type the task first, or press Esc to cancel.", "warning")
      }
    }

    // ───────── full-definition popup (ctrl+s) ─────────

    function formatFullDefinition(name: string, full: NonNullable<ReturnType<typeof loadSubcommandSpecFull>>): string {
      const { spec, rulesContent, relatedSkillMeta } = full
      if (!spec) return `No definition found for ${name}`

      const lines: string[] = []
      lines.push(`${spec.label} — ${name}`)
      lines.push("")
      lines.push(`Description: ${spec.description}`)
      lines.push(`Reminder: ${spec.reminder}`)
      if (spec.inline) lines.push(`Inline: yes`)
      if (spec.phases) lines.push(`Phases: ${spec.phases}`)

      const delegation = getDelegation(spec)
      const delegationLabel =
        delegation.type === "skill" ? `skill: ${delegation.target}`
        : delegation.type === "agent" ? `agent: ${delegation.target}`
        : delegation.type === "command" ? `command: ${delegation.target}`
        : "inline (handled by hubs)"
      lines.push(`Delegation: ${delegationLabel}`)

      lines.push("")
      lines.push("## Detailed Description")
      lines.push(spec.detailedDescription || "")

      if (spec.tools?.length) {
        lines.push("")
        lines.push(`## Tools: ${spec.tools.join(", ")}`)
      }
      if (spec.rules?.length) {
        lines.push("")
        lines.push(`## Rules: ${spec.rules.join(", ")}`)
      }
      if (spec.relatedSkills?.length) {
        lines.push("")
        lines.push(`## Related Skills: ${spec.relatedSkills.join(", ")}`)
      }

      if (rulesContent?.length) {
        lines.push("")
        lines.push("## Inlined Rules")
        for (const rule of rulesContent) {
          lines.push(`### ${rule.name}`)
          lines.push(rule.content)
        }
      }

      if (relatedSkillMeta?.length) {
        lines.push("")
        lines.push("## Related Skill Details")
        for (const skill of relatedSkillMeta) {
          lines.push(`### ${skill.name}`)
          lines.push(skill.description || "")
        }
      }

      if (spec.examples?.length) {
        lines.push("")
        lines.push("## Examples")
        for (const ex of spec.examples) {
          lines.push(`- Input: ${ex.input}`)
          lines.push(`  Approach: ${ex.approach}`)
        }
      }

      if (spec.warnings?.length) {
        lines.push("")
        lines.push("## Warnings")
        for (const w of spec.warnings) {
          lines.push(`- ${w}`)
        }
      }

      return lines.join("\n")
    }

    function showDefinitionPopup(name: string, subLabel: string) {
      const full = loadSubcommandSpecFull(name, subLabel)
      const body = formatFullDefinition(name, full)
      ctx.ui.dialog.show(() => (
        <scrollbox width="100%" height="100%" scrollY>
          <box flexDirection="column" padding={1}>
            <text fg={ctx.theme.text.muted}>{body}</text>
          </box>
        </scrollbox>
      ))
      ctx.ui.dialog.set({ size: "xlarge", centered: true })
    }

    // ───────── hub subcommand picker ─────────

    async function openHub(name: string): Promise<"back" | void> {
      const definition = hub(name)
      if (!definition) return toast(`Unknown hub: ${name}`, "error")

      let showDefFor: string | null = null
      const choice = await ctx.ui.dialog.select<string | "back">({
        title: `${definition.name} — ${definition.subcommands.length} subcommands`,
        placeholder: "Filter subcommands",
        options: definition.subcommands.map((sub) => ({
          title: sub.label,
          value: sub.label,
          description: sub.description,
          category: sub.skill ? `skill: ${sub.skill}` : sub.command ? "command" : "prompt",
        })),
        search: (query, options) => {
          const needle = query.trim().toLowerCase()
          if (!needle) return options
          return options.filter((option) =>
            `${option.title} ${option.description ?? ""} ${option.category ?? ""}`.toLowerCase().includes(needle),
          )
        },
        actions: [
          {
            bind: "ctrl+l",
            title: "Index",
            side: "right",
            selection: "none",
            onTrigger: () => void submitSubcommand(renderIndex(), "hub index", "List the subcommands you can run."),
          },
          {
            bind: "ctrl+s",
            title: "Full definition",
            onTrigger: (subLabel) => { showDefFor = subLabel; return "back" as const },
          },
          {
            bind: "ctrl+," ,
            title: "Back to hubs",
            side: "right",
            selection: "none",
            onTrigger: () => "back" as const,
          },
        ],
      })

      if (showDefFor) {
        showDefinitionPopup(name, showDefFor)
        return
      }
      if (choice === "back" || choice === undefined) return "back"

      // A merged subcommand lists every mode with its description before the task prompt.
      const spec = loadSubcommandSpecFull(name, choice)?.spec
      const flagParts: string[] = []
      if (spec?.modes?.length) {
        const mode = await ctx.ui.dialog.select<string>({
          title: `${choice}: pick a mode`,
          placeholder: "Filter modes",
          options: spec.modes.map((m) => ({
            title: m.label,
            value: m.id,
            description: m.cost ? `${m.cost} ${m.description}` : m.description,
            category: m.agent ? `agent: ${m.agent}` : "mode",
          })),
        })
        if (mode === undefined) return "back"
        flagParts.push(`--mode ${mode}`)
      }
      if (spec?.modifiers?.length) {
        const remaining = [...spec.modifiers]
        while (remaining.length) {
          const picked = await ctx.ui.dialog.select<string>({
            title: `${choice}: add a modifier (optional)`,
            placeholder: "Pick one, or None to continue",
            options: [
              { title: "None", value: "", description: "Continue without another modifier", category: "modifier" },
              ...remaining.map((m) => ({
                title: m.label,
                value: m.id,
                description: m.cost ? `${m.cost} ${m.description}` : m.description,
                category: "modifier",
              })),
            ],
          })
          if (!picked) break
          flagParts.push(`--${picked}`)
          remaining.splice(remaining.findIndex((m) => m.id === picked), 1)
        }
      }
      const flags = flagParts.length ? flagParts.join(" ") : undefined
      await askAndSubmit(render(route(name, choice, flags, directory)), `${definition.name} — ${choice}${flags ? ` ${flags}` : ""}`)
    }

    async function openSettings() {
      const scope = await ctx.ui.dialog.select<SkillScope>({
        title: "Skill scope",
        current: prefs.scope,
        options: [
          { title: "Hub-referenced", value: "hubs" as SkillScope, description: "Only skills a hub subcommand cites" },
          { title: "All vendored", value: "all" as SkillScope, description: "Every skill shipped with the package" },
          { title: "Loaded only", value: "loaded" as SkillScope, description: "Skills loaded in this session" },
        ],
      })
      if (scope) void mutatePrefs((draft) => void (draft.scope = scope))

      const tokens = await ctx.ui.dialog.select<boolean>({
        title: "Token estimates",
        current: prefs.tokens,
        options: [
          { title: "Show", value: true },
          { title: "Hide", value: false },
        ],
      })
      if (tokens !== undefined) void mutatePrefs((draft) => void (draft.tokens = tokens))
    }

    ctx.keymap.layer(() => ({
      mode: "global",
      commands: [
        ...hubNames().map((name) => ({
          id: `hubs.${name}`,
          title: `Hub: ${name}`,
          group: "Hubs",
          slash: { name },
          run: () => void openHub(name),
        })),
        {
          id: "hubs.settings",
          title: "Hubs — sidebar settings",
          group: "Hubs",
          palette: true,
          slash: { name: "hubs-settings" },
          run: () => void openSettings(),
        },
      ],
    }))

    ctx.ui.slot({
      append: "sidebar.content",
      render: (input: any) => {
        createEffect(() => setLoaded(extractLoadedSkills(ctx.data.session.message.list(input.sessionID))))

        // Token-efficiency and memory rows. The token row reports context fill,
        // cache hit rate, tool runs, and the resource grade. The memory row
        // reports how many memories were injected this turn, how many were
        // auto-created, and whether the three ONNX models are present.
        createEffect(() => {
          const sessionID = String(input?.sessionID ?? "")
          if (!sessionID || !runtimeService) return
          try {
            ctx.data.session.message.list(sessionID)
          } catch {}

          const refresh = async () => {
            try {
              runtimeService.invalidate(sessionID)
              const q = await runtimeService.quality(sessionID)
              const warn = q.fillWarning?.level ?? q.toolCallWarning?.level ?? ""
              const compactions = q.compactions ? ` · ${q.compactions} compact` : ""
              let saved = 0
              try {
                const events = await runtimeService.savingsForSession(sessionID)
                // Session-scoped, no day window: a session that outlives 24h
                // used to report 0 forever. And only tokens actually removed
                // from context count — `meta-large-output` records the raw size
                // of a large result and `decision_extracted` records extracted
                // text, so summing either would report sizes as savings.
                const savingTypes = new Set(["compression", "delta_compression", "structure_map", "search_compression"])
                saved = (events ?? [])
                  .filter((e: any) => savingTypes.has(e.type))
                  .reduce((n: number, e: any) => n + Number(e.tokens ?? 0), 0)
              } catch {}
              const savedLabel = saved >= 1000 ? `${(saved / 1000).toFixed(1)}k` : String(Math.round(saved))
              setTokenLine(
                `token · fill ${Math.round(q.fillPct * 100)}% · cache ${Math.round(q.cacheHitPct ?? 0)}% · ${q.toolCalls} tools · ${q.resourceHealthGrade} · saved ${savedLabel} tok${compactions}${warn ? ` · ${warn}` : ""}`,
              )
            } catch {
              setTokenLine("token · no data")
            }

            try {
              const state = readMemoryState(directory ?? process.cwd(), sessionID)
              const stats = memoryService?.stats(projectID || null)
              const total = state?.total ?? stats?.total ?? 0
              const auto = Number(stats?.byOrigin?.["agent-observation"] ?? 0)
              const models = [
                isCached(REQUIRED_MODELS.embedder),
                isCached(REQUIRED_MODELS.reranker),
                isCached(REQUIRED_MODELS.classifier),
              ]
              const onnx = models.every(Boolean) ? "onnx ok" : `${models.filter(Boolean).length}/3 onnx`
              setMemoryLine(`memory · ${state?.loaded ?? 0}/${total} injected · ${auto} auto · ${onnx}`)
            } catch {
              setMemoryLine("memory · —")
            }

            // The knowledge graph is the other half of what the memory row is
            // counting from: stored knowledge, linked. Read-only, and "not
            // built" is a real state — a zero would read as "empty graph".
            try {
              const counts = readGraphCounts(directory ?? process.cwd())
              setGraphLine(counts ? `graph · ${compact(counts.nodes)} nodes · ${compact(counts.edges)} edges` : "graph · not built")
            } catch {
              setGraphLine("graph · —")
            }
          }

          void refresh()
          const timer = setInterval(() => void refresh(), 3000)
          onCleanup(() => clearInterval(timer))
        })

        const menus = createMemo(() =>
          hubNames().map((name) => {
            const definition = hub(name)
            return { name, subs: definition?.subcommands.map((sub) => sub.label) ?? [] }
          }),
        )

        return (
          <Show when={!prefs.collapsed}>
            <box flexDirection="column" gap={0}>
              <text fg={themeColor(ctx.theme.current?.textMuted, "#888888")}>{tokenLine()}</text>
              <text fg={themeColor(ctx.theme.current?.textMuted, "#888888")}>{"─".repeat(32)}</text>
              <text fg={themeColor(ctx.theme.current?.textMuted, "#888888")}>{memoryLine()}</text>
              <text fg={themeColor(ctx.theme.current?.textMuted, "#888888")}>{graphLine()}</text>
              <text fg={themeColor(ctx.theme.current?.textMuted, "#888888")}>{"─".repeat(32)}</text>
              <text fg={themeColor(ctx.theme.current?.text, "#ffffff")}>{`Hubs · ${menus().length} menus · /hubs`}</text>
              <For each={menus()}>
                {(menu: { name: string; subs: string[] }) => {
                  // Read the signal inside reactive positions (JSX expressions /
                  // Show accessor) so a left click on the row actually expands
                  // the inline subcommand list. A plain `const isExpanded = ...`
                  // snapshot is evaluated once and never updates.
                  const isExpanded = () => expanded().has(menu.name)
                  return (
                    <box flexDirection="column">
                      <text
                        fg={themeColor(ctx.theme.current?.primary, "#ffffff")}
                        onMouseUp={(event: any) => {
                          if (event?.button === 2) void openHub(menu.name)
                          else toggleMenu(menu.name)
                        }}
                      >
                        {`${isExpanded() ? "▾" : "▸"} /${menu.name} (${menu.subs.length})`}
                      </text>
                      <Show when={isExpanded()}>
                        <For each={menu.subs}>
                          {(sub: string) => (
                            <text
                              fg={themeColor(ctx.theme.current?.textMuted, "#888888")}
                              onMouseUp={() => showDefinitionPopup(menu.name, sub)}
                            >{`    ${sub}`}</text>
                          )}
                        </For>
                      </Show>
                    </box>
                 )}}
              </For>
            </box>
          </Show>
        )
      },
    })
  },
})
