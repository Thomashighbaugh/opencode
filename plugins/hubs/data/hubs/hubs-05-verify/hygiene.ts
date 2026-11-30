import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "hygiene",
  "description": "Workspace hygiene: gitignore sweep, stale runs, or duplicate files",
  "reminder": "Pick a hygiene task.",
  "inline": true,
  "detailedDescription": "Workspace hygiene: gitignore sweep, stale runs, or duplicate files\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- gitignore: Find files in .opencode/ that should be gitignored\n- stale-runs: Remove stale runs to free space, keeping recent history\n- duplicates: Find duplicates, suggest structures, automate cleanup",
  "modes": [
    {
      "id": "gitignore",
      "label": "Gitignore sweep",
      "description": "Find files in .opencode/ that should be gitignored",
      "detail": "Scans .opencode/ for files that should be gitignored but aren't. Checks:\n\n- State files (.opencode/state/) — should be gitignored (ephemeral, may contain secrets).\n- Cache files (.opencode/cache/) — should be gitignored.\n- Session files — should be gitignored (may contain PII).\n- Large files that would bloat the repo.\n- Files matching secret patterns (API keys, tokens).\n\nFor each violation, the agent recommends adding a .gitignore entry. The user confirms before modifying .gitignore.\n\nUse periodically to prevent .opencode/ bloat from breaking git push — a common issue when state files accumulate and exceed GitHub's file size limits."
    },
    {
      "id": "stale-runs",
      "label": "Stale runs",
      "description": "Remove stale runs to free space, keeping recent history",
      "detail": "Cleans up stale orchestration state to free disk space. Removes:\n\n- Old orchestration runs (keeps N most recent, configurable).\n- Expired checkpoints.\n- Completed session state.\n- Orphaned state files (referencing sessions that no longer exist).\n\nPreserves recent history and the current session. Use periodically when .opencode/state/ has grown large."
    },
    {
      "id": "duplicates",
      "label": "Duplicates",
      "description": "Find duplicates, suggest structures, automate cleanup",
      "detail": "Intelligently organizes files and folders. The file-organizer skill:\n\n- Finds duplicate files (content-hash based, not name-based).\n- Suggests better directory structures based on content analysis.\n- Automates cleanup tasks (move, consolidate, archive).\n- Understands context (a React component goes in components/, not utils/).\n\nUse when the project's file structure has grown organically and needs organization. Especially useful after periods of rapid development where files landed in ad-hoc locations.",
      "skill": "file-organizer"
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "rules": [
    "security",
    "context-strategy"
  ],
  "relatedSkills": [
    "privacy-scan"
  ]
}

export default spec
