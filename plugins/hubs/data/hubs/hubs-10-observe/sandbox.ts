import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "sandbox",
  "description": "Policy-based tool control — file, command, and network limits",
  "reminder": "Enforce sandbox tool execution policies.",
  "inline": true,
  "detailedDescription": "Sandbox enforcement for agent tool calls. Applies policies:\n\n- Tool control: allow/deny specific tools (e.g. no bash in production).\n- File protection: mark files as read-only or no-touch (e.g. don't modify .env, production config).\n- Network filtering: restrict network access (e.g. no external fetches in CI).\n- Rate limiting: cap tool calls per minute.\n\nThe sandbox is policy-driven — you define what's restricted, the sandbox enforces it. Use in CI, production environments, or when an agent might touch files it shouldn't.",
  "tools": [
    "bash"
  ],
  "rules": [
    "security"
  ],
  "relatedSkills": []
}

export default spec
