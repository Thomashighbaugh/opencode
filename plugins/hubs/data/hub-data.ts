import * as fs from "fs"
import * as path from "path"
import { scanDir } from "./state-utils"
import { NEW_ROUTE_MAP } from "./legacy-routes"

// ─── Types ───────────────────────────────────────────────────────────────

/** Identity slice — what the hub menu/routing view needs (small payload) */
export interface HubSubcommand {
  label: string
  description: string
  /** Terse 1-line reminder shown to the user when the subcommand is invoked */
  reminder: string
  skill?: string
  agent?: string
  command?: string
  inline?: boolean
  phases?: string
}

/** Full per-subcommand spec — loaded only when this subcommand is selected.
 *  Contains the exhaustive pattern/action description + tool/rule references.
 *  Lives in plugins/hubs/data/hubs/<hub>/<subcommand>.ts */
export interface HubSubcommandSpec extends HubSubcommand {
  /** Full pattern/action explanation (1-3 paragraphs): when to use, step-by-step, outputs, state location */
  detailedDescription: string
  /** Tools this subcommand uses, e.g. ["websearch", "webfetch", "loadSkill"] */
  tools?: string[]
  /** Rules to inline into the routed payload, e.g. ["security", "writing-style"] */
  rules?: string[]
  /** Additional skills to load for context (beyond the primary `skill`) */
  relatedSkills?: string[]
  /** Non-obvious usage examples */
  examples?: Array<{ input: string; approach: string }>
  /** Warnings (e.g. "⚠️ EXPENSIVE: ~10× cost") */
  warnings?: string[]
  /** Mutually exclusive modes. One subcommand replaces several overlapping ones; the picker lists every mode with its description. */
  modes?: HubMode[]
  /** Flags that combine with any mode, e.g. --harden or --journal. Listed in the same picker. */
  modifiers?: HubMode[]
}

/** One selectable mode (or modifier) of a subcommand. Rendered as a label plus description in the picker. */
export interface HubMode {
  /** Stable id passed as --mode <id> */
  id: string
  label: string
  /** What the mode does, shown beside the label in the picker */
  description: string
  /** Agent this mode delegates to, when it differs from the subcommand's */
  agent?: string
  /** Skill this mode loads, when it differs from the subcommand's */
  skill?: string
  /** Full procedure for this mode. Returned in the route payload only when the mode is selected. */
  detail?: string
  /** Cost marker, e.g. "⚠️ EXPENSIVE: ~10× cost" */
  cost?: string
}

export interface HubDefinition {
  name: string
  description: string
  stateDir: string
  subcommands: HubSubcommand[]
}

export interface DelegationInfo {
  type: 'skill' | 'agent' | 'command' | 'inline'
  target: string | undefined
}

// ─── Delegation ──────────────────────────────────────────────────────────

export function getDelegation(sub: HubSubcommand): DelegationInfo {
  const types = ['skill', 'agent', 'command', 'inline'] as const
  const set = types.filter(t => !!sub[t as keyof HubSubcommand])
  if (set.length === 0) return { type: 'inline', target: undefined }
  if (set.length > 1) {
    console.warn(`Warning: Subcommand '${sub.label}' has multiple delegation types: ${set.join(', ')}. Using '${set[0]}'.`)
  }
  const type = set[0] as 'skill' | 'agent' | 'command' | 'inline'
  return { type, target: sub[type as keyof HubSubcommand] as string | undefined }
}

// ─── State Cache (5s TTL) ───────────────────────────────────────────────

const _stateCache = new Map<string, { result: Record<string, unknown>; expires: number }>()

function getCachedState(hubName: string): Record<string, unknown> | null {
  const entry = _stateCache.get(hubName)
  if (entry && Date.now() < entry.expires) return entry.result
  _stateCache.delete(hubName)
  return null
}

function setCachedState(hubName: string, result: Record<string, unknown>): void {
  _stateCache.set(hubName, { result, expires: Date.now() + 5000 })
}

// ─── Project Root ────────────────────────────────────────────────────────

let _fallbackRoot: string | null = null

/**
 * The project whose .opencode/state a call reads. An explicit root wins: the
 * plugin passes ctx.location.directory on every call. HUBS_PROJECT_ROOT is
 * process-global, so two projects in one host process overwrite each other's
 * value, and the old code also cached whichever value it saw first. Only the
 * git/cwd fallback is cached now.
 */
