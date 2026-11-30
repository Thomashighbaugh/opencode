import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-01-assets"

const hub: HubDefinition = {
  name: "hubs-01-assets",
  description: "Phase 1. Author and maintain skills, agents, rules, tools and commands",
  stateDir: "",
  subcommands,
}

export default hub
