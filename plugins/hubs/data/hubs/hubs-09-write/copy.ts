import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "copy",
  "description": "Write or review copy: marketing audit, humanize text, or team communications",
  "reminder": "Pick a copy mode.",
  "inline": true,
  "detailedDescription": "Write or review copy: marketing audit, humanize text, or team communications\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- marketing: Audit marketing copy — headlines, CTAs, tone, unsourced stats\n- humanize: Strip AI tells from existing text so it reads human-written\n- comms: Draft emails, team messages, and meeting agendas for developers",
  "modes": [
    {
      "id": "marketing",
      "label": "Marketing audit",
      "description": "Audit marketing copy — headlines, CTAs, tone, unsourced stats",
      "detail": "Audits and rewrites copy against the antislop copywriting rules: headlines, calls to action, tone, and markdown hygiene.\n\nChecks:\n- **Headlines and CTAs** — vague promises (\"Get Started\", \"Learn More\", \"Unlock potential\") replaced with what the product actually does.\n- **Invented numbers** — any statistic without a real source, the most common and most damaging slop.\n- **Testimonials** — fabricated names, roles, or avatars.\n- **Tone** — buzzword density (\"seamless\", \"cutting-edge\", \"next-generation\"), adverb padding, business jargon (\"circle back\", \"deep dive\").\n- **Em dashes** — banned in authored text; replaced with a comma, colon, or period.\n- **Markdown hygiene** — stray headings, inconsistent list markers, broken emphasis.\n\nFor prose that already exists and only needs its AI tells removed, use `humanize`. This subcommand also judges whether the copy should exist at all: an unsourced stat section is deleted, not reworded.\n\nRelated: `/verify-hub antislop-audit` runs the full 40-rule UI and code sweep.",
      "skill": "antislop-copywriting"
    },
    {
      "id": "humanize",
      "label": "Humanize",
      "description": "Strip AI tells from existing text so it reads human-written",
      "detail": "Rewrites text that reads machine-made so it reads human-written, using the humanizer skill. Built on Wikipedia's \"Signs of AI writing\" catalogue, it finds and removes:\n\n- Throat-clearing openers and meta-commentary (\"Here's the thing\", \"Let me walk you through\").\n- Binary contrasts and negative listings (\"Not X, but Y\", \"It isn't A. It's B.\").\n- Dramatic fragmentation and one-line punch paragraphs.\n- Inflated vocabulary (delve, tapestry, robust, seamless, pivotal) and clustered intensifiers.\n- Narrator-from-a-distance voice, false agency, and passive constructions that hide the actor.\n- Uniform sentence rhythm that survives every rule above.\n\nIt removes; it does not restructure your argument or invent specifics. If a claim needs a number the source does not supply, it flags the gap rather than filling it.\n\nUse on a draft that has already been generated, or on any prose that reads generic. For copy and UI text specifically, use `copywrite`.",
      "skill": "humanizer"
    },
    {
      "id": "comms",
      "label": "Communications",
      "description": "Draft emails, team messages, and meeting agendas for developers",
      "detail": "Drafts messages a developer actually has to send, using the professional-communication skill:\n\n- **Email** — subject line, one-paragraph ask, context, deadline, sign-off. Written conclusion-first so the reader knows what is wanted before the second sentence.\n- **Team chat** — short, specific, one topic per message; no \"quick question\" preamble.\n- **Meeting agendas** — decision to be made, items, time boxes, who decides.\n- **Audience adaptation** — the same content for an engineer (mechanism, trade-offs) and for a non-technical stakeholder (impact, cost, timeline), without condescending to either.\n\nIt writes in plain language and keeps the reader's need to act in view. It does not invent commitments, dates, or approvals you did not state; a missing detail is marked rather than guessed.\n\nUse when you owe someone a message and want it clear on the first read.",
      "skill": "professional-communication"
    }
  ],
  "tools": [
    "loadSkill",
    "bash"
  ],
  "rules": [
    "antislop",
    "writing-style"
  ],
  "relatedSkills": [
    "humanizer",
    "antislop-audit",
    "antislop-copywriting",
    "crafting-effective-readmes"
  ],
  "warnings": [
    "Deleting fabricated content is the correct fix. Do not replace an invented number with a different invented number.",
    "Rewrites prose, not code or config. Review the diff on anything published."
  ]
}

export default spec