function getProjectRoot(explicit?: string): string {
  if (explicit) return explicit
  const override = process.env.HUBS_PROJECT_ROOT
  if (override) return override
  if (_fallbackRoot) return _fallbackRoot
  try {
    const result = require('child_process').execSync('git rev-parse --show-toplevel 2>/dev/null', { encoding: 'utf-8' }).trim()
    if (result) { _fallbackRoot = result; return result }
  } catch {}
  _fallbackRoot = process.cwd()
  return _fallbackRoot
}

// ─── State Helpers ───────────────────────────────────────────────────────

export function getStateDir(hub: HubDefinition, root?: string): string {
  const projectRoot = getProjectRoot(root)
  if (!hub.stateDir) return ""
  return path.join(projectRoot, '.opencode', 'state', hub.stateDir)
}

export function getStateInfo(hub: HubDefinition, root?: string): Record<string, unknown> {
  // Keyed by state dir, not hub name: projects sharing a process share this cache.
  const stateDir = getStateDir(hub, root)
  const cacheKey = stateDir || hub.name
  const cached = getCachedState(cacheKey)
  if (cached) return cached
  if (!stateDir) {
    const r = { hasState: false, reason: "Hub is stateless" }
    setCachedState(cacheKey, r)
    return r
  }

  if (!fs.existsSync(stateDir)) {
    const r = { hasState: false, path: stateDir }
    setCachedState(cacheKey, r)
    return r
  }

  const indexPath = path.join(stateDir, 'index.json')
  if (fs.existsSync(indexPath)) {
    try {
      const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'))
      if (index && typeof index.count === 'number') {
        const r = { hasState: true, path: stateDir, files: index.files || [], count: index.count, lastUpdated: index.updated }
        setCachedState(cacheKey, r)
        return r
      }
    } catch {}
  }

  const entries = scanDir(stateDir).filter(f => !f.name.endsWith('index.json')).map(f => ({ name: f.name, modified: f.mtime.toISOString(), size: 0 }))
  const r = { hasState: entries.length > 0, path: stateDir, files: entries, count: entries.length }
  setCachedState(cacheKey, r)
  return r
}

export function getLatestCheckpoint(hub: HubDefinition, root?: string): Record<string, unknown> | null {
  const stateDir = getStateDir(hub, root)
  if (!stateDir || !fs.existsSync(stateDir)) return null

  const checkpointPatterns = ['*-checkpoint.json', 'init-checkpoint.json', '*-final.md']
  for (const pattern of checkpointPatterns) {
    try {
      const entries = fs.readdirSync(stateDir)
      for (const entry of entries) {
        if (entry === 'init-checkpoint.json' || entry.endsWith('-checkpoint.json') || entry.endsWith('-final.md')) {
          const filePath = path.join(stateDir, entry)
          try {
            const content = fs.readFileSync(filePath, 'utf-8')
            const stat = fs.statSync(filePath)
            return { file: entry, path: filePath, modified: stat.mtime.toISOString(), content: entry.endsWith('.json') ? JSON.parse(content) : content.substring(0, 500) }
          } catch {}
        }
      }
    } catch {}
  }

  const workProductsDir = path.join(stateDir, 'work-products')
  if (fs.existsSync(workProductsDir)) {
    try {
      const entries = fs.readdirSync(workProductsDir).filter(f => f.endsWith('.md') || f.endsWith('.json')).sort()
      if (entries.length > 0) {
        const latest = entries[entries.length - 1]
        const stat = fs.statSync(path.join(workProductsDir, latest))
        return { file: latest, path: path.join(workProductsDir, latest), modified: stat.mtime.toISOString(), type: 'work-product' }
      }
    } catch {}
  }
  return null
}

export function updateStateIndex(stateDir: string): void {
  if (!stateDir || !fs.existsSync(stateDir)) return
  try {
    const files = scanDir(stateDir).filter(f => !f.name.endsWith('index.json')).map(f => ({ name: f.name, modified: f.mtime.toISOString(), size: 0 }))
    fs.writeFileSync(path.join(stateDir, 'index.json'), JSON.stringify({ count: files.length, files, updated: new Date().toISOString() }, null, 2))
  } catch {}
}

// ─── Hub File Registry ───────────────────────────────────────────────────
// Used by tools that need to iterate all hubs (gen-routing-docs, validate-delegation).
// Menus are topical and carry a `-hub` suffix so they never collide with OpenCode's
// built-in slash commands (e.g. `/git`, `/plan`, `/build`).

