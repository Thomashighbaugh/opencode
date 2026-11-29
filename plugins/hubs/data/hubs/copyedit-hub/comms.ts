import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "comms",
  description: "Draft emails, team messages, and meeting agendas for developers",
  reminder: "Draft professional communication.",
  skill: "professional-communication",

  detailedDescription: `Drafts messages a developer actually has to send, using the professional-communication skill:

- **Email** — subject line, one-paragraph ask, context, deadline, sign-off. Written conclusion-first so the reader knows what is wanted before the second sentence.
- **Team chat** — short, specific, one topic per message; no "quick question" preamble.
- **Meeting agendas** — decision to be made, items, time boxes, who decides.
- **Audience adaptation** — the same content for an engineer (mechanism, trade-offs) and for a non-technical stakeholder (impact, cost, timeline), without condescending to either.

It writes in plain language and keeps the reader's need to act in view. It does not invent commitments, dates, or approvals you did not state; a missing detail is marked rather than guessed.

Use when you owe someone a message and want it clear on the first read.`,

  tools: TOOLS_LOADSKILL_BASH,
  rules: ["writing-style"],
  relatedSkills: ["crafting-effective-readmes", "humanizer"],
  examples: [
    { input: "/copyedit-hub comms email the team about a delayed release", approach: "Subject names the delay and the new date; first line states the new date and the reason in one sentence; then impact, what is unaffected, and the one action needed." },
  ],
}

export default spec
