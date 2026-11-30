import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "tidy",
  "description": "Tidy git: archive branches or clean up",
  "reminder": "Pick a tidy mode.",
  "inline": true,
  "detailedDescription": "Tidy git: archive branches or clean up\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- branches: Move stale branches and artifacts to a timestamped archive\n- cleanup: Drop CHANGELOG entries whose commits are no longer in history",
  "modes": [
    {
      "id": "branches",
      "label": "Archive branches",
      "description": "Move stale branches and artifacts to a timestamped archive",
      "detail": "Archives stale items to keep the working tree clean. Moves:\n\n- Stale git branches (merged or abandoned) to an archive ref.\n- Old build artifacts to a timestamped archive directory.\n- Unused config files to an archive folder.\n- Superseded documentation.\n\nArchive is non-destructive — items are moved, not deleted, and can be recovered. Use when the repo accumulates cruft that makes navigation harder."
    },
    {
      "id": "cleanup",
      "label": "Cleanup",
      "description": "Drop CHANGELOG entries whose commits are no longer in history",
      "detail": "Fixes orphaned CHANGELOG entries that reference commits no longer in git history. This happens after .git/ rebuilds, history rewrites, or squash merges that remove commits from the object database.\n\nProcess:\n1. Parse CHANGELOG for commit hash references.\n2. Check each hash against git's object database.\n3. For orphans (hash not found): preserve the changelog entry (it documents what changed) but remove the bad hash reference so the changelog doesn't link to nothing.\n\nThe entries are preserved — only the broken commit references are cleaned. Use after git history operations that might orphan CHANGELOG references."
    }
  ],
  "tools": [
    "bash"
  ],
  "relatedSkills": [
    "changelog-generator"
  ]
}

export default spec
