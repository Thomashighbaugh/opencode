# Grimoire MCP server setup

How to set up the Grimoire offline pentest-docs MCP server (https://github.com/PentHertz/grimoire) for this user-scoped OpenCode config, so another machine or a fresh profile under this same config can reproduce it.

## What it is

Grimoire clones ~40 security knowledge bases (HackTricks, PayloadsAllTheThings, OWASP WSTG/MASVS/ASVS, the living-off-the-land DBs, etc.), builds a local SQLite FTS5 index, and exposes it over MCP (stdio) as 9 read-only tools: `grimoire_search`, `grimoire_fetch_doc`, `grimoire_categories`, `grimoire_context`, `grimoire_checklist_material`, `grimoire_topic_material`, `grimoire_env`, `grimoire_which`, `grimoire_plan_install`. Default mode (`read`) never exposes `grimoire_install`/`grimoire_run`.

## Install location

`~/.local/share/grimoire` — shallow git clone + its own `.venv` (NixOS blocks a global `pip install`).

bash
D="$HOME/.local/share/grimoire"
git clone --depth 1 https://github.com/PentHertz/grimoire.git "$D"
cd "$D"
python3 -m venv .venv
.venv/bin/pip install -q -r requirements.txt   # PyYAML, markdown, nh3, docutils
.venv/bin/python grimoire.py all               # clone all sources + build data/index.db (takes 10-30 min)


grimoire.py update later re-runs fetch+index incrementally (keeps .git in each cloned source for fast pulls).

## MCP registration (opencode.jsonc)

Added under mcp.servers.grimoire, alongside the existing context7/searxng/gh_grep/browse entries:

jsonc
"grimoire": {
  "type": "local",
  "command": [
    "/home/tlh/.local/share/grimoire/.venv/bin/python",
    "/home/tlh/.local/share/grimoire/grimoire.py",
    "mcp"
  ],
  "cwd": "/home/tlh/.local/share/grimoire"
}


Use absolute paths to the venv's python and to grimoire.py — both must point at ~/.local/share/grimoire, not a relative path, since OpenCode launches the server from its own working directory.

## Reproducing on another instance of this config

1. Run the install block above on the new machine/profile (same path, ~/.local/share/grimoire, so the mcp.servers.grimoire.command paths need no edit).
2. Copy or re-apply the mcp.servers.grimoire block into that instance's opencode.jsonc.
3. Wait for grimoire.py all to finish before relying on search results — grimoire.py mcp will start regardless, but grimoire_search returns nothing until data/index.db exists.
4. Optional: pass --mode assist (prompts for approval per call) or --mode auto in the command array to expose grimoire_install/grimoire_run. Left off here deliberately — those let the model run real commands on the host.
5. Optional: --context context.yaml (copy from context.example.yaml in the repo) to declare engagement targets/interfaces/hardware for grimoire_context.

## Maintenance

- Refresh docs: cd ~/.local/share/grimoire && .venv/bin/python grimoire.py update
- Nothing in ~/.local/share/grimoire is tracked by this config's git repo — it is a sibling install, referenced only by its absolute path in opencode.jsonc.
