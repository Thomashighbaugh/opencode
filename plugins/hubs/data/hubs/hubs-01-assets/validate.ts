import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "validate",
  "description": "Validate asset structure or tags",
  "reminder": "Pick a validation mode.",
  "inline": true,
  "detailedDescription": "Validate asset structure or tags\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- structure: Check a resource's structure and report what to fix\n- tags: Audit and repair resource tags used by stack filtering",
  "modes": [
    {
      "id": "structure",
      "label": "Structure",
      "description": "Check a resource's structure and report what to fix",
      "detail": "Validates a resource's structure without packing it. Reports errors with specific locations and suggested fixes. Use after editing or before packaging.\n\n## Resource Type Gate\n\nIf the resource type is not given inline, ask via the `question` tool:\n\n> **Which resource type?**\n> 1. skill   2. rule   3. tool   4. command   5. agent\n\nPass the type inline (e.g. `/hub-setup validate skill`) or `--type=skill` to skip the gate.\n\nChecks per type (common core + type-specific):\n\n| Type    | Checks                                                              |\n| ------- | ------------------------------------------------------------------- |\n| skill   | SKILL.md exists; valid frontmatter (name, description); sections; script/reference paths resolve |\n| rule    | file exists; description present; body non-empty; tags valid          |\n| tool    | TypeScript parses; schema + handler exported; `tool-scaffolder` validation passes |\n| command | frontmatter valid; body non-empty; `$ARGUMENTS` usage consistent       |\n| agent   | frontmatter valid (name, description, mode, tools); `<Agent_Prompt>` wrapper where required |\n\nReports errors with specific locations and suggested fixes."
    },
    {
      "id": "tags",
      "label": "Tags",
      "description": "Audit and repair resource tags used by stack filtering",
      "detail": "Audits and fixes resource tags on global OpenCode resources (skills, agents, rules, hint packs). Tags are the metadata stack-recommender matches against a detected stack.\n\nArchetypes are hint packs (templates/projects/*/manifest.json) carrying hints, research pointers, and preferences. Their manifest tags must accurately describe the stack so matching works; nothing is copied from a pack — provisioning synthesizes the project config.\n\nProcess:\n1. Scan all resources for existing tags.\n2. Classify: are tags accurate? Missing? Incorrect?\n3. Suggest: propose tags based on resource content and metadata.\n4. Apply: write corrected tags to resource frontmatter.\n\nProperly tagged resources are discoverable by stack-recommender. Untagged or mis-tagged resources are invisible to recommendation. Use when setting up resources or when recommendations seem to miss obvious matches.",
      "skill": "tag-resources"
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "stack-recommender"
  ]
}

export default spec
