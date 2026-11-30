import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-02-research"

const hub: HubDefinition = {
  name: "hubs-02-research",
  description: "Phase 2. Investigate: web, evaluation, library docs, codebase, data",
  stateDir: "",
  subcommands,
}

export default hub
