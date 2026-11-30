import { HubSubcommand } from "../../hub-data"
import s0 from "./capture"
import s1 from "./context"
import s2 from "./ingest"
import s3 from "./learn"
import s4 from "./recall"
import s5 from "./window"

export const specs = [s0, s1, s2, s3, s4, s5]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))
