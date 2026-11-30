import { HubSubcommand } from "../../hub-data"
import s0 from "./audit"
import s1 from "./debug"
import s2 from "./hygiene"
import s3 from "./review"
import s4 from "./test"

export const specs = [s0, s1, s2, s3, s4]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))
