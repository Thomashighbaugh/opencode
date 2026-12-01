---
title: "LLM Wiki Operation Log"
type: concept
tags: [wiki, log, changelog]
created: 2026-07-04
updated: 2026-08-07
status: active
---

# LLM Wiki Operation Log

Chronological record of all wiki operations. Append-only.

## [2026-07-04] consume | OpenLoops (@hasna/loops)

- **Operation**: Ingested npm package documentation for `@hasna/loops` (OpenLoops)
- **Source**: npm registry API + GitHub README
- **Files created**:
  - `research/openloops.md` — full source summary with YAML frontmatter
- **Wiki infrastructure created**:
  - `wiki-schema.md` — schema definition
  - `index.md` — catalog of all wiki pages
  - `log.md` — this file
- **Cross-references**: None yet — first wiki page with proper frontmatter
- **Notes**: Existing context files lack YAML frontmatter; added what could be inferred from filenames and directory structure

## [2026-07-04] consume | opencode-dux

- **Operation**: Ingested npm package documentation for `opencode-dux`
- **Source**: npm registry API + GitHub README
- **Files created**:
  - `research/opencode-dux.md` — full source summary with YAML frontmatter
- **Index updated**: Added `opencode-dux` entry to research section
- **Cross-references**: None — standalone plugin documentation

## [2026-07-04] consume | Arcanum (@runecraft/*)

- **Operation**: Ingested monorepo documentation for Runecraft's Arcanum ecosystem
- **Source**: GitHub README + CONTRIBUTING guide + npm registry (spells, summon, runes)
- **Files created**:
  - `research/arcanum.md` — full ecosystem summary covering all 6 packages
- **Cross-references**: Related to OpenCode plugin ecosystem (opencode-dux, fractal-memory, deep-memory)

## [2026-07-04] consume | opencode-deep-memory (@bd7pil)

- **Operation**: Ingested npm package documentation for `@bd7pil/opencode-deep-memory`
- **Source**: GitHub README + npm registry
- **Files created**:
  - `research/opencode-deep-memory.md` — full source summary with V5.1 architecture
- **Cross-references**: Related to memory/context plugins (fractal-memory, runes, opencode-dux)

## [2026-07-05] consume | opencode-websearch-cited

- **Operation**: Ingested npm package documentation for `opencode-websearch-cited`
- **Source**: GitHub README + npm registry
- **Files created**:
  - `research/opencode-websearch-cited.md` — full source summary
- **Cross-references**: Related to OpenCode plugin ecosystem (opencode-dux, websearch ecosystem)

## [2026-07-05] consume | lit-search-cite

- **Operation**: Ingested npm package + GitHub README for `lit-search-cite`
- **Source**: npm registry API + GitHub README (Chinese, translated to English summary)
- **Files created**:
  - `research/lit-search-cite.md` — full source summary with YAML frontmatter, covering 10+ academic sources, journal ranking, PDF download, citation formatting, and cross-platform scripts
- **Index updated**: Added `lit-search-cite` entry to research section
- **Cross-references**: Related to academic research tooling; distinct from plugin-based sources consumed previously

## [2026-07-05] consume | opencode-manifold

- **Operation**: Ingested npm package + README for `opencode-manifold` (Open Manifold)
- **Source**: npm registry API + npm tarball README
- **Files created**:
  - `research/opencode-manifold.md` — full source summary covering plugin-driven state machine, 7 agents (Planner/Todo/Clerk/SeniorDev/JuniorDev/Debug/Manifold), three-tier template architecture, planning → implementation phase flow, and 6 subcommands
- **Key findings**:
  - Plugin-as-conductor (v2) — orchestration logic in TypeScript code, not agent prompts
  - Requires `opencode-codebase-index` plugin for semantic search
  - GPL 3+ license (not MIT like most other opencode plugins)
  - No public GitHub repo in npm metadata; published by "twine_network"
- **Index updated**: Added `opencode-manifold` entry to research section
- **Cross-references**: Orchestration plugin (similar to opencode-dux); persistent memory (related to opencode-deep-memory)

## [2026-07-07] consume | opencode-goal-plugin

