// gate.ts: what a green loop still needs before it may settle, given its tier.
//
// green is decided by decide(); trace means the check runs were recorded by the
// tool, not claimed. No step waits on a person or a reviewer: the user's
// request is the approval.

import type { LoopContract } from "./loop.ts"
import type { Classification } from "./tiers.ts"

export type Requirement = "green" | "trace"

export function missingRequirements(cls: Classification, c: LoopContract): Requirement[] {
  const missing: Requirement[] = []
  for (const req of cls.requires as readonly Requirement[]) {
    if (req === "trace" && !c.runs.length) missing.push("trace")
  }
  return missing
}

export function nextStep(_slug: string, req: Requirement): string {
  return req === "trace" ? "Run loopContract action=check so the runs are recorded." : "Make the green checks pass."
}
