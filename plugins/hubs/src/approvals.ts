/**
 * approvals.ts: one-shot person approvals for no-undo steps (agent layers L6).
 *
 * A person grants an approval from the TUI (/hubs-approve), which writes a file
 * here directly, outside any tool call. The agent's tools are walled off from
 * this directory (tools/loop wallGuard), so a model cannot approve itself
 * through edit/write or an obvious shell command.
 *
 * Kinds: "publish" (git push, package publish, GitHub release/merge) and
 * "loop-<slug>" (a no-undo loop contract may settle green).
 *
 * fs only. No OpenCode SDK.
 */

import * as fs from "node:fs"
import * as path from "node:path"

export const DEFAULT_TTL_MINUTES = 15

export interface Approval {
  kind: string
  grantedAt: string
  expiresAt: string
  note?: string
}

export function approvalsDir(root: string): string {
  return path.join(root, ".opencode", "state", "approvals")
}

function checkKind(kind: string): string {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(kind)) throw new Error(`Invalid approval kind: ${kind}`)
  return kind
}

function approvalFile(root: string, kind: string): string {
  return path.join(approvalsDir(root), `${checkKind(kind)}.json`)
}

export function grantApproval(
  root: string,
  kind: string,
  opts: { ttlMinutes?: number; note?: string; now?: Date } = {},
): Approval {
  const now = opts.now ?? new Date()
  const ttl = opts.ttlMinutes && opts.ttlMinutes > 0 ? opts.ttlMinutes : DEFAULT_TTL_MINUTES
  const approval: Approval = {
    kind: checkKind(kind),
    grantedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttl * 60000).toISOString(),
    ...(opts.note ? { note: opts.note } : {}),
  }
  fs.mkdirSync(approvalsDir(root), { recursive: true })
  fs.writeFileSync(approvalFile(root, kind), JSON.stringify(approval, null, 2) + "\n")
  return approval
}

export function hasApproval(root: string, kind: string, now: Date = new Date()): boolean {
  try {
    const a = JSON.parse(fs.readFileSync(approvalFile(root, kind), "utf-8")) as Approval
    return a.kind === kind && Date.parse(a.expiresAt) > now.getTime()
  } catch {
    return false
  }
}

/** True once per grant: a valid approval is deleted as it is used. Expired ones are cleaned up. */
export function consumeApproval(root: string, kind: string, now: Date = new Date()): boolean {
  const ok = hasApproval(root, kind, now)
  fs.rmSync(approvalFile(root, kind), { force: true })
  return ok
}

/** Shell text that names the approvals directory. */
export function touchesApprovals(text: string): boolean {
  return /state[\\/]+approvals\b/.test(text)
}
