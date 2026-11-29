import { tool } from "@opencode-ai/plugin"

export default tool({
  description: "Fixture tool for project resolution tests.",
  args: {},
  async execute() {
    return "ok"
  },
})
