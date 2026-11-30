import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "release",
  "description": "Release: full flow or release notes only",
  "reminder": "Pick a release mode.",
  "inline": true,
  "detailedDescription": "Release: full flow or release notes only\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- full: Bump the version, changelog, and GitHub release in one flow\n- notes: Turn git commits into user-facing release notes",
  "modes": [
    {
      "id": "full",
      "label": "Full release",
      "description": "Bump the version, changelog, and GitHub release in one flow",
      "detail": "End-to-end release flow in one command:\n\n1. Bump version (patch/minor/major per semver, or custom).\n2. Generate changelog from commits since last release (via /git-hub changelog logic).\n3. Update version files (package.json, Cargo.toml, VERSION, etc.).\n4. Commit the version bump.\n5. Create a git tag.\n6. Create a GitHub release with the changelog as release notes (via gh CLI).\n7. Push tag and release commit.\n\nUse when ready to release. Combines version bump + changelog + tag + GitHub release into a single flow."
    },
    {
      "id": "notes",
      "label": "Release notes only",
      "description": "Turn git commits into user-facing release notes",
      "detail": "Generates a user-facing changelog from git commit history. The changelog-generator skill:\n\n1. Analyzes commit history (conventional commits or free-form).\n2. Categorizes changes: features, fixes, breaking changes, improvements, etc.\n3. Transforms technical commit messages into clear, customer-friendly release notes.\n4. Groups by version or date range.\n\nOutput: a markdown changelog ready for release. Use before a release to produce the release notes, or periodically to document progress.",
      "skill": "changelog-generator"
    }
  ],
  "tools": [
    "bash",
    "loadSkill"
  ],
  "relatedSkills": [
    "changelog-generator",
    "github-ops",
    "conventional-commit"
  ]
}

export default spec
