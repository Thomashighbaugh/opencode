// freeze.ts: frozen outputs and early-start dependencies (agent layers L5/L6).
//
// A contract that settles green freezes the files it changed: their hashes are
// stored on the contract. A later contract whose fence covers a frozen file
// cannot start before that loop finished, so it depends on it. If the file's
// hash changed since, the later loop reopens a frozen output; that is reported,
// never blocked.

import { createHash } from "node:crypto"
import { readFileSync, statSync } from "node:fs"
import { resolve } from "node:path"

import { inFence, listContracts, type LoopContract } from "./loop.ts"

export function hashFiles(root: string, files: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of files) {
    const rel = String(f).replace(/^\.\//, "")
    try {
      const abs = resolve(root, rel)
      if (!statSync(abs).isFile()) continue
      out[rel] = createHash("sha256").update(readFileSync(abs)).digest("hex").slice(0, 16)
    } catch {
      // Deleted or unreadable: nothing to freeze.
    }
  }
  return out
}

export interface Upstream {
  slug: string
  files: string[]
  reopened: string[]
}

export function upstreamLoops(root: string, c: LoopContract): Upstream[] {
  if (!c.fence.length) return []
  const out: Upstream[] = []
  for (const o of listContracts(root)) {
    if (o.slug === c.slug || o.outcome !== "green" || !o.frozen) continue
    const frozen = o.frozen
    const files = Object.keys(frozen).filter((f) => inFence(f, c.fence))
    if (!files.length) continue
    const current = hashFiles(root, files)
    out.push({ slug: o.slug, files, reopened: files.filter((f) => current[f] !== frozen[f]) })
  }
  return out
}
