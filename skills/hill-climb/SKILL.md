---
name: hill-climb
description: Iterate toward a measurable target: baseline, one change, re-measure, keep or revert, with a ledger.
level: 3
license: MIT
---

# Hill-climb

Use when the task has an objective a command can score: failing tests, type errors, lint count, coverage, bundle size, latency, a benchmark, an eval pass rate. Contract and integrity rules: `rules/hill-climbing.md`.

## Tool

`skills/hill-climb/scripts/measure.ts`, run with `bun`. Ledger and config live in `.opencode/state/hill-climb/<id>.jsonl` and `<id>.config.json`.

bash
M=~/.config/opencode/skills/hill-climb/scripts/measure.ts
# 1. Baseline: runs the command --runs times (default 3), stores the median and the spread as the noise floor
bun $M --id auth --baseline --cmd "bun test" --extract "(\d+) fail" --absent 0 --direction lower --target 0 --guard "npx tsc --noEmit"
# 2. After each change: re-measure, get KEEP, HOLD or REVERT
bun $M --id auth --note "guard null token in verify()"
# Review
bun $M --id auth --status


| Flag | Meaning |
|------|---------|
| --cmd | Metric command, run in --dir (default cwd) |
| --extract | Regex. The last match is the number (group 1 if present). Omit for pass/fail: 1 if exit 0, else 0 |
| --absent | Value to use when the tool prints no match and exits 0 (tsc, clean test runs) |
| --direction | higher (default) or lower is better |
| --guard | Command that must exit 0 for a KEEP to stand |
| --target, --patience | Stop value, and attempts in a row without gain before STALLED (default 3) |
| --min-delta | Smallest gain that counts, on top of the measured noise |
| --runs | Samples per measurement. Use 3 or more when the metric is noisy |

Exit code 0 means KEEP. Exit code 1 means HOLD or REVERT, so revert your edit. Exit code 2 is a usage or metric error.

## Procedure

1. Write the contract (objective, metric, extract, direction, guard, target, budget). If no metric exists, build one: a failing reproduction test, a defect counter, or a fixture diff.
2. Baseline with the tool. If the baseline already meets the target, stop and report.
3. Loop, one hypothesis per attempt: edit, run measure.ts --id <id> --note "<hypothesis>", read the verdict.
   - KEEP: leave the edit. The next attempt builds on it.
   - HOLD or REVERT: git restore the files you edited in this attempt, then form a different hypothesis. Do not repeat a reverted hypothesis.
4. Stop on TARGET REACHED, on STALLED, or when the attempt budget is spent.
5. Report baseline, final value, attempts kept and reverted, and what the reverted ones taught. Quote the ledger.

## Metric recipes

| Objective | Command | Extract | Direction |
|-----------|---------|---------|-----------|
| Failing tests (bun) | bun test | (\d+) fail with --absent 0 | lower |
| Failing tests (vitest) | npx vitest run | (\d+) failed with --absent 0 | lower |
| Type errors | npx tsc --noEmit | Found (\d+) error with --absent 0 | lower |
| Lint problems | npx eslint . -f unix | (\d+) problems with --absent 0 | lower |
| Coverage | npx vitest run --coverage | All files\s*\|\s*([\d.]+) | higher |
| Build passes | npm run build | none (pass/fail) | higher |
| Bundle size | du -sk dist | ^(\d+) | lower |
| Latency or eval score | the benchmark script | the number it prints | per metric |

Run the recipe by hand once before baselining, to confirm the extract matches real output.

## Delegation

@executor and @debugger run this loop themselves. @verifier re-runs the metric command and the guard independently and compares against the ledger. @critic may be asked whether a gain is real or came from weakening the metric.

## Related

- ultraqa skill: QA cycling for tests, build, lint and typecheck
- tdd skill: red, green, refactor, with the failing test as the metric
- self-improve skill: multi-candidate tournaments over a benchmark