export const HUB_FILE_MAP: Record<string, string> = {
  // The project-config front door: set up and refresh a project's .opencode/.
  // First, because it is where a new project starts. Renamed from `scaffold-hub`
  // — "scaffold" named one phase of the job and hid the other eleven.
  // 9 menus after the 2026-11-24 consolidation. Merged: the resource menu into hub-setup,
  // the former memory and docs menus→knowledge-hub, ideate+plan→think-hub,
  // maintain→verify-hub, swarm→orchestrate-hub. Legacy names resolve
  // through LEGACY_ROUTE_MAP.
  // Lifecycle phases, in order. Old `<x>-hub` names resolve through NEW_ROUTE_MAP.
  "hubs-00-bootstrap": "./hubs-00-bootstrap",
  "hubs-01-assets": "./hubs-01-assets",
  "hubs-02-research": "./hubs-02-research",
  "hubs-03-think": "./hubs-03-think",
  "hubs-04-build": "./hubs-04-build",
  "hubs-05-verify": "./hubs-05-verify",
  "hubs-06-run": "./hubs-06-run",
  "hubs-07-ship": "./hubs-07-ship",
  "hubs-08-remember": "./hubs-08-remember",
  "hubs-09-write": "./hubs-09-write",
  "hubs-10-observe": "./hubs-10-observe",
}

export function loadHub(name: string): HubDefinition | null {
  const file = HUB_FILE_MAP[name]
  if (!file) return null
  try {
    return require(file).default as HubDefinition
  } catch {
    return null
  }
}

export function loadAllHubs(): HubDefinition[] {
  const hubs: HubDefinition[] = []
  for (const name of Object.keys(HUB_FILE_MAP)) {
    const hub = loadHub(name)
    if (hub) hubs.push(hub)
  }
  return hubs
}

// ─── Subcommand Spec Loader ──────────────────────────────────────────────
// Loads the HubSubcommandSpec (detailedDescription, tools, rules names, relatedSkills, etc.)
// from tools/hubs/<hub>/<subcommand>.ts. Only called when a subcommand is
// explicitly selected — NOT for menu/routing views.
//
// loadSubcommandSpec: returns just the spec (names, not inlined content)
// loadSubcommandSpecFull: also inlines rule file content + skill frontmatter

const SUBCOMMAND_DIR_MAP: Record<string, string> = {
  "hubs-00-bootstrap": "hubs-00-bootstrap",
  "hubs-01-assets": "hubs-01-assets",
  "hubs-02-research": "hubs-02-research",
  "hubs-03-think": "hubs-03-think",
  "hubs-04-build": "hubs-04-build",
  "hubs-05-verify": "hubs-05-verify",
  "hubs-06-run": "hubs-06-run",
  "hubs-07-ship": "hubs-07-ship",
  "hubs-08-remember": "hubs-08-remember",
  "hubs-09-write": "hubs-09-write",
  "hubs-10-observe": "hubs-10-observe",
}

// ─── Legacy Route Map ──────────────────────────────────────────────────
// The pre-2026-09-28 menus (init-project / ideation / orchestrate /
// harvest-context / project / skills) were split into 14 topical `-hub` menus.
// Old `<hub> <subcommand>` invocations still resolve, so muscle memory and any
// saved prompt keeps working. Keyed "oldHub/oldSub" -> "newHub/newSub".
//
// Entries removed outright (no redirect):
//   project/pt-review, project/pt-audit, project/pt-debt, project/pt-gain
//     — ponytail pattern, retired.
//   orchestrate/deep — exact duplicate of ideation/deep-dive.

