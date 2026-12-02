/**
 * gate.ts: what a green loop still needs before it may settle, given its tier.
 *
 * Evidence is read in ladder order: green (deterministic) is decided by
 * decide(); trace means the check runs were recorded by the tool, not claimed;
 * verifier means an independent verdict recorded after the last run; person
 * means a /hubs-approve grant. The model's own confidence never counts.
 */

import type { LoopContract } from "./loop.ts"
import type { Classification } from "./tiers.ts"

export type Requirement = "green" | "trace" | "verifier" | "person"

export function missingRequirements(cls: Classification, c: LoopContract, personApproved: boolean): Requirement[] {
  const lastRun = c.runs[c.runs.length - 1]?.at ?? ""
  const missing: Requirement[] = []
  for (const req of cls.requires as readonly Requirement[]) {
    if (req === "trace" && !c.runs.length) missing.push("trace")
    if (req === "verifier") {
      const v = [...c.verdicts].reverse().find((x) => x.by === "verifier")
      if (!v || !v.pass || v.at < lastRun) missing.push("verifier")
    }
    if (req === "person" && !personApproved) missing.push("person")
  }
  return missing
}

export function nextStep(slug: string, req: Requirement): string {
  switch (req) {
    case "trace":
      return "Run loopContract action=check so the runs are recorded."
    case "verifier":
      return "Dispatch @verifier on the diff, then record loopContract action=verdict by=verifier pass=<true|false>. A verdict older than the last check run does not count."
    case "person":
      return `Ask the user to run /hubs-approve loop ${slug} in the TUI. The agent cannot grant it.`
    default:
      return "Make the green checks pass."
  }
}
