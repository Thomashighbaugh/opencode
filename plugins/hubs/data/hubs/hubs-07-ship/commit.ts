import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "commit",
  "description": "Commit changes: draft a message, atomic, conventional, or stage a thread",
  "reminder": "Pick a commit mode.",
  "inline": true,
  "detailedDescription": "Commit changes: draft a message, atomic commits, conventional commit, or stage a thread\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- draft: Hand commit message drafting to the commit drafter\n- atomic: Git expert for atomic commits — pass instructions directly to @git-master\n- conventional: Create well-formatted conventional commit\n- stage-thread: Stage git changes from current conversation thread",
  "modes": [
    {
      "id": "draft",
      "label": "Draft message",
      "description": "Hand commit message drafting to the commit drafter",
      "detail": "Delegates directly to the @commit-drafter agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@commit-drafter"
    },
    {
      "id": "atomic",
      "label": "Atomic commits",
      "description": "Git expert for atomic commits — pass instructions directly to @git-master",
      "detail": "Delegates directly to the @git-master agent. The remainder of your prompt will be passed as specific instructions to the agent.",
      "agent": "@git-master"
    },
    {
      "id": "conventional",
      "label": "Conventional commit",
      "description": "Create well-formatted conventional commit",
      "detail": "Creates a conventional commit from currently staged changes. The conventional-commit skill:\n\n1. Inspects staged changes (git diff --cached).\n2. Classifies the change: feat, fix, refactor, docs, test, chore, perf, etc.\n3. Drafts a conventional commit message: type(scope): subject, followed by body and footer as needed.\n4. Checks for secrets before committing (security scan).\n5. Commits with the drafted message.\n\nFollows the Conventional Commits specification (type, optional scope, breaking change footer). The commit message is saved to the session temp dir and can be retrieved via getCommitMessage if you want to review before the actual commit.\n\nUse whenever you're ready to commit staged changes with a proper message.",
      "skill": "conventional-commit"
    },
    {
      "id": "stage-thread",
      "label": "Stage a thread",
      "description": "Stage git changes from current conversation thread",
      "detail": "Stages files that were changed during the current conversation thread. Scans the conversation for file edits/writes and stages exactly those files — not all modified files in the working tree.\n\nThis prevents accidentally staging unrelated changes (from other tools, manual edits, etc.). Use before /git-hub commit to ensure only the conversation's changes are committed."
    }
  ],
  "tools": [
    "loadSkill",
    "bash",
    "saveCommitMessage"
  ],
  "rules": [
    "security"
  ]
}

export default spec
