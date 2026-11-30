import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "sync",
  "description": "Sync resources between user and project scope, showing diff",
  "reminder": "Sync resources across user and project scopes.",
  "inline": true,
  "detailedDescription": "Syncs resources between user scope (`~/.config/opencode/`) and project scope (`.opencode/`).\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skills   2. rules   3. tools   4. commands   5. agents\n\nPass the type inline (e.g. `/hub-setup sync skill`) or `--type=skill` to skip the gate.\n\nProcess:\n\n1. Scan both scopes for that type.\n2. Categorize: only in user, only in project, in both.\n3. For resources in both: show the diff (identical or divergent versions?).\n4. Offer to copy or merge with confirmation.\n\nUse to propagate a resource from user scope to a project (or vice versa), or reconcile differences between scopes.",
  "tools": [
    "bash"
  ],
  "relatedSkills": []
}

export default spec
