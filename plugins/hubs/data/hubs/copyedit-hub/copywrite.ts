import { HubSubcommandSpec } from "../../hub-data"

import { TOOLS_LOADSKILL_BASH } from "../shared-spec-fragments"
const spec: HubSubcommandSpec = {
  label: "copywrite",
  description: "Audit marketing copy — headlines, CTAs, tone, unsourced stats",
  reminder: "Copy and text slop audit.",
  skill: "antislop-copywriting",

  detailedDescription: `Audits and rewrites copy against the antislop copywriting rules: headlines, calls to action, tone, and markdown hygiene.

Checks:
- **Headlines and CTAs** — vague promises ("Get Started", "Learn More", "Unlock potential") replaced with what the product actually does.
- **Invented numbers** — any statistic without a real source, the most common and most damaging slop.
- **Testimonials** — fabricated names, roles, or avatars.
- **Tone** — buzzword density ("seamless", "cutting-edge", "next-generation"), adverb padding, business jargon ("circle back", "deep dive").
- **Em dashes** — banned in authored text; replaced with a comma, colon, or period.
- **Markdown hygiene** — stray headings, inconsistent list markers, broken emphasis.

For prose that already exists and only needs its AI tells removed, use \`humanize\`. This subcommand also judges whether the copy should exist at all: an unsourced stat section is deleted, not reworded.

Related: \`/verify-hub antislop-audit\` runs the full 40-rule UI and code sweep.`,

  tools: TOOLS_LOADSKILL_BASH,
  rules: ["antislop", "writing-style"],
  relatedSkills: ["humanizer", "antislop-audit"],
  examples: [
    { input: "/copyedit-hub copywrite src/pages/landing.tsx", approach: "Finds a three-column fake-stat block with no source, a 'Trusted by' logo bar with no logos, and five 'Learn More' CTAs. Deletes the stats, drops the bar, rewrites each CTA to the actual destination." },
  ],
  warnings: ["Deleting fabricated content is the correct fix. Do not replace an invented number with a different invented number."],
}

export default spec