- **Operation**: Ingested GitHub README + source code (`src/goal-plugin.js`) for `willytop8/OpenCode-goal-plugin`
- **Source**: GitHub README + source code
- **Files created**:
  - `research/opencode-goal-plugin.md` — full source summary with YAML frontmatter
- **Cross-references**: Goal/auto-continue pattern relevant to our orchestration modes (ralph, autopilot). State persistence + ledger reconstruction patterns relevant to our state management.
- **Notes**: 162-star plugin adding `/goal` command with auto-continue, multi-goal support, ordered (sisyphus) sequences, append-only lifecycle ledger, fail-closed persistence, compaction survival, prompt safety via XML tag injection prevention. Key patterns: marker-based completion, user-message preemption, no-progress/no-tool-call heuristics.

## [2026-07-07] consume | opencode-dispatcher

- **Operation**: Ingested GitHub README + docs (workflow, agents, configuration) for `louisemalvin/opencode-dispatcher`
- **Source**: GitHub README + docs/workflow.md + docs/agents.md + docs/configuration.md + opencode.jsonc
- **Files created**:
  - `research/opencode-dispatcher.md` — full source summary with YAML frontmatter
- **Cross-references**: Permission model patterns relevant to our own agent permission design
- **Notes**: 11-agent workflow pack with file-based task artifacts, deny-by-default permission model, docs-first routing, 6-state orchestrator state machine. Notable: escape hatch sealing pattern (edit: deny not subvertable through shell), rich handoff concept (10-field structured handoff materialized as file), agy integration for quota-split across models.

## [2026-07-07] consume | opencode-memoir

- **Operation**: Ingested GitHub README for `disafronov/opencode-memoir`
- **Source**: GitHub README
- **Files created**:
  - `research/opencode-memoir.md` — full source summary with YAML frontmatter
- **Cross-references**: None yet — first entry for this plugin
- **Notes**: Plugin registers memoir-mcp as dynamic MCP server via `uvx`. No manual CLI install needed. Git-versioned, taxonomy-structured memory for coding agents.

## [2026-07-05] consume | caveman

- **Operation**: Ingested GitHub README for `JuliusBrussee/caveman`
- **Source**: GitHub README (web fetch)
- **Files created**:
  - `research/caveman.md` — full source summary covering 6 compression levels, 7 commands, 5 agent benchmarks (avg 65% output reduction), 5-tool ecosystem, and sibling skills pack
- **Key findings**:
  - 84.1k ⭐, v1.9.1, MIT license
  - Works with 30+ agents (Claude Code, Codex, Gemini, OpenCode, Cursor, etc.)
  - Zero telemetry — no network calls after install
  - Ecosystem includes caveman-code (full agent), cavemem (memory), cavekit (build loop), cavegemma (fine-tuned weights)
  - Cited in March 2026 paper on brevity constraints improving accuracy
  - Sibling skills pack: grill-me, interface-kit, junior-to-senior, loop-factory
- **Index updated**: Added `caveman` entry to research section
- **Cross-references**: Referenced as dependency by opencode-manifold (uses Caveman for compressed communication); related to all token-compression tooling
2026-07-12 19:12:36 - Harvested OpenHands, Ponytail, Karpathy Guidelines into durable context

## [2026-07-29] migrate | docs → context/docs (wiki integration)

- **Operation**: Migrated all documentation files from `.opencode/docs/` (14 files) and `docs/shared/` (1 file) into `.opencode/context/docs/` with full wiki compliance
- **Source**: `.opencode/docs/` (14 files) + `docs/shared/agent-tiers.md`
- **Files created/migrated** (15 files):
  - `docs/AGENTS.md` — docs directory index stub
  - `docs/agents.md` — agent catalog reference (841 lines)
  - `docs/agent-tiers.md` — model tier assignments (176 lines)
  - `docs/commands.md` — command system reference (741 lines)
  - `docs/execution-modes.md` — ralph/autopilot/ultrawork modes (973 lines)
  - `docs/installation.md` — installation guide (406 lines)
  - `docs/model-configuration.md` — model config reference (565 lines)
  - `docs/new-agents.md` — research-backed agent creation (373 lines)
  - `docs/path-conventions.md` — file system conventions (434 lines)
  - `docs/plugin-system.md` — hooks/plugin architecture (871 lines)
  - `docs/routing.md` — hub routing model (214 lines)
  - `docs/skills.md` — skills catalog (1216 lines)
  - `docs/state-management.md` — state persistence (784 lines)
  - `docs/testing.md` — config integrity test suite (55 lines)
  - `docs/tools.md` — TypeScript tools reference (934 lines)
