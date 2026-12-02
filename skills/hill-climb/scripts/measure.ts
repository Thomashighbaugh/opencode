// Hill-climb measurement harness.
// Runs a metric command, pulls one number out of its output, compares it with the best
// value so far, and appends the result to a ledger. Procedure: skills/hill-climb/SKILL.md.
import { spawnSync } from "node:child_process"
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

type Config = {
  id: string
  cmd: string
  extract: string | null
  absent: number | null
  direction: "higher" | "lower"
  guard: string | null
  minDelta: number
  target: number | null
  noise: number
  patience: number
  timeoutMs: number
}
type Row = { n: number; at: string; value: number | null; best: number | null; verdict: string; guardOk: boolean; note: string }

function die(message: string, code = 2): never {
  console.error(`hill-climb: ${message}`)
  process.exit(code)
}

function parse(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue
    const key = argv[i].slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith("--")) out[key] = true
    else {
      out[key] = next
      i++
    }
  }
  return out
}

const args = parse(process.argv.slice(2))
const text = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null)
const num = (v: unknown, fallback: number): number => {
  const n = Number(v)
  return typeof v === "string" && Number.isFinite(n) ? n : fallback
}

const id = text(args.id) ?? ""
if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id)) die("--id is required (letters, digits, . _ -)")
const root = text(args.dir) ?? process.cwd()
const stateDir = join(root, ".opencode", "state", "hill-climb")
const configPath = join(stateDir, `${id}.config.json`)
const ledgerPath = join(stateDir, `${id}.jsonl`)

const readRows = (): Row[] =>
  existsSync(ledgerPath)
    ? readFileSync(ledgerPath, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Row)
    : []
const append = (row: Row) => {
  mkdirSync(stateDir, { recursive: true })
  appendFileSync(ledgerPath, JSON.stringify(row) + "\n")
}
const loadConfig = (): Config => {
  if (!existsSync(configPath)) die(`no config for "${id}". Start with --baseline --cmd "<command>"`)
  return JSON.parse(readFileSync(configPath, "utf8")) as Config
}

