import { HubSubcommand } from "../../hub-data"
import s0 from "./architecture"
import s1 from "./implement"
import s2 from "./optimize"
import s3 from "./refactor"

export const specs = [s0, s1, s2, s3]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))
