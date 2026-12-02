---
name: hill-climbing
description: Work toward a measurable objective: baseline, one change, re-measure, keep or revert, repeat.
---

# Hill-climbing

A task is hill-climbable when it has a concrete objective and a repeatable command that turns the current state into a number. Work on such a task as a loop: change, measure, decide. "Done" means the number reached the target, shown by fresh output from the metric command. An assertion that the work is done is not a measurement.

Procedure and tool: `skills/hill-climb/SKILL.md`. Tool: `skills/hill-climb/scripts/measure.ts`.

## Contract

State these six fields before the first edit. If the task does not give them, derive them and say which you assumed.

| Field | Meaning | Example |
|-------|---------|---------|
| Objective | One sentence, one outcome | Fix the auth test failures |
| Metric command | Repeatable, exits without a prompt | `bun test` |
| Extract | Regex whose last match is the number | `(\d+) fail` |
| Direction | Higher or lower is better | lower |
| Guard | Command that must stay green while the metric moves | `npx tsc --noEmit` |
| Target and budget | Stop value, max attempts (default 8), patience (default 3) | 0 failures, 8, 3 |

## Loop

1. Baseline: run the metric command three times. Record the median and the spread. The spread is the noise floor.
2. Hypothesis: one change, one sentence, with the effect you expect.
3. Change: the smallest edit that tests the hypothesis.
4. Measure: the same command, unchanged.
5. Decide: keep the change only if the metric improved by more than the noise floor and the guard is green. Otherwise revert exactly what you edited this attempt.
6. Record the attempt in the ledger (`measure.ts` does this).
7. Stop at the target, at the budget, or after the patience count of attempts in a row without improvement. Report baseline, final value, attempts kept and reverted.

## When no metric exists

Build one first. In order of cost: a failing test that reproduces the problem (0 or 1), a script that counts the defects, a command that diffs output against a fixture. If the task has no measurable form, say so, name the closest proxy, and report the result as unmeasured. Do not report it as verified.

## Integrity

- Never edit the metric command, its tests, its thresholds or its fixtures to move the number.
- Never delete, skip or loosen a test to reduce a failure count.
- A gain inside the noise floor is not a gain.
- A metric that improves while the guard fails is a revert.
- Quote numbers from the command output or the ledger (`.opencode/state/hill-climb/<id>.jsonl`), never from memory.
- Revert with `git restore` on the files you edited. Never `git reset --hard`.