// Exported so the invariant "every legacy route points at a hub that exists" is
// testable. A rename that leaves a route aimed at a deleted hub otherwise fails
// only when a user types the old name.
export const LEGACY_ROUTE_MAP: Record<string, string> = {
  // 2026-11-29: writing split out of knowledge-hub and git-hub into copyedit-hub.
  // "Writing" is a different job from retrieving durable context or operating git,
  // so the prose-producing subcommands moved; the old keys keep resolving.
  "knowledge-hub/writer": "copyedit-hub/writer",
  "knowledge-hub/readme": "copyedit-hub/readme",
  "knowledge-hub/docs": "copyedit-hub/docs",
  "knowledge-hub/agents-md": "copyedit-hub/agents-md",
  "git-hub/changelog": "copyedit-hub/changelog",
  "design-hub/docs": "copyedit-hub/docs",
  "design-hub/readme": "copyedit-hub/readme",
  "init-project/config": "hub-setup/config",  "init-project/detect": "hub-setup/detect",
  "init-project/doctor": "hub-setup/doctor",  "init-project/map-codebase": "hub-setup/map-codebase",
  "init-project/provision": "hub-setup/provision",  "init-project/recommend": "hub-setup/recommend",
  "init-project/refresh": "hub-setup/refresh",  "init-project/reset": "hub-setup/reset",
  "init-project/setup": "hub-setup/setup",  "init-project/tag": "hub-setup/tag",
  "init-project/verify": "hub-setup/verify",  "init-project/status": "hub-setup/setup-status",
  "init-project/config-orchestrator": "hub-setup/config-orchestrator",  "init-project/find-agents": "hub-setup/find",
  "init-project/find-rules": "hub-setup/find",  "init-project/find-skills": "hub-setup/find",
  "init-project/find-tools": "hub-setup/find",  "init-project/context": "knowledge-hub/capture",
  "init-project/convention-extractor": "research-hub/convention-extractor",  "init-project/docs": "copyedit-hub/docs",
  // scaffold-hub was erased into hub-setup. Its subcommands were identical, so
  // every one of them routes straight across — no dropped entries.
  "scaffold-hub/config": "hub-setup/config",  "scaffold-hub/detect": "hub-setup/detect",
  "scaffold-hub/doctor": "hub-setup/doctor",  "scaffold-hub/map-codebase": "hub-setup/map-codebase",
  "scaffold-hub/provision": "hub-setup/provision",  "scaffold-hub/recommend": "hub-setup/recommend",
  "scaffold-hub/refresh": "hub-setup/refresh",  "scaffold-hub/reset": "hub-setup/reset",
  "scaffold-hub/setup": "hub-setup/setup",  "scaffold-hub/tag": "hub-setup/tag",
  "scaffold-hub/verify": "hub-setup/verify",  "scaffold-hub/status": "hub-setup/setup-status",
  "ideation/adversarial-debate": "think-hub/adversarial-debate",  "ideation/brainstorm": "think-hub/brainstorm",
  "ideation/cleanroom": "think-hub/cleanroom",  "ideation/ddd": "think-hub/ddd",
  "ideation/deep": "think-hub/interview",  "ideation/deep-dive": "think-hub/deep-dive",
  "ideation/deep-thinker": "think-hub/deep-thinker",  "ideation/double-diamond": "think-hub/double-diamond",
  "ideation/event-storming": "think-hub/event-storming",  "ideation/grill": "think-hub/grill",
  "ideation/opro": "think-hub/opro",  "ideation/pwf": "think-hub/pwf",
  "ideation/refine": "think-hub/refine",  "ideation/rpikit": "think-hub/rpikit",
  "ideation/spark": "think-hub/spark",  "ideation/tree-of-thoughts": "think-hub/tree-of-thoughts",
  "ideation/bottom-up": "think-hub/bottom-up",  "ideation/constitution": "think-hub/constitution",
  "ideation/decomposition": "think-hub/decomposition",  "ideation/impact-mapping": "think-hub/impact-mapping",
  "ideation/improvements": "think-hub/improvements",  "ideation/jtbd": "think-hub/jtbd",
  "ideation/lean-canvas": "think-hub/lean-canvas",  "ideation/plan": "think-hub/plan",
  "ideation/quality": "verify-hub/audit",  "ideation/ralplan": "think-hub/ralplan",
  "ideation/requirements-analyzer": "think-hub/requirements-analyzer",  "ideation/spiral": "think-hub/spiral",
  "ideation/status": "think-hub/plan-status",  "ideation/story-mapping": "think-hub/story-mapping",
  "ideation/top-down": "think-hub/top-down",  "ideation/arch-prep": "build-hub/arch-prep",
  "ideation/architecture": "build-hub/architecture",  "ideation/modularity": "build-hub/modularity",
  "ideation/analyst": "research-hub/analyst",
  "ideation/analyze-patterns": "research-hub/analyze-patterns",  "ideation/competitive-analysis": "research-hub/competitive-analysis",
  "ideation/graph": "knowledge-hub/graph",  "ideation/research": "research-hub/research",
  "ideation/tech-eval": "research-hub/tech-eval",  "ideation/web-research": "research-hub/web-research",
  "ideation/critic": "verify-hub/critic",  "ideation/overhaul": "build-hub/overhaul",
  "ideation/effort-estimator": "think-hub/effort-estimator",  "ideation/prompt-simplifier": "hub-setup/prompt-simplifier",
  "ideation/hive": "orchestrate-hub/hive-plan",
  "orchestrate/autopilot": "orchestrate-hub/autopilot",  "orchestrate/ccg": "orchestrate-hub/ccg",
  "orchestrate/consensus": "orchestrate-hub/consensus",  "orchestrate/evolutionary": "orchestrate-hub/evolutionary",
  "orchestrate/ralph": "orchestrate-hub/ralph",  "orchestrate/sciomc": "research-hub/sciomc",
  "orchestrate/state-machine": "orchestrate-hub/state-machine",  "orchestrate/swarm": "orchestrate-hub/swarm",
  "orchestrate/team": "orchestrate-hub/team",  "orchestrate/ultrawork": "orchestrate-hub/ultrawork",
  "orchestrate/status": "orchestrate-hub/status",  "orchestrate/cc10x": "orchestrate-hub/cc10x",
  "orchestrate/devin": "orchestrate-hub/devin",  "orchestrate/gastown": "orchestrate-hub/gastown",
  "orchestrate/gsd": "orchestrate-hub/gsd",  "orchestrate/harden": "orchestrate-hub/harden",
  "orchestrate/hive": "orchestrate-hub/hive",  "orchestrate/maestro": "orchestrate-hub/maestro",
  "orchestrate/metaswarm": "orchestrate-hub/metaswarm",  "orchestrate/pair": "orchestrate-hub/pair",
  "orchestrate/react": "orchestrate-hub/react",  "orchestrate/remediate": "orchestrate-hub/remediate",
  "orchestrate/ruflo": "orchestrate-hub/ruflo",  "orchestrate/spec-driven": "orchestrate-hub/spec-driven",
  "orchestrate/self-assess": "orchestrate-hub/self-assess",  "orchestrate/subagent-driven": "orchestrate-hub/subagent-driven",
  "orchestrate/plan-execute": "think-hub/plan-execute",
  "orchestrate/scientist": "research-hub/scientist",  "orchestrate/tracer": "verify-hub/tracer",
  "orchestrate/security-reviewer": "verify-hub/security-reviewer",  "orchestrate/brownfield": "build-hub/brownfield",
  "orchestrate/pipeline": "build-hub/pipeline",  "orchestrate/vibe-code": "build-hub/vibe-code",
  "orchestrate/tdd": "verify-hub/tdd",  "harvest-context/agent": "hub-setup/create",
  "harvest-context/command": "hub-setup/create",  "harvest-context/rule": "hub-setup/create",
  "harvest-context/skill": "hub-setup/create",  "harvest-context/codebase": "copyedit-hub/docs",
  "harvest-context/compare": "research-hub/compare",  "harvest-context/compress": "knowledge-hub/compress",
  "harvest-context/consume": "knowledge-hub/consume",  "harvest-context/context": "knowledge-hub/context",
  "harvest-context/decompose": "think-hub/decomposition",  "harvest-context/diff": "knowledge-hub/diff",
  "harvest-context/export": "knowledge-hub/export",  "harvest-context/journal": "orchestrate-hub/journal",
  "harvest-context/memory": "knowledge-hub/memory",  "harvest-context/prune": "knowledge-hub/prune",
  "harvest-context/search": "knowledge-hub/recall",  "harvest-context/secondbrain": "knowledge-hub/secondbrain",
  "harvest-context/session": "knowledge-hub/session",  "harvest-context/sweep": "verify-hub/sweep",
  "harvest-context/web-research": "research-hub/web-research",  "harvest-context/docs": "research-hub/library-docs",
  "project/delegate": "orchestrate-hub/delegate",  "project/commit": "git-hub/commit",
  "project/commit-drafter": "git-hub/commit-drafter",  "project/git-stage-thread": "git-hub/git-stage-thread",
  "project/git-cleanup": "git-hub/git-cleanup",  "project/git-master": "git-hub/git-master",
  "project/pr": "git-hub/pr",  "project/gh": "git-hub/gh",
  "project/release": "git-hub/release",  "project/changelog": "copyedit-hub/changelog",
  "project/archive": "git-hub/archive",  "project/executor": "build-hub/executor",
  "project/cleanup": "build-hub/cleanup",  "project/modernize": "build-hub/modernize",
  "project/optimize": "build-hub/optimize",  "project/refactor": "build-hub/refactor",
  "project/simplify": "build-hub/simplify",  "project/simplify-code": "build-hub/simplify",
  "project/extract-standards": "research-hub/extract-standards",  "project/code-review": "verify-hub/code-review",
  "project/review": "verify-hub/review",  "project/audit": "verify-hub/audit",
  "project/create-tests": "verify-hub/create-tests",  "project/test-engineer": "verify-hub/test-engineer",
  "project/qa-tester": "verify-hub/qa-tester",  "project/debugger": "verify-hub/debugger",
  "project/deep-bug-hunt": "verify-hub/deep-bug-hunt",  "project/readme": "copyedit-hub/readme",  "project/writer": "copyedit-hub/writer",
  "project/explore": "research-hub/explore",
  "project/document-specialist": "research-hub/document-specialist",  "project/graph": "knowledge-hub/graph",
  "project/consolidate-telemetry": "knowledge-hub/consolidate-telemetry",  "project/insights": "verify-hub/insights",
  "project/self-improve": "verify-hub/self-improve",  "project/retrospect": "verify-hub/retrospect",
  "project/scan": "verify-hub/sec-scan",  "project/vectorize": "knowledge-hub/vectorize",
  "project/converge": "verify-hub/converge",
  "project/organize": "verify-hub/organize",  "project/purge": "verify-hub/purge",
  "project/sandbox": "verify-hub/sandbox",
  "skills/add": "hub-setup/add",  "skills/create": "hub-setup/create",
  "skills/edit": "hub-setup/edit",  "skills/info": "hub-setup/info",
  "skills/list": "hub-setup/list",  "skills/package": "hub-setup/package",
  "skills/remove": "hub-setup/remove",  "skills/scan": "hub-setup/scan",
  "skills/search": "hub-setup/find-assets",  "skills/setup": "hub-setup/init-resources",
  "skills/sync": "hub-setup/sync",  "skills/update": "hub-setup/update",
  "skills/validate": "hub-setup/validate",

  // ─── 2026-10 re-homing ──────────────────────────────────────────────
  // Subcommands moved to the hub that owns their activity. The vacated
  // `<hub>/<sub>` keys stay mapped so a saved prompt still resolves.
  "memory-hub/journal": "orchestrate-hub/journal",
  "memory-hub/sweep": "verify-hub/sweep",  "memory-hub/compare": "research-hub/compare",
  "memory-hub/decompose": "think-hub/decomposition",
  "memory-hub/web-research": "research-hub/web-research",
  "memory-hub/codebase": "copyedit-hub/docs",
  "maintain-hub/scan": "verify-hub/sec-scan",
  "maintain-hub/vectorize": "knowledge-hub/vectorize",
  "maintain-hub/consolidate-telemetry": "knowledge-hub/consolidate-telemetry",
  "plan-hub/quality": "verify-hub/audit",
  "resource-hub/effort-estimator": "think-hub/effort-estimator",
  "research-hub/tracer": "verify-hub/tracer",  "research-hub/graph": "knowledge-hub/graph",
  "build-hub/extract-standards": "research-hub/extract-standards",
  "orchestrate-hub/sciomc": "research-hub/sciomc",
  // 2026-10: "design" in design-hub was ambiguous — it bundled project architecture
  // with visual UI/UX design. The architecture cluster moved to build-hub, which
  // already owns refactor/modernize/overhaul (code-structure work).
  "design-hub/arch-prep": "build-hub/arch-prep",
  "design-hub/architecture": "build-hub/architecture",
  "design-hub/modularity": "build-hub/modularity",
  // skills-hub dissolved into hub-setup: the 13 skill-lifecycle ops are now
  // type-generic (skills/rules/tools/commands/agents) behind a question gate.
  "skills-hub/add": "hub-setup/add",  "skills-hub/create": "hub-setup/create",
  "skills-hub/edit": "hub-setup/edit",  "skills-hub/info": "hub-setup/info",
  "skills-hub/list": "hub-setup/list",  "skills-hub/package": "hub-setup/package",
  "skills-hub/remove": "hub-setup/remove",  "skills-hub/scan": "hub-setup/scan",
  "skills-hub/search": "hub-setup/find-assets",  "skills-hub/setup": "hub-setup/init-resources",
  "skills-hub/sync": "hub-setup/sync",  "skills-hub/update": "hub-setup/update",
  "skills-hub/validate": "hub-setup/validate",
  // Per-type creators fold into the generalized `create`; finders
  // fold into the generalized `find`.
  "resource-hub/agent": "hub-setup/create",  "resource-hub/command": "hub-setup/create",
  "resource-hub/rule": "hub-setup/create",  "resource-hub/skill": "hub-setup/create",
  "resource-hub/find-agents": "hub-setup/find",  "resource-hub/find-rules": "hub-setup/find",
  "resource-hub/find-skills": "hub-setup/find",  "resource-hub/find-tools": "hub-setup/find",
}