- **Operations performed on each file**:
  - Added YAML frontmatter (title, type: entity, tags, created/updated, status: active)
  - Rewrote internal cross-reference links: `](./xxx.md)` → `](../docs/xxx.md)`
- **Cross-references updated**:
  - `skills/readme-updater/SKILL.md` — `.opencode/docs/` → `.opencode/context/docs/`
  - `.opencode/CHANGELOG.md` — `.opencode/docs/` → `.opencode/context/docs/`
  - `.opencode/context/research/opencode-joc-overview/20260719_catalog-and-patterns.md` — `Files_To_Add/docs/` → `.opencode/context/docs/`
- **Index updated**: Added `docs/` section listing all migrated pages
- **Old source removed**: `.opencode/docs/` directory and `docs/shared/agent-tiers.md` deleted

## [2026-07-19] consume | opencode-joc-overview

- **Operation**: Ingested and analyzed `~/Data/Projects/Notes/Opencode_JOC/` directory
- **Source**: Directory containing 8 cloned skill/agent registries and reference materials
- **Files created**:
  - `research/opencode-joc-overview/20260719_catalog-and-patterns.md` — catalog of 9 pattern discoveries with cross-reference to existing hub subcommands
- **Key findings**:
  - 220 agents (awesome-copilot), 203 agents (wshobson), 94 plugins, 175 skills, 109 commands
  - 9 new hub subcommand patterns identified: lifecycle `/dev` hub, hooks system, scored audits, domain orchestrators, agent quality evaluation, agent testing methodology, plugin bundle management, agentic workflows, GitHub profile audit
  - addyosami/agent-skills provides 24 skills with 8 lifecycle commands
  - wshobson/agents has 16 multi-agent orchestrators + adapter framework for 6 harnesses
  - Files_To_Add/docs/new-agents.md has research-backed agent creation methodology with 8-test-type validation
- **Cross-references**: Links to existing `/project`, `/orchestrate`, `/harvest-context`, `/init-project` hub subcommands

## [2026-08-07] consume | recursive-self-improvement

- **Operation**: Ingested David R. Oliver's Medium article on building a self-improving agent with Claude Code
- **Source**: Medium article (via freedium mirror — `https://freedium-mirror.cfd/...`)
- **Files created**:
  - `research/recursive-self-improvement.md` — full source summary with YAML frontmatter
- **Key findings**:
  - Confidence-scored graduation mechanism: pattern keys `{strategy}:{context}`, start score 0, +1 per approval, −2 per rejection, graduate at ≥5, instant demotion on post-graduation rejection; 7 fix strategies with priority order
  - Results: 1,308 broken links over 4 batches → ~850 remaining; 0% → 95% autonomous fix rate; per-pattern trust, `learnings.json` persistence
  - Prevention layer: pre-commit hook requiring ≥2 inbound references to catch recurrence
  - Lessons: trust earned not configured; asymmetric rejection (−2) vs approval (+1); prevention beats repair; loop is the product
  - Future directions: trust decay (lastSeen), hierarchical trust transfer (80% variant rule → warm-start at score 3), rollback chains (git SHA), cross-domain transfer
  - 2026 landscape: MiniMax M2.7 (+30% after 100+ RL iterations), OpenAI Codex 5.3 (first self-creating model claim), Google AlphaEvolve (first improvement on Strassen 1969 matrix multiplication), Claude Code authored 70–90% of Anthropic's training code, Karpathy's autoresearch (630-line script)
  - Series roadmap: Part 2 (Auto MoC system), Part 3 (prompt that improves itself)
- **Cross-references**: [[short-leash-ai-method-okturtles]], [[opencode-dispatcher]], [[observational-memory-mastra]]

## [2026-08-07] web-research | agentic-self-improvement-2026

