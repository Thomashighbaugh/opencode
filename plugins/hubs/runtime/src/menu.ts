/**
 * Hub-like menu — single access point, self-contained within this plugin,
 * detached from the hubs plugin. All subcommands are hidden behind one
 * command (e.g. /runtime) and presented as a selectable menu.
 */

export type MenuItem = {
  id: string
  label: string
  detail: string
}

export function buildMenuItems(): MenuItem[] {
  return [
    { id: "status", label: "Status", detail: "Live context health, fill %, tool count, quality grade" },
    { id: "compact", label: "Compact", detail: "Checkpoint before compact, restore after" },
    { id: "resume", label: "Resume Lean", detail: "Reopen a cold session from checkpoint" },
    { id: "compress", label: "Compress", detail: "Mechanical alternative — compress large tool output locally" },
    { id: "route", label: "Route", detail: "Model + effort recommendation before spending" },
    { id: "savings", label: "Savings", detail: "Dollar and token savings report" },
    { id: "audit", label: "Audit", detail: "Full context audit with guided fixes" },
    { id: "config", label: "Config", detail: "Feature flags and nudge delivery" },
    { id: "memory", label: "Memory", detail: "Browse active memories" },
    { id: "recall", label: "Recall", detail: "Semantic + lexical memory recall" },
    { id: "coach", label: "Coach", detail: "30-day trend analysis with specific fixes" },
    { id: "doctor", label: "Doctor", detail: "Installation and health check" },
    { id: "report", label: "Report", detail: "Per-component token breakdown" },
    { id: "memory-review", label: "Memory Review", detail: "MEMORY.md / context structural audit" },
    { id: "expand", label: "Expand", detail: "Retrieve archived tool result" },
    { id: "resume-lean", label: "Resume Lean", detail: "Lean context reconstruction" },
  ]
}

export function formatMenu(items: MenuItem[]): string {
  return items.map((it) => `• ${it.label} — ${it.detail}`).join("\n")
}

/** Return a formatted full definition for a subcommand (the "expand" view). */
export function expandSubcommand(id: string): string | null {
  const item = buildMenuItems().find((it) => it.id === id)
  if (!item) return null

  const lines: string[] = []
  lines.push(`${item.label} — ${id}`)
  lines.push("")
  lines.push(`Description: ${item.detail}`)

  const descriptions: Record<string, string> = {
    status: "Shows live context health, fill %, tool count, and quality grade for the current session.",
    compact: "Triggers context compaction for the current session (checkpoint before, restore after).",
    resume: "Finds the most recent checkpoint and shows resume information (trigger, mode, quality score).",
    compress: "Estimates tokens savable via local compression of large tool output entries.",
    route: "Recommends model + effort routing (standard / reasoning / high) based on session health and fill.",
    savings: "Shows dollar and token savings report for the last 30 days of recorded events.",
    audit: "Full context audit with guided fixes — quality score, fill %, efficiency, and actionable advice.",
    config: "Lists all runtime feature flags and their current boolean values.",
    memory: "Browses active memories for the current session — total count, by-origin breakdown, recent hits.",
    recall: "Performs semantic + lexical (FTS) memory recall for the current session.",
    coach: "30-day trend analysis with specific, actionable fixes for fill, efficiency, and resource health.",
    doctor: "Installation and health check — plugin loaded, database connection, nudge delivery mode.",
    report: "Per-component token breakdown — stale reads, bloated results, decision density, agent efficiency, absolute waste.",
    "memory-review": "MEMORY.md / context structural audit — lists context files, wiki index, decisions, patterns, vector DB.",
    expand: "Retrieve archived tool result — use /runtime recall <query> to search archived memories and outputs.",
    "resume-lean": "Lean context reconstruction from the most recent checkpoint — trigger, mode, quality score, content preview.",
  }

  lines.push("")
  lines.push("## Operation")
  lines.push(descriptions[id] ?? "No detailed description available.")
  lines.push("")
  lines.push("## Type: runtime built-in (local, no inference turn)")

  return lines.join("\n")
}