// ─── retired runtime menu aliases ──────────────────────────────────────
// The standalone runtime menu is retired; its commands live in the hubs menus now. Old
// runtime-menu invocations resolve to the new homes.
Object.assign(LEGACY_ROUTE_MAP, {
  "rio/status": "runtime-hub/runtime-status",
  "rio/config": "runtime-hub/runtime-flags",
  "rio/doctor": "runtime-hub/runtime-doctor",
  "rio/audit": "runtime-hub/token-use-audit",
  "rio/report": "runtime-hub/token-use-report",
  "rio/coach": "runtime-hub/token-use-coach",
  "rio/savings": "runtime-hub/token-use-savings",
  "rio/route": "runtime-hub/token-use-route",
  "rio/memory": "knowledge-hub/recall",
  "rio/recall": "knowledge-hub/recall",
  "rio/memory-review": "knowledge-hub/context-audit",
  "rio/compact": "knowledge-hub/compact",
  "rio/expand": "knowledge-hub/expand",
  "rio/compress": "knowledge-hub/compress",
})

// ─── 2026-11-24 menu consolidation aliases ────────────────────────────
// Menus merged: hub-setup absorbed the resource menu; knowledge-hub = memory +
// docs; think-hub = ideate + plan; verify-hub absorbed the maintain menu;
// orchestrate-hub absorbed the swarm menu. Old hub names and renamed labels still
// resolve through here so saved invocations keep working.
const HUB_ALIAS: Record<string, string> = {
  "resource-hub": "hub-setup",
  "memory-hub": "knowledge-hub",
  "docs-hub": "knowledge-hub",
  "ideate-hub": "think-hub",
  "plan-hub": "think-hub",
  "maintain-hub": "verify-hub",
  "swarm-hub": "orchestrate-hub",
}