- **Operation**: Multi-source web research on agentic coding agent self-improvement methodologies and mechanisms (3 parallel searches + 2 parallel fetches)
- **Source**: datasciencedojo.com, arxiv.org (AgentTrust 2606.08539), curvelabs.org, claudepluginhub.com, mcpmarket.com, medium.com, zylos.ai, mindstudio.ai, borghei/claude-skills, alirezarezvani/claude-skills, weco.ai, ICLR 2026 workshop
- **Files created**:
  - `research/agentic-self-improvement-2026.md` — multi-source synthesis report with YAML frontmatter
- **Key findings**:
  - All 2026 RSI is bounded/supervised — agents rewrite prompts/tools/code around a fixed model; no self-weight modification
  - Convergent design principles: act→measure→adjust autonomy, trust earned not configured, separate evaluation from generation (hidden scores, corroboration guards), persist what worked, prevention before repair
  - AgentTrust v2: lexical threats → distilled deterministic rules (cheaper over time, judge rate 50%→44%); semantic threats → guarded RAG memory (smarter over time, 71%→80%); never hard-block benign actions; 0 benign hard-blocks across 45k actions
  - Autonomy taxonomies (Zylos): L2 = Claude Code tiered permission rules; March 2026 Auto Mode two-layer classifier (0.4% FPR/5.7% FNR), 3 consecutive denials → human escalation
  - Concrete systems: Weco AIDE2 (outer/inner loop, public+hidden scores, ~9/10 rewrites rejected), Karpathy AutoResearch (630-line, 700 experiments/2 days, 20 genuine speedups), Agent0 (adversarial task generator + solver, +18% math), SICA, AlphaEvolve (48-vs-49 matrix multiplication), OpenAI RSI Index (GPT-5.6 Sol +16.2), MiniMax M2.7
  - Learning stores: learnings.md with binary evals (7/10 subjective scoring fails), builder-validator chains, memory curation → promotion ladder (2–3× recurrences → MEMORY.md → user approval → CLAUDE.md enforced rule)
  - Guardrails: hard iteration caps, token budgets, circuit breakers, stopping conditions BEFORE loop starts; weak self-evaluation compounds
- **Cross-references**: [[recursive-self-improvement]], [[short-leash-ai-method-okturtles]], [[observational-memory-mastra]], [[opencode-dispatcher]]

## [2026-08-07] web-research | opencode-self-improvement-2026

- **Operation**: Multi-source web research on OpenCode self-improvement methodologies and mechanisms (3 parallel searches + 1 targeted fetch)
- **Source**: github.com (Svtter/opencode-self-improve, mittalsuraj18/opencode-auto-research, rajibmahata/opencode, Tah10n/opencode-harness, joshuadavidthomas/opencode-agent-memory, different-ai/agent-bank), skillsmp.com, gist.github.com, hindsight.vectorize.io, arxiv.org
- **Files created**:
  - `research/opencode-self-improvement-2026.md` — multi-source synthesis report with YAML frontmatter
- **Key findings**:
  - 6 distinct mechanisms identified: skill lifecycle loop (SkillForge/Curator/SkillInjector), benchmark-driven optimization (autoresearch), config/rules evolution (evolve skill), evidence-gated prompt engineering (agent-self-improvement workflow), memory blocks (Letta-style), guarded self-improvement harness (opencode-learning-guard)
  - Convergent principles: evidence-gating before promotion, queues separate capture from promotion, asymmetric removal (demotion cheaper than promotion), injection at system-prompt point, structural (not advisory) guardrails, measurement closes the loop, separation of concerns, manual-by-default autonomy-by-graduation
  - evolve v2 (twidxuga): capture → queue → lint → promote → measure pipeline; rule_id Reflexion feedback; demotion to queue for no-impact rules; public/private dual logs
  - rajibmahata workflow: gate failures logged inline to MEMORY.md → periodic Prompt Engineer review → prompt changes with rationale → measured recurrence; never bypasses quality gates; incremental edits only
  - Tah10n harness: `oc_learning_*` deny at root / ask only on improver agent; toolset narrowing (memory-read/write, skills-write, improver, none); persistence rules ban secrets/raw logs; audit-first cleanup
  - autoresearch plugin: MAD-based confidence, auto-compaction per iteration, git commit-on-keep/reset-on-discard, METRIC/ASI structured protocol
  - Context: this report complements [[agentic-self-improvement-2026]] (general RSI survey) — opencode-specific angle
