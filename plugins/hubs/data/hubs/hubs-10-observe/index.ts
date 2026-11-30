import { HubSubcommand } from "../../hub-data"
import s0 from "./sandbox"
import s1 from "./status"
import s2 from "./tokens"

export const specs = [s0, s1, s2]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))
