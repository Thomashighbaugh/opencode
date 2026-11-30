import { HubSubcommand } from "../../hub-data"
import s0 from "./config"
import s1 from "./edit"
import s2 from "./find"
import s3 from "./inspect"
import s4 from "./new"
import s5 from "./package"
import s6 from "./prompt"
import s7 from "./remove"
import s8 from "./sync"
import s9 from "./validate"

export const specs = [s0, s1, s2, s3, s4, s5, s6, s7, s8, s9]

export const subcommands: HubSubcommand[] = specs.map(s => ({
  label: s.label, description: s.description, reminder: s.reminder,
  skill: s.skill, agent: s.agent, command: s.command, inline: s.inline, phases: s.phases
}))