- **Cross-references**: [[agentic-self-improvement-2026]], [[recursive-self-improvement]], [[short-leash-ai-method-okturtles]], [[opencode-dispatcher]], [[observational-memory-mastra]]

## [2026-08-07] consume | auto-moc-rsi

- **Operation**: Ingested a Medium article (via freedium mirror) as durable context — the Auto MoC system, Part 2 of the Recursive Self-Improvement series
- **Source**: medium.com/@davidroliver (freedium-mirror.cfd mirror) — "Claude Code & AI Agents: Three Levels of Recursive Self-Improvement"
- **Files created**:
  - `research/auto-moc-rsi.md` — source-summary with YAML frontmatter
- **Key findings**:
  - Three levels of RSI: L1 autonomy learning (when to act), L2 domain learning (what exists — auto-patch taxonomy config on ≥5-note evidence), L3 rule improvement (propose own code changes, human-gated)
  - auto-moc: 7-phase MOC generator for Obsidian; Phases 5 (taxonomy learning), 6 (5-dimension quality rubric), 7 (generative rule proposals)
  - Phase 7 is never auto-applied — human review always; min 5 runs history; audit log + regression detection
  - Key principle: escalating safeguards per level — scoring threshold (L1), evidence threshold (L2), human-in-loop (L3)
  - Complement: Part 1 ([[recursive-self-improvement]]) covers the link fixer / Level 1 autonomy learning
- **Cross-references**: [[recursive-self-improvement]], [[agentic-self-improvement-2026]], [[opencode-self-improvement-2026]], [[observational-memory-mastra]], [[opencode-dispatcher]]

## [2026-08-09] session-compact | Knowledge Graph + Self-Improvement Loop

- **Operation**: Compacted session `ses_02e087a55ffe6ukLpbPyqbtfo3` (Aug 7–9) into durable context after deliverable completion + commit/push
- **Files created**:
  - `sessions/2026-08-09-session-compact-knowledge-graph.md` — synthesis page: deliverables (graph-context skill, /project graph, self-improvement loop, /ideation improvements, insights/delegate/session-memory), decisions (graph beside vector store, skill node id convention, graph-title fallback, relatedSkills edges), validation (probe 8/10 vs 5/10), follow-ups
- **Also this session**: added `rules/hub-menu-rebuild.md` (TUI menu regeneration after hub subcommand changes — root cause of missing /project graph) + registered in opencode.jsonc instructions + AGENTS.md core rules
- **Cross-references**: [[vectorize-context]], [[graph-context]], [[self-improvement]], hub-menu-rebuild rule
- 2026-09-29 | consume | research/opencode-command-hooks/20260929_000000_reference-shanebishop1-opencode-command-hooks.md | Ingested github.com/shanebishop1/opencode-command-hooks (MIT) as the design reference for the local plugins/command-hooks port

## [2026-10-18] consume | AI-writing style references

- **Operation**: Ingested two external repositories as durable context via `/knowledge-hub consume`
- **Sources**:
  - `github.com/conorbronsdon/avoid-ai-writing` (MIT, skill v3.38.0) — AI-ism detector & rewrite catalog
  - `github.com/andrewroxby/claude-style-patch` (CC0) — positive prose style contract
- **Files created**:
  - `research/avoid-ai-writing/2026-10-18.md` — source-summary: modes, editing contract, P0/P1/P2 severity tiers, full word tiers (1A/1B/2/3/3-phrases), never-inject list, tone calibration, pattern catalog, context + voice profiles, tolerance matrix, detector category map
  - `research/claude-style-patch/2026-10-18.md` — source-summary: lodestar, sentences, colons, "say it don't announce it", stacked compression, structure, headers, endings, docs/comments/editing guidance, exemplar
