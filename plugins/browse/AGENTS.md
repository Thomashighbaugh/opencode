<!-- Parent: ../AGENTS.md -->

# browse

## Purpose

Owns the Chromium that backs the browse MCP. Starting a session is enough: the
plugin's `setup` ensures the browser is running, so nothing has to be launched by
hand and no agent prompt has to remember it.

## Why a plugin rather than a tool

A tool only runs when something calls it. The browser has to exist *before* the
first `tools["browse"]` call, which is plugin-setup timing, not tool timing. The
tool here is diagnosis only.

## What it guarantees

| Piece | Where |
|-------|-------|
| Xvfb | display `:99`, never the desktop session (`:1`) |
| Chromium | throwaway profile, `--load-extension` of the unpacked CRX |
| Extension id | Web Store id `mfnicocicmmlkpjnaffgihfjhdgjkdjg`, from the CRX's own signing key |
| Pairing | stored in the profile; survives restarts, reboots and new projects |
| State | `.opencode/state/browse/` (gitignored) |

Branded Chrome ignores `--load-extension` since 137, so `browser.ts` refuses a
Chrome binary and requires `chromium`. The relay also rejects any extension origin
that is not the Web Store id, which is why the CRX key is copied into the manifest
instead of loading a plain unpacked copy.

## Files

| File | Role |
|------|------|
| `index.ts` | Plugin entrypoint: registers `browse-browser`, calls `ensure()` |
| `browser.ts` | Provision, launch, pair, status. No OpenCode imports; runs standalone |

## Commands

`browse-browser` actions: `status`, `provision`, `start`, `stop`, `restart`, `pair`.
`status` is the first thing to read when a browse call fails.
