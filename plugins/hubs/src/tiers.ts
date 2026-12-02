/**
 * tiers.ts: gate on the price of undo (agent layers L6).
 *
 * The model labels a change; this table decides what the label unlocks. A
 * change takes the most severe tier of any path or command it touches. An
 * unlisted path is cleanup, not one-click: unknown means not proven cheap.
 *
 * Pure. No fs, no OpenCode SDK.
 */

export type Tier = "one-click" | "cleanup" | "no-undo"

export const TIER_ORDER: readonly Tier[] = ["one-click", "cleanup", "no-undo"]

/** What each tier needs before work leaves the node. */
export const REQUIRES: Readonly<Record<Tier, readonly string[]>> = {
  "one-click": ["green"],
  cleanup: ["green", "trace", "verifier"],
  "no-undo": ["green", "person"],
}

export interface TierRule {
  tier: Tier
  pattern: RegExp
  why: string
  /** Set when the command may run only after a one-shot person approval. */
  approval?: "publish"
}

/** Checked in order; the first match decides a path's tier. Severe rules come first. */
export const PATH_RULES: readonly TierRule[] = [
  { tier: "no-undo", pattern: /(^|\/)migrations?\//, why: "database migration" },
  { tier: "cleanup", pattern: /(^|\/)(\.opencode\/)?opencode\.jsonc?$/, why: "host config" },
  { tier: "cleanup", pattern: /(^|\/)(package\.json|bun\.lockb?|package-lock\.json|tsconfig[^/]*\.json)$/, why: "package or build config" },
  { tier: "cleanup", pattern: /(^|\/)plugins\/hubs\/data\/(hub-data|legacy-routes|state-utils)\.ts$/, why: "router data" },
  { tier: "cleanup", pattern: /(^|\/)plugins\/lib\//, why: "shared plugin helper" },
  { tier: "cleanup", pattern: /(^|\/)plugins\/[^/]+\/(src\/|runtime\/|index\.ts$|tui\.tsx$|guard\.ts$)/, why: "plugin runtime code" },
  { tier: "cleanup", pattern: /(^|\/)tools\/[^/]+\.ts$/, why: "registered tool" },
  { tier: "cleanup", pattern: /(^|\/)(rules|agents)\/[^/]+\.md$/, why: "always-on instructions" },
  { tier: "cleanup", pattern: /^AGENTS\.md$/, why: "always-on instructions" },
  { tier: "cleanup", pattern: /schema[^/]*\.(json|ts)$/i, why: "schema" },
  { tier: "one-click", pattern: /(^|\/)(tests?|__tests__)\//, why: "test" },
  { tier: "one-click", pattern: /\.test\.(ts|tsx|js|mjs)$/, why: "test" },
  { tier: "one-click", pattern: /\.md$/, why: "documentation" },
]

/** Commands that raise the tier. A command matching nothing adds no requirement. */
export const COMMAND_RULES: readonly TierRule[] = [
  { tier: "no-undo", pattern: /\bgit\s+push\b/, why: "publishes to a remote", approval: "publish" },
  { tier: "no-undo", pattern: /\b(npm|bun|pnpm|yarn)\s+publish\b/, why: "publishes a package", approval: "publish" },
  { tier: "no-undo", pattern: /\bgh\s+(release\s+create|pr\s+merge|repo\s+delete)\b/, why: "acts on GitHub", approval: "publish" },
  { tier: "no-undo", pattern: /\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/, why: "discards local work" },
  { tier: "no-undo", pattern: /\brm\s+-[a-z]*(r[a-z]*f|f[a-z]*r)/i, why: "recursive delete" },
  { tier: "no-undo", pattern: /\b(drop|truncate)\s+table\b/i, why: "drops data" },
  { tier: "cleanup", pattern: /\bgit\s+(rebase|commit\s+--amend|branch\s+-D)\b/, why: "rewrites local history" },
]

export interface TierReason {
  subject: string
  kind: "path" | "command"
  tier: Tier
  why: string
  approval?: "publish"
}

export interface Classification {
  tier: Tier
  requires: readonly string[]
  reasons: TierReason[]
}

function normalizePath(p: string): string {
  return p.trim().replace(/\\/g, "/").replace(/^\.\//, "")
}

function rank(tier: Tier): number {
  return TIER_ORDER.indexOf(tier)
}

export function classifyPath(p: string): TierReason {
  const subject = normalizePath(p)
  const rule = PATH_RULES.find((r) => r.pattern.test(subject))
  return rule
    ? { subject, kind: "path", tier: rule.tier, why: rule.why }
    : { subject, kind: "path", tier: "cleanup", why: "unlisted path" }
}

export function classifyCommand(command: string): TierReason | null {
  const subject = command.trim()
  const rule = COMMAND_RULES.find((r) => r.pattern.test(subject))
  if (!rule) return null
  const reason: TierReason = { subject, kind: "command", tier: rule.tier, why: rule.why }
  if (rule.approval) reason.approval = rule.approval
  return reason
}

export function classify(paths: string[] = [], commands: string[] = []): Classification {
  const reasons: TierReason[] = [
    ...paths.filter((p) => p.trim()).map(classifyPath),
    ...commands.map(classifyCommand).filter((r): r is TierReason => r !== null),
  ]
  const tier = reasons.reduce<Tier>((max, r) => (rank(r.tier) > rank(max) ? r.tier : max), "one-click")
  return { tier, requires: REQUIRES[tier], reasons }
}