- **References added**: `avoid-ai-writing`, `claude-style-patch` (both `hidden: true`) in `opencode.jsonc`
- **Key findings**:
  - Two complementary layers: avoid-ai-writing is a negative catalog (what to flag, 54-type deterministic detector); claude-style-patch is a positive style contract (how to write)
  - avoid-ai-writing: AI-ism patterns are signals not proof (detector FP >60% on non-native writers); Tier 1A frequency claim is inherited, not measured
  - Core overlap: colon-hinged sentences, verbless fragment openers, "not X but Y" antithesis, stacked compression, announcing vs. saying
  - Never-inject guardrails (fabricated perspective, manufactured stakes, invented specifics) are the rewrite-side failure mode
- **Cross-references**: [[context/research/avoid-ai-writing/2026-10-18]] ↔ [[context/research/claude-style-patch/2026-10-18]]

## [2026-10-18] consume | Premise Workshop (local skill)

- **Operation**: Ingested a local skill directory (`./premise-workshop/`) via `/knowledge-hub consume` and worked it into the Buchbinder premise pipeline
- **Source**: local `premise-workshop/` (SKILL.md + 4 references), authored for a Story Skills ecosystem
- **Files created**:
  - `research/premise-workshop/2026-10-18.md` — source-summary: the spark→premise pipeline, logline stress tests, three-level stakes, common premise failures, and the Buchbinder mapping
- **Adapted into Buchbinder**:
  - `skills/fiction/writing-techniques/premise-workshop/` (SKILL.md + `references/{what-if-generation,premise-tests,form-choice,title-and-comps}.md`) — external CLI/`story.md` references replaced with Buchbinder equivalents (`specification.md`, `manifest.md`, `track.json`, `namecraft`)
  - Wired into `/buchbinder ideation` (Premise dimension → workshop method) and `/buchbinder specify` (premise stress-test gains the logline tests, counter-premise, and three-level stakes)
- **Key findings**: the method's leverage is the logline stress test + counter-premise test ("could a reasonable person believe the antagonist's argument?") + three-level stakes that must be able to worsen by the midpoint
- **Cross-references**: [[context/research/premise-workshop/2026-10-18]]

## [2026-10-18] consume | Theme Craft + Worldbuilding (local skills)

- **Operation**: Ingested two local skill directories (`./theme-craft/`, `./worldbuilding/`) via `/knowledge-hub consume` and worked them into the Buchbinder ideation/manifest/specify/revision pipeline; the three dropped source dirs (premise-workshop, theme-craft, worldbuilding) were then removed from the repo root
- **Files created**:
  - `research/theme-craft/2026-10-18.md` — controlling idea (value + cause), counter-premise, lie/truth/ghost-wound, three arc types, antagonist design, motif plant-and-vary, theme audit
  - `research/worldbuilding/2026-10-18.md` — element types, economy/logistics/costs, maps and routes, calendars/seasons/moons, naming, and the Buchbinder mapping
- **Adapted into Buchbinder**:
  - `skills/fiction/writing-techniques/theme-craft/` (SKILL.md + 5 references) — wired into `/buchbinder manifest` (Thematic Statement → controlling idea + counter-premise), `/buchbinder ideation` (Theme dimension), `/buchbinder specify` (theme alignment), `character-depth` (arc-type/lie/truth/ghost-wound), `/buchbinder revise` + `/buchbinder review` (theme audit)
  - `skills/fiction/writing-techniques/worldbuilding/` (SKILL.md + 9 references) — wired into `/buchbinder ideation` (Setting dimension), `/buchbinder specify` (Level 4 Knowledge Map), `/buchbinder manifest` (Content Principles)
- **Key findings**: theme is dramatized through choices and consequences, never commentary; the counter-premise test ("could a reasonable person believe the antagonist's argument?") is the same idea as premise-workshop's; the world exists to pressure the characters and embody the counter-premise
- **Stripping**: all external workflow artifacts (Story CLI, `story.md`, `story-maintenance` conventions, `character-management`/`plot-structure`/`scene-craft`/`submission` refs) removed; storage remapped to `./book/knowledge/`, `./book/metadata/`, `namecraft`
- **Cross-references**: [[context/research/theme-craft/2026-10-18]] ↔ [[context/research/worldbuilding/2026-10-18]] ↔ [[context/research/premise-workshop/2026-10-18]]