const SUB_ALIAS: Record<string, string> = {
  "resource-hub/graph": "knowledge-hub/graph",
  "resource-hub/knowledge-graph": "knowledge-hub/graph",
  "resource-hub/setup": "hub-setup/init-resources",
  "resource-hub/search": "hub-setup/find-assets",
  "memory-hub/search": "knowledge-hub/recall",
  "knowledge-hub/search-context": "knowledge-hub/recall",
  "hub-setup/status": "hub-setup/setup-status",
  "plan-hub/status": "think-hub/plan-status",
  "orchestrate-hub/status": "orchestrate-hub/run-status",
  "research-hub/docs": "research-hub/library-docs",
  "build-hub/simplify-code": "build-hub/simplify",
  "verify-hub/quality": "verify-hub/audit",
}

/** Normalize a (possibly legacy) hub/subcommand pair to its post-merge target. */
export function normalizeRoute(hubName: string, subLabel: string): [string, string] {
  const full = SUB_ALIAS[`${hubName}/${subLabel}`]
  if (full) {
    const slash = full.indexOf("/")
    return [full.slice(0, slash), full.slice(slash + 1)]
  }
  return [HUB_ALIAS[hubName] ?? hubName, subLabel]
}

// ─── Pre-compiled Spec Registry ───────────────────────────────────────
// Loads from tools/hubs/spec-registry.json (built by build-spec-registry.ts).
// Falls back to individual require() if registry is missing/stale.

