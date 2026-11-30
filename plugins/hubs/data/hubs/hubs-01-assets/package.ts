import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "package",
  "description": "Validate a resource, then build a distributable archive",
  "reminder": "Validate and package resource for distribution.",
  "inline": true,
  "detailedDescription": "Packages a resource for distribution.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup package skill`) or `--type=skill` to skip the gate.\n\nProcess:\n\n1. Validate the resource structure (see /hub-setup validate).\n2. If validation passes: create a distributable zip containing the resource directory.\n3. If validation fails: report errors and suggest fixes — do not package.\n\nNot every type is distributable standalone: skills and tools package cleanly; rules, commands, and agents are usually project-local and package only when you explicitly intend to publish them.\n\nThe resulting zip can be shared and installed by others. Use to distribute a resource to other OpenCode users or publish to a registry.",
  "tools": [
    "bash"
  ],
  "relatedSkills": []
}

export default spec
