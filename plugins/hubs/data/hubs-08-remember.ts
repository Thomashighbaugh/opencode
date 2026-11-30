import { HubDefinition } from "./hub-data"
import { subcommands } from "./hubs/hubs-08-remember"

const hub: HubDefinition = {
  name: "hubs-08-remember",
  description: "Phase 8. Capture, recall, ingest and learn knowledge; manage the context window",
  stateDir: "",
  subcommands,
}

export default hub