## [2026-11-06] capture | OpenCode V2 extension surface + hubs V2 port plan

- **Operation**: Read OpenCode V2 (`branch v2` @ `4617210`, release `v2.2.6`, V1 baseline `v1.19.5` @ `810c0eb`) source and docs to replace assumed behavior with verified facts, then fixed the packaging decision for porting the hub menus to V2
- **Files created**:
  - `research/opencode-v2-api/2026-11-06.md` — entrypoint resolution, plugin/TUI/MCP APIs, built-in tool names (`bash`→`shell`, `task`→`subagent`, `loadSkill`→`skill`), DB filename rules for V1 vs V2, todo gating, OpenTUI versions per release
  - `frameworks/opencode-v2-hub-port.md` — one self-contained plugin directory (`index.ts` + `tui.tsx` + `mcp.ts` + vendored `data/`), three faces over one core, spec remap, staged gates, cutover
- **Key findings**: `llm-agents` exposes `opencode2` 2.2.0 (binary `opencode2`, coexist-by-name) alongside `opencode` 1.19.5 · local plugin entrypoints resolve `<dir>/index`, `<dir>/tui`, `<dir>/rpc` — the directory requirement is `mkdir` · MCP cannot host the picker: V2 TUI context exposes only `data.location.mcp.{server,resource}`, and elicitation is ACP-only · `ui.dialog.select` (with `search` and `actions`) plus `keymap.layer` slash commands is the only interactive selection surface · `client.session.prompt` submits a durable prompt from a TUI plugin · V1 and V2 share `~/.local/share/opencode` and can target the same `opencode.db`, and both run migrations on open → `OPENCODE_DB` is the isolation lever · V2 todos are gated by `experimental.todo`, schema `{content,status}`, derived from the latest `todowrite` message, no file · OpenTUI is 0.7.0 in 2.2.0 and 0.8.1 in 2.2.6, while the docs still say `>=0.6.6`
- **Decisions**: single self-contained plugin package with vendored specs/rules/skills (skill registration via `ctx.skill.transform`, no copy into `.opencode/skills/`); V1 remains the only daily runtime until the parity + picker matrix passes under an isolated DB; MCP is the optional external-client face, not the menu
- **Cross-references**: [[context/research/opencode-v2-api/2026-11-06]] ↔ [[context/frameworks/opencode-v2-hub-port]]

## [2026-11-08] plan | Local Token Optimizer feature-parity implementation

- **Operation**: Decomposed `alexgreensh/token-optimizer`'s OpenCode edition (`opencode/`, package `token-optimizer-opencode@1.2.2`) into implementable features, mapped each to local OpenCode 2 hooks, tools, and `~/.local/share/opencode/opencode.db` data, then wrote the approval plan
- **Files created**:
  - `frameworks/token-optimizer-local-implementation.md` — architecture, store schema, tool surface, hook wiring, Phases 0–8 with task-level acceptance criteria, parity traceability, test commands, risks
- **Scope**: parity with the OpenCode edition; optional bash-output compression, Context Intel Promotion, and live quality bar included; dashboard and search-result limiting excluded; MCP introspection, Memory Health, Attention Optimizer, JSONL tools, platform adapters, and packaging skipped
- **Key finding**: the local OpenCode DB already stores exact per-message tokens/cost and every tool call/result in `message`/`part`, so scoring, mode, checkpoints, and savings can be computed by read-only SQL plus pure functions instead of hook-only reconstruction
- **Status**: approved 2026-11-08; implementation in `plugins/token-optimizer/` (DB adapter, quality engine, checkpoints, continuity, pricing/savings, nudges, tools, optional compression/intel/TUI bar)
- **Verification**: `bun test plugins/token-optimizer` (16 pass), `bunx vitest run` (full suite green), fresh `opencode2` config load accepted the plugin path
- **Cross-references**: [[context/frameworks/token-optimizer-local-implementation]] ↔ [[context/research/opencode-v2-api/2026-11-06]]

## [2026-12-01] library | ingest | x.com/loops-graphs-what-each-layer-fixes-and-what-it-breaks-5dae99

- **Operation**: Loops, Graphs: What Each Layer Fixes and What It Breaks — revision 1
