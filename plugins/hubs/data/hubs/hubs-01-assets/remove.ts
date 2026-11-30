import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "remove",
  "description": "Remove a resource by name after confirming",
  "reminder": "Delete a resource after confirmation.",
  "inline": true,
  "detailedDescription": "Removes a resource by name. Non-destructive by default — requires explicit confirmation.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup remove skill`) or `--type=skill` to skip the gate.\n\nSearches both user and project scopes, shows exactly what will be deleted, and asks for confirmation before removing. Warns if the resource is not found in either scope.\n\nUse to clean up resources that are no longer needed.",
  "tools": [
    "bash"
  ],
  "relatedSkills": []
}

export default spec
