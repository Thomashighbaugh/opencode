import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-07-ship"

const hub: HubDefinition = {
  name: "hubs-07-ship",
  description: "Phase 7. Commit, open PRs, release and tidy git",
  stateDir: "",
  subcommands,
}

export default hub