// Runs the metric command `runs` times. Value is the median, spread is max minus min.
// The number comes from the LAST match of the extract regex (summary lines print last).
// With no extract regex the metric is pass/fail: 1 when the command exits 0, else 0.
function sample(cfg: Config, runs: number): { value: number | null; spread: number; tail: string } {
  const values: number[] = []
  let tail = ""
  for (let i = 0; i < runs; i++) {
    const r = spawnSync(cfg.cmd, { shell: true, cwd: root, encoding: "utf8", timeout: cfg.timeoutMs, maxBuffer: 64 << 20 })
    const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`
    tail = r.error ? r.error.message : out.trim().split(/\r?\n/).slice(-5).join("\n")
    if (r.error) return { value: null, spread: 0, tail }
    if (!cfg.extract) {
      values.push(r.status === 0 ? 1 : 0)
      continue
    }
    const hits = [...out.matchAll(new RegExp(cfg.extract, "g"))]
    const hit = hits[hits.length - 1]
    if (!hit) {
      // A tool that prints nothing when clean (tsc, vitest with no failures) exits 0.
      if (cfg.absent !== null && r.status === 0) {
        values.push(cfg.absent)
        continue
      }
      return { value: null, spread: 0, tail }
    }
    const v = Number((hit[1] ?? hit[0]).replace(/,/g, ""))
    if (!Number.isFinite(v)) return { value: null, spread: 0, tail }
    values.push(v)
  }
  const sorted = [...values].sort((a, b) => a - b)
  return { value: sorted[Math.floor(sorted.length / 2)], spread: sorted[sorted.length - 1] - sorted[0], tail }
}

const passes = (cmd: string): boolean => spawnSync(cmd, { shell: true, cwd: root, timeout: 600000, stdio: "ignore" }).status === 0

if (args.status === true) {
  const cfg = loadConfig()
  console.log(`${id}: ${cfg.direction} is better, target ${cfg.target ?? "none"}, noise ${cfg.noise}, cmd: ${cfg.cmd}`)
  for (const r of readRows()) console.log(`#${r.n}  ${r.value}  ${r.verdict}  ${r.note}`)
  process.exit(0)
}

if (args.baseline === true) {
  const cmd = text(args.cmd) ?? die("--cmd is required with --baseline")
  const timeoutSec = Math.round(num(args.timeout, 600))
  const cfg: Config = {
    id,
    cmd,
    extract: text(args.extract),
    absent: text(args.absent) !== null ? num(args.absent, 0) : null,
    direction: args.direction === "lower" ? "lower" : "higher",
    guard: text(args.guard),
    minDelta: num(args["min-delta"], 0),
    target: text(args.target) !== null ? num(args.target, 0) : null,
    noise: 0,
    patience: num(args.patience, 3),
    // seconds to milliseconds by appending three zeros
    timeoutMs: Number(`${timeoutSec}000`),
  }
  const runs = num(args.runs, 3)
  const s = sample(cfg, runs)
  if (s.value === null) die(`baseline produced no number. Last output:\n${s.tail}`)
  if (cfg.guard && !passes(cfg.guard)) die("guard fails at baseline. Fix the guard first.")
  cfg.noise = s.spread
  mkdirSync(stateDir, { recursive: true })
  writeFileSync(configPath, JSON.stringify(cfg, null, 2) + "\n")
  append({ n: readRows().length, at: new Date().toISOString(), value: s.value, best: s.value, verdict: "BASELINE", guardOk: true, note: text(args.note) ?? "" })
  console.log(`hill-climb ${id}: baseline ${s.value} (noise ${s.spread} over ${runs} runs, ${cfg.direction} is better)`)
  process.exit(0)
}

const cfg = loadConfig()
const rows = readRows()
const start = rows.map((r) => r.verdict).lastIndexOf("BASELINE")
if (start < 0) die("ledger has no baseline")
const current = rows.slice(start)
const kept = current.filter((r) => r.verdict === "BASELINE" || r.verdict === "KEEP")
const best = kept[kept.length - 1].value as number
const first = current[0].value as number
const n = rows.length
const note = text(args.note) ?? ""
const s = sample(cfg, num(args.runs, 1))

if (s.value === null) {
  append({ n, at: new Date().toISOString(), value: null, best, verdict: "ERROR", guardOk: false, note })
  die(`metric produced no number. Last output:\n${s.tail}`)
}

const value = s.value
const gain = Number((cfg.direction === "higher" ? value - best : best - value).toFixed(6))
const threshold = Math.max(cfg.minDelta, cfg.noise)
let verdict = gain > threshold ? "KEEP" : gain < -threshold ? "REVERT" : "HOLD"
let guardOk = true
if (verdict === "KEEP" && cfg.guard) {
  guardOk = passes(cfg.guard)
  if (!guardOk) verdict = "REVERT"
}

const bestNow = verdict === "KEEP" ? value : best
let misses = verdict === "KEEP" ? 0 : 1
for (let i = current.length - 1; i >= 1 && current[i].verdict !== "KEEP"; i--) misses++
const stalled = verdict !== "KEEP" && misses >= cfg.patience
const reached = cfg.target !== null && (cfg.direction === "higher" ? bestNow >= cfg.target : bestNow <= cfg.target)

append({ n, at: new Date().toISOString(), value, best: bestNow, verdict, guardOk, note })
console.log(`hill-climb ${id} #${n}: ${value} (best ${bestNow}, baseline ${first}, ${cfg.direction} is better) -> ${verdict} (${gain >= 0 ? "+" : ""}${gain})`)
if (verdict !== "KEEP") console.log(guardOk ? "Revert this change before the next attempt." : "Guard failed. Revert this change before the next attempt.")
if (reached) console.log("TARGET REACHED. Stop and report.")
if (stalled) console.log(`STALLED: ${misses} attempts in a row without improvement. Stop and report, or change approach.`)
console.log(JSON.stringify({ id, n, value, best: bestNow, baseline: first, verdict, guardOk, targetReached: reached, stalled }))
process.exit(verdict === "KEEP" ? 0 : 1)