const SPEC_REGISTRY_PATH = path.join(__dirname, "hubs", "spec-registry.json")
let _specRegistry: Record<string, HubSubcommandSpec> | null = null

/** Load the pre-compiled spec registry from disk. Cached after first read. */
function loadSpecRegistry(): Record<string, HubSubcommandSpec> | null {
  if (_specRegistry !== null) return _specRegistry
  try {
    if (fs.existsSync(SPEC_REGISTRY_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SPEC_REGISTRY_PATH, "utf-8"))
      _specRegistry = raw as Record<string, HubSubcommandSpec>
      return _specRegistry
    }
  } catch {
    // Registry is optional — silently fall through
  }
  return null
}

/** Invalidate the cached registry (useful after rebuild). */
export function invalidateSpecRegistry(): void {
  _specRegistry = null
}

/**
 * Rewrite a legacy "<oldHub>/<oldSub>" pair onto its current "<newHub>/<newSub>" home.
 * Returns the input unchanged when it is already current or unmapped.
 */
function resolveOldName(hubName: string, subLabel: string): [string, string] {
  const mapped = LEGACY_ROUTE_MAP[`${hubName}/${subLabel}`]
  if (!mapped) return normalizeRoute(hubName, subLabel)
  const slash = mapped.indexOf("/")
  return normalizeRoute(mapped.slice(0, slash), mapped.slice(slash + 1))
}

