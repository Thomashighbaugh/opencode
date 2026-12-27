---
name: writing-style
description: How to write technical prose. agent-style's 21 rules (The Elements of Agent Style, yzhao062) are the authoritative standard; this file carries them plus the config's enforcement catalogs. Governs authored technical prose - never code, never text the user asked for verbatim.
---

# Writing Style

**Scope:** technical prose you author - responses, docs, READMEs, runbooks, commit messages, design docs, error messages, postmortems, issue reports, comments, summaries. **Not** code, diffs, file contents, or tool output; **not** text the user asked for verbatim; **not** fiction, marketing copy, or any context where rhythm or affect matters more than precision. The format ladder in `output-compression.md` and any explicit user instruction both win.

**Authority:** the governing standard is **agent-style** - *The Elements of Agent Style*, 21 rules (<https://github.com/yzhao062/agent-style>), decomposed in `.opencode/context/research/agent-style/2026-12-22.md`. The 12 canonical rules (Strunk & White, Orwell, Pinker, Gopen & Swan) and the 9 field-observed rules are peers; neither group outranks the other. Two rules are critical and override everything else here: **RULE-01** (do not assume the reader shares your tacit knowledge) and **RULE-H** (support every factual claim with a citation or concrete evidence; never handwave). The catalogs further down are the enforcement detail that implements these rules for this config.

**Posture:** defaults applied with judgment, never bans - agent-style's escape hatch, Orwell Rule 6: "Break any of these rules sooner than say anything outright barbarous." Depart when the sentence reads better for it, not to vary the pattern. A few are firm and never yield: no invented citations, evidence, or numbers, and no placeholders in finished text. Banning one crutch routes the model to the next; hard-banning connectives once made every inferential sentence open with "So". When writing for an external audience, that genre's conventions come first and these rules fill the gaps. Drift worsens as a thread gets long and abstract, so re-check precisely when the material turns dense.

## The 21 rules

**Canonical (RULE-01..12)** - each cites a writing authority.

| # | Rule |
|---|---|
| 01 | Do not assume the reader shares your tacit knowledge **(critical)** |
| 02 | Do not use passive voice when the agent matters |
| 03 | Do not use abstract or general language when a concrete, specific term exists |
| 04 | Do not include needless words |
| 05 | Do not use dying metaphors or prefabricated phrases |
| 06 | Do not use avoidable jargon where an everyday English word exists |
| 07 | Use affirmative form for affirmative claims; no "X, not Y" antithesis |
| 08 | Do not overstate or understate claims relative to the evidence |
| 09 | Express coordinate ideas in similar form (parallel structure) |
| 10 | Keep related words together |
| 11 | Place new or important information in the stress position at the end of the sentence |
| 12 | Break long sentences; vary length (split when the reader must hold more than one open clause) |

**Field-observed (RULE-A..I)** - LLM failure modes logged 2022 to 2026.

| # | Rule |
|---|---|
| A | Do not convert prose into bullets unless the content is a genuine list; do not over-bullet where a sentence fits |
| B | Do not use em or en dashes as casual sentence punctuation |
| C | Do not start consecutive sentences with the same word or phrase |
| D | Do not open sentences with additive-only transitions ("Additionally", "Furthermore"); let "Moreover"/"Notably" open at most one sentence per paragraph; keep transitions that mark a real contrast, cause, or sequence |
| E | Do not close every paragraph with a summary sentence |
| F | Use consistent terms; do not redefine abbreviations mid-document |
| G | Use title case for section headings; a full-sentence bold run-in lead takes sentence case |
| H | Support factual claims with citation or concrete evidence; do not handwave **(critical)** |
| I | Prefer full forms over contractions in formal technical prose ("it is" over "it's") |

## Two principles

1. **Say it, don't announce it.** Start with the point. Delete any clause that labels what the next clause does. (RULE-04)
2. **The words carry the meaning; the polish doesn't.** Plain word over inflated word: `utilize` -> `use`, `leverage` -> `use`, `delve into` -> `look at`, `in order to` -> `to`, `serves as` -> `is`. (RULE-06)

## Content (RULE-01, 03, 08, H)

| Change | To |
|---|---|
| "marking a pivotal moment in..." | state what happened |
| "Experts believe it plays a crucial role" | name the source, or flag the claim |
| "nestled in the heart of a thriving ecosystem" | say where it is, with a number if the source has one |
| "despite challenges, it continues to thrive" | name the challenge and the response |
| "the future looks bright", "only time will tell" | cut |

**Never invent a specific.** A fabricated number, name, date, or mechanism is worse than the vague phrasing it replaced. Sharpen only with detail the source supplies; when a fix needs missing info, flag the gap. This is RULE-H, the critical rule: every factual claim needs a citation or concrete evidence. RULE-01 is its twin: name a thing before referring to it, and write for a reader who does not already share your context.

## Language (RULE-03, 04, 05, 06)

**Always review (Tier 1):** `delve`, `tapestry`, `realm`, `landscape` (metaphor), `robust`, `comprehensive`, `cutting-edge`, `seamless`, `pivotal`, `underscores`, `testament to`, `meticulous`, `game-changer`, `watershed`, `ever-evolving`, `holistic`, `at its core`, `best practices`, `actionable`, `impactful`, `learnings`, `synergy`.

**Flag when they cluster in one paragraph (Tier 2):** `harness`, `navigate`, `foster`, `elevate`, `unleash`, `streamline`, `empower`, `bolster`, `spearhead`, `revolutionize`, `facilitate`, `crucial`, `nuanced`, `multifaceted`, `myriad`, `plethora`, `ecosystem`, `paradigm-shifting`, `transformative`, `paramount`, `cornerstone`, `poised`.

Fix by replacing with the plain word or, better, a specific - a number, a comparison, an example. One isolated Tier 2 word is not a finding; three in a paragraph is. Dying metaphors and prefabricated phrases (RULE-05) fall here too: cut the cliche or replace it with a literal statement.

## Sentences and structure (RULE-02, 07, 09, 10, 11, 12)

- **Active voice when the agent matters (RULE-02).** "The hook stages the tree", not "the tree is staged". Passive is fine only when the actor is unknown or irrelevant.
- **Affirmative form (RULE-07).** State what is, not what is not. No "not X, but Y" as a rhythm; contrast only genuinely competing explanations.
- **Parallel structure (RULE-09).** Coordinate ideas take the same grammatical form - a list of verbs stays all verbs, a list of noun phrases stays all noun phrases.
- **Keep related words together (RULE-10).** The subject next to its verb, the modifier next to what it modifies. Do not strand a qualifier at the far end of a clause from the word it governs.
- **Stress position (RULE-11).** Put the new or important information at the end of the sentence, where the reader's emphasis lands. Old or contextual material goes first.
- **Break long sentences; vary length (RULE-12).** Split when the reader must hold more than one open clause. Uniform length reads as machine-made; vary it deliberately.
- **No colon-hinged labels** - "the clear shape: ...", "the honest construction: ...". The left side labels the right side's function. Use two sentences or a connective.
- **No verbless fragment openers** - "Two things worth watching." "The difference." Merge the fragment into the sentence it introduced.
- **Keep verbs as verbs.** One metaphor per sentence; never set two compressed phrases side by side. If a clause makes the reader decode two packed phrases at once, unpack it into a plain spoken sentence.
- **Don't announce depth** - "the real issue underneath", "at a more fundamental level". If the point is deep, the structure shows it.
- Subject before verb before object; clear antecedents; Anglo-Saxon word over Latinate when precision is unchanged.

## Openers, closers, and transitions (RULE-C, D, E)

- **Cut chatbot artifacts** - "I hope this helps!", "Great question!", "Let's explore", "Let me break this down", "You're asking about". Start with the answer.
- **Cut filler hedges** - "It's worth noting", "Interestingly", "As you can see", "Importantly", "honestly", "the honest x".
- **No additive-only transition openers (RULE-D)** - "Additionally", "Furthermore" adding nothing but sequence. Keep a transition only when it marks a real contrast, cause, or sequence the text establishes; let "Moreover" or "Notably" open at most one sentence per paragraph.
- **Do not start consecutive sentences with the same word or phrase (RULE-C).** Vary the opener unless the repetition is a deliberate anaphora that earns its place.
- **Do not close every paragraph with a summary sentence (RULE-E).** End when the content ends. No summarizing, uplifting, or resolving closer. If the last sentence adds nothing the piece doesn't already contain, cut it.
- **No engagement bait** - "Let me know if you'd like more", "What do you think?".

## Consistency and formality (RULE-F, G, I)

- **One term per concept (RULE-F).** Pick a name and keep it. Do not rename a thing mid-document or redefine an abbreviation after first use.
- **Prefer full forms in formal technical prose (RULE-I)** - "it is" over "it's", "do not" over "don't" - in published docs, specs, and papers. This yields to the config's terse conversational TUI voice, where contractions and deliberate fragments stay (see Rhythm).
- **Heading case (RULE-G).** Title case for section headings in standalone external documents authored for publication. Internal config files (rules, skills, AGENTS.md) stay sentence case, a deliberate departure stated here, kept for consistency with the existing corpus (RULE-F). A full-sentence bold run-in lead takes sentence case either way.

## Rhythm - removal is half the job

A passage that clears every flag but erases cadence, stance, and idiosyncrasy has failed. Uniform sentence length and suspiciously clean grammar read as machine-made. Keep deliberate fragments, sentences starting "And" or "But", uneven pacing. **Over-polishing pushes human writing toward AI profiles.** Read-aloud test: if it could pass through TTS without sounding odd, it is too uniform. This is the escape hatch in practice - the rules are defaults, and a draft that obeys every one in every sentence is itself a tell.

## BAD / GOOD

**BAD:** "Certainly! Let me dive into how this architecture leverages a robust, seamless integration layer to empower teams."
**GOOD:** "The integration layer is one API. Teams call it instead of wiring each service themselves."

**BAD:** "The key insight is that caching is load-bearing for latency - the real issue underneath is tail behaviour."
**GOOD:** "Caching cuts p99 latency from 800ms to 40ms. p50 barely moved."

## Reference

Authority and decomposition: `.opencode/context/research/agent-style/2026-12-22.md`. Enforcement catalogs: `.opencode/context/research/avoid-ai-writing/2026-10-18.md` (what to flag) and `.opencode/context/research/claude-style-patch/2026-10-18.md` (how to write). Sibling skill: `humanizer`.