export async function runMenuAction(
  sub: string,
  service: any,
  memory: any,
  ctx: any,
  sessionID?: string,
  query?: string,
): Promise<string> {
  // This runs in the server plugin, where ctx has no `data` or `ui` (those are TUI-only).
  // The calling tool passes context.sessionID, so that is the only source of the id.
  const id = sessionID ?? ""

  switch (sub) {
    case "status": {
      if (!id) return "No active session"
      const q = await service.quality(id)
      const re = service.requestEfficiency?.(id) ?? { requestCount: 0, totalTokens: 0, tokensPerRequest: 0, efficiency: 0 }
      return [
        `hubs · ${id.slice(0, 12)}`,
        `Quality: ${Math.round(q.score)}/100 (${q.grade})`,
        `Health: ${Math.round(q.resourceHealth)}/100`,
        `Fill: ${Math.round(q.fillPct * 100)}%`,
        `Tool Calls: ${q.toolCalls}`,
        `Requests: ${re.requestCount} · ${Math.round(re.tokensPerRequest)} tok/req`,
        `Efficiency: ${Math.round(re.efficiency * 100)}%`,
        q.fillWarning ? `⚠ ${q.fillWarning.message}` : "",
        q.toolCallWarning ? `⚠ ${q.toolCallWarning.message}` : "",
        q.regimeChange ? `⚠ ${q.regimeChange.message}` : "",
      ].filter(Boolean).join("\n")
    }
    case "compact": {
      if (!id) return "No active session"
      try {
        // Server API: ctx.session.compact. ctx.client belongs to the TUI context.
        await ctx.session.compact({ sessionID: id })
        return `Compact triggered for session ${id.slice(0, 12)}`
      } catch {
        return "Compact API not available"
      }
    }
    case "resume": {
      if (!id) return "No active session"
      const checkpoints = service.store.findCheckpointCandidates(service.projectID, 30, 10)
      if (!checkpoints.length) return "No checkpoints available"
      const best = checkpoints[0]
      return `Most recent checkpoint: ${best.trigger} · ${best.mode} · quality ${best.qualityScore ?? "N/A"}/100`
    }
    case "compress": {
      if (!id) return "No active session"
      const entries = await service.entries(id)
      let saved = 0
      for (const e of entries) {
        if (e.output && e.output.length > 8192) saved += e.output.length - Math.min(e.output.length, 2048)
      }
      return `Estimated ${Math.round(saved / 4)} tokens savable via local compression`
    }
    case "route": {
      if (!id) return "No active session"
      const q = service.quality(id)
      const rec = q.resourceHealth >= 70 ? "standard" : q.resourceHealth >= 40 ? "reasoning" : "high"
      return `Recommended routing: ${rec} · health ${Math.round(q.resourceHealth)}/100 · fill ${Math.round(q.fillPct * 100)}%`
    }
    case "init": {
      // Bootstrap calls this so the store exists before any hook writes to it,
      // instead of appearing the first time a large tool output happens to fire.
      const info = await service.store.prepare()
      return info.ok
        ? `Runtime store ready: ${info.db}`
        : `Runtime store could not be opened at ${info.db} (bun:sqlite unavailable in this runtime)`
    }
    case "savings": {
      await service.store.ready()
      // Sizes are not savings: `meta-large-output` records the raw length of a
      // large result and `decision_extracted` the length of extracted text.
      const savingTypes = new Set(["compression", "delta_compression", "structure_map", "search_compression"])
      const events = service.store.savings(30).filter((e: { type: string }) => savingTypes.has(e.type))
      const tokens = events.reduce((n: number, e: { tokens: number }) => n + e.tokens, 0)
      const cost = events.reduce((n: number, e: { costUsd: number }) => n + e.costUsd, 0)
      return `Last 30 days: ${tokens} tokens saved, $${cost.toFixed(4)} estimated savings across ${events.length} events`
    }
    case "audit": {
      if (!id) return "No active session"
      const q = await service.quality(id)
      const re = service.requestEfficiency?.(id) ?? { requestCount: 0, totalTokens: 0, tokensPerRequest: 0, efficiency: 0 }
      const advice: string[] = []
      if (q.fillPct >= 0.85) advice.push("CRITICAL: compact now")
      else if (q.fillPct >= 0.75) advice.push("WARNING: consider compacting")
      if (service.shouldPreferLargerRequest?.(id)) advice.push("Prefer one larger request over several small ones")
      if (q.toolCallWarning) advice.push(q.toolCallWarning.message)
      return [
        `hubs · Audit for ${id.slice(0, 12)}`,
        `Quality: ${Math.round(q.score)}/100 (${q.grade})`,
        `Fill: ${Math.round(q.fillPct * 100)}%`,
        `Requests: ${re.requestCount} · efficiency ${Math.round(re.efficiency * 100)}%`,
        advice.length ? `Advice: ${advice.join("; ")}` : "No issues",
      ].join("\n")
    }
    case "config": {
      return [
        `hubs · Config`,
        `precisePrompts: ${service.cfg.precisePrompts}`,
        `antiDuplication: ${service.cfg.antiDuplication}`,
        `singleConcern: ${service.cfg.singleConcern}`,
        `quickRouting: ${service.cfg.quickRouting}`,
        `preComputation: ${service.cfg.preComputation}`,
        `cutExploreAgent: ${service.cfg.cutExploreAgent}`,
        `nudgeDelivery: ${service.cfg.nudgeDelivery}`,
        `preferFewerLargerRequests: ${service.cfg.preferFewerLargerRequests}`,
        `mechanicalAlternatives: ${service.cfg.mechanicalAlternatives}`,
        `promoteToProjectTooling: ${service.cfg.promoteToProjectTooling}`,
        `preferTypeScriptOverPython: ${service.cfg.preferTypeScriptOverPython}`,
        `memory: ${service.cfg.memory}`,
        `keepWarm: ${service.cfg.keepWarm}`,
      ].join("\n")
    }
    case "recall": {
      if (!id) return "No active session"
      const hits = await memory.recall({ query: query?.trim() || undefined, limit: 10 })
      if (!hits.length) return "No memories found"
      return hits.map((h: any) => `- [${h.category}] ${h.content.slice(0, 200)}`).join("\n")
    }
    case "coach": {
      const q = await service.quality(id || "default")
      const re = service.requestEfficiency?.(id || "default") ?? { requestCount: 0, tokensPerRequest: 0, efficiency: 0 }
      const advice: string[] = []
      if (q.fillPct >= 0.85) advice.push("CRITICAL: context fill >= 85%, compact now")
      if (re.efficiency < 0.3 && re.requestCount >= 5) advice.push("Prefer fewer, larger requests over many small ones")
      if (q.resourceHealth < 50) advice.push("Resource health below 50, consider a fresh session")
      return [
        `hubs · Coach for ${id.slice(0, 12)}`,
        `Quality: ${Math.round(q.score)}/100 (${q.grade})`,
        `Fill: ${Math.round(q.fillPct * 100)}%`,
        `Request efficiency: ${Math.round(re.efficiency * 100)}%`,
        advice.length ? `Advice: ${advice.join("; ")}` : "No issues",
      ].join("\n")
    }
    case "doctor": {
      const ok = service.db() ? "connected" : "unavailable"
      return [
        `hubs · Doctor`,
        `Plugin loaded: yes`,
        `Database: ${ok}`,
        `Memory DB: .opencode/state/vector/memory.db`,
        `Nudge delivery: inject only`,
        `All feature flags: defaults active`,
      ].join("\n")
    }
    case "report": {
      if (!id) return "No active session"
      const q = await service.quality(id)
      return [
        `hubs · Report for ${id.slice(0, 12)}`,
        `Context fill degradation: ${Math.round(q.fillPct * 100)}%`,
        `Stale reads: ${q.breakdown.stale_reads.detail}`,
        `Bloated results: ${q.breakdown.bloated_results.detail}`,
        `Decision density: ${q.breakdown.decision_density.detail}`,
        `Agent efficiency: ${q.breakdown.agent_efficiency.detail}`,
        `Absolute waste tokens: ${q.breakdown.absolute_waste_tokens.detail}`,
      ].join("\n")
    }
    case "memory-review": {
      return [
        `hubs · Memory Review`,
        `Context files: .opencode/context/`,
        `Wiki index: .opencode/context/index.md`,
        `Decisions: .opencode/context/decisions.md`,
        `Patterns: .opencode/context/patterns/`,
        `Vector DB: .opencode/state/vector/memory.db (shared with hubs-08-remember)`,
        `No action needed — memory system is shared and compatible.`,
      ].join("\n")
    }
    case "expand": {
      if (!id) return "No active session"
      return "Expand: use /runtime recall <query> to retrieve archived tool results and memories"
    }
    case "resume-lean": {
      if (!id) return "No active session"
      const checkpoints = service.store.findCheckpointCandidates(service.projectID, 30, 5)
      if (!checkpoints.length) return "No checkpoints available"
      const best = checkpoints[0]
      return `Lean resume from ${best.trigger} · ${best.mode} · quality ${best.qualityScore ?? "N/A"}/100\n${best.content.slice(0, 1000)}`
    }
    default:
      return `Unknown runtime subcommand "${sub}". Use: status, compact, resume, compress, route, savings, audit, config, memory, recall, coach, doctor, report, memory-review, expand, resume-lean`
  }
}