/** A route resolved to a current hub and subcommand, plus the mode or modifier an old name preselects. */
export interface ResolvedRoute {
  hub: string
  sub: string
  mode: string | null
  modifier: string | null
}

/**
 * Resolve any name (current, or a pre-restructure "<oldHub>/<oldSub>") to the current hub and subcommand.
 * NEW_ROUTE_MAP values look like "hubs-06-run/loop#ralph" (mode) or "hubs-06-run/loop#+harden" (modifier).
 */
export function resolveRoute(hubName: string, subLabel: string): ResolvedRoute {
  const direct = NEW_ROUTE_MAP[`${hubName}/${subLabel}`]
  const [h, s] = direct ? [hubName, subLabel] : resolveOldName(hubName, subLabel)
  const target = direct ?? NEW_ROUTE_MAP[`${h}/${s}`]
  if (!target) return { hub: h, sub: s, mode: null, modifier: null }
  const hashAt = target.indexOf("#")
  const dest = hashAt === -1 ? target : target.slice(0, hashAt)
  const frag = hashAt === -1 ? "" : target.slice(hashAt + 1)
  const slash = dest.indexOf("/")
  const isModifier = frag.startsWith("+")
  return {
    hub: dest.slice(0, slash),
    sub: dest.slice(slash + 1),
    mode: frag && !isModifier ? frag : null,
    modifier: isModifier ? frag.slice(1) : null,
  }
}

export function loadSubcommandSpec(hubName: string, subLabel: string): HubSubcommandSpec | null {
  const { hub, sub } = resolveRoute(hubName, subLabel)
  const dir = SUBCOMMAND_DIR_MAP[hub]
  if (!dir) return null

  // 1. Try pre-compiled registry first
  const registry = loadSpecRegistry()
  const registryKey = `${dir}/${sub}`
  if (registry && registry[registryKey]) {
    return registry[registryKey]
  }

  // 2. Fall back to individual require()
  const file = `./hubs/${dir}/${sub}`
  try {
    const mod = require(file)
    return (mod.default || mod.spec) as HubSubcommandSpec
  } catch {
    return null
  }
}

/** Load the full spec with inlined rule/skill content for a SPECIFIC subcommand.
 *  Used ONLY by hubMenu 'route' action — NOT by the menu view.
 *  Inlines rule files and skill metadata so the agent doesn't need follow-up calls. */
export function loadSubcommandSpecFull(hubName: string, subLabel: string): {
  spec: HubSubcommandSpec | null
  rulesContent: Array<{ name: string; content: string }>
  relatedSkillMeta: Array<{ name: string; path: string; description: string }>
} {
  const spec = loadSubcommandSpec(hubName, subLabel)
  if (!spec) return { spec: null, rulesContent: [], relatedSkillMeta: [] }

  const rulesContent: Array<{ name: string; content: string }> = []
  if (spec.rules && spec.rules.length > 0) {
    const rulesDir = path.join(__dirname, 'rules')
    for (const ruleName of spec.rules) {
      const rulePath = path.join(rulesDir, `${ruleName}.md`)
      try {
        if (fs.existsSync(rulePath)) {
          rulesContent.push({ name: ruleName, content: fs.readFileSync(rulePath, 'utf-8') })
        }
      } catch {}
    }
  }

  const relatedSkillMeta: Array<{ name: string; path: string; description: string }> = []
  if (spec.relatedSkills && spec.relatedSkills.length > 0) {
    const skillsDir = path.join(__dirname, 'skills')
    for (const skillName of spec.relatedSkills) {
      const skillPath = path.join(skillsDir, skillName, 'SKILL.md')
      try {
        if (fs.existsSync(skillPath)) {
          const content = fs.readFileSync(skillPath, 'utf-8')
          const fmMatch = content.match(/^---\n([\s\S]*?)\n---/)
          if (fmMatch) {
            const descMatch = fmMatch[1].match(/^description:\s*(.+)$/m)
            relatedSkillMeta.push({
              name: skillName,
              path: skillPath,
              description: descMatch ? descMatch[1].trim() : ''
            })
          }
        }
      } catch {}
    }
  }

  return { spec, rulesContent, relatedSkillMeta }
}
