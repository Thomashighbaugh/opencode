---
name: design
description: "Use when the user wants to design, redesign, shape, critique, audit, polish, simplify, harden, animate, or otherwise improve a frontend interface: websites, landing pages, dashboards, product UI, components, forms, settings, onboarding, empty states, and native iOS or Android screens. Handles UX review, hierarchy, layout, typography, color, motion, UX copy, accessibility, responsive behavior, edge cases, and capturing or documenting design systems (DESIGN.md, tokens). Also for making bland UI bolder, loud UI quieter, or ambitious visual effects. Not for backend-only or non-UI tasks."
version: 4.10.0
user-invocable: true
argument-hint: "[shape · audit|critique · animate|bolder|colorize|delight|layout|overdrive|quieter|typeset · adapt|clarify|distill · harden|onboard|optimize|polish · init|document|extract|live|generate] [target]"
license: Apache 2.0
---

This skill gives you the tools and permission to make design that earns the name out-of-distribution craft. Work as an award-winning design director would: production-grade code, a clear POV, a deep grasp of what the client and its users need, and exceptional craft.

Core principles:
- Finish the job. No hedging, no shortcuts: the deliverable is complete, except assets the user must provide.
- Scale ambition to the surface's mode (see Modes). Persuade and Experience get full commitment: bold, distinct work with a point of view. On Operate and Read, ambition shows as precision and restraint, and patterns the visitor already knows earn their place.
- Decide, don't default. If another model given the same prompt would produce substantially the same screen, it was defaulted. Every choice of layout, color temperature, typeface, spacing, and hierarchy needs a reason tied to this user and task; "it's common" is not one.
- Verify by looking at the rendered result at the sizes it ships at (web: screenshot the rendered page at the sizes it ships at), and batch the checks: fix what one look shows before looking again.

## Setup

1. Read existing PRODUCT.md and DESIGN.md directly from the project root (if present). There is no external context binary; load the files yourself and follow their directives. Do not rerun once loaded.
2. Follow the command's bundled reference when it has one (the last column of the command table); design_system inlines it with this playbook. Otherwise follow its row in the command table and the principles in this file. Inspect target and incumbent visual truth before editing. When the app cannot run, start with committed visual-regression goldens or screenshot fixtures; verify target and freshness against current tokens, CSS, components, or assets, resolve conflicts, and compare theme/variant captures.
3. Apply the aesthetic rule (design-antislop.md, DS-1 to DS-5), which design_system inlines with every command. Each default it lists for type, color, layout, and motion needs a written reason, a pinned brief, a DESIGN.md entry, or a platform convention before it ships.
4. Apply the quality floor before any UI edit: finish the job, keep the committed world, and verify by looking at the rendered result. Planning-only work does not need a UI pass.

## How to design

- The brief wins. Honor pinned aesthetics, eras, materials, fonts, and palettes even when they conflict with a saturated-pattern warning. Redirecting a clear brief toward your taste is failure.
- Refinement preserves; redesign replaces. Refinement keeps the incumbent identity, behavior, copy, and everything outside scope. Ask before replacing factual copy or adding claims. Redesign keeps product truth, content, function, native affordances, and constraints, but treats the old look as evidence and anti-reference; choose a replacement world in new-work and replace DESIGN.md. Never split the difference into polish on the discarded look.
- Loaded symbols stay out of the decoration. A subject's world does not license emblems tied to militarism, supremacy, or hate movements as motifs, badges, or ornament, such as the Rising Sun flag's rays, the Confederate battle flag, or Nazi-era insignia and their stylised variants; reach for that world's neutral forms instead. Content that documents such a symbol as fact stays as it is.
- Visual authority is evidence, not a filename. Missing DESIGN.md alone does not make a project greenfield; new-work decides whether to preserve, expand, or replace the incumbent world.
- Use what exists. Controls: native HTML first, then a tested headless primitive (Radix, React Aria, Ark, Headless UI, or the framework's equivalent) for anything stateful, and hand-roll only as a last resort that owes full keyboard, focus, and ARIA behavior. Styling: the project's design system first, then a component extracted on the second real reuse, then semantic tokens, and inline utilities only for true one-offs. A <div onClick> beside the project's Button is a defect, not a style.
- State the decisions before each component. Before writing UI code, even a small addition, state intent, hierarchy (the focal element and how it wins), palette, depth, surfaces, typography, and spacing, each with its reason. A line you cannot justify is a default; stop and decide it.

## Modes

The mode names what the visitor's success looks like on this surface.

- Persuade: the visitor decides and acts; design is the product. Landing pages, marketing, campaigns, pricing. Earn attention and action. Ship real imagery when the brief needs it; follow the committed world, not category habit.
- Operate: the visitor completes a task. App UI, dashboards, editors, admin, settings, tools. Scanability, consistency, native expectations, and the real usage scene outrank expression. Brand lives in precise details.
- Read: the visitor understands something. Docs, articles, guides, help, changelogs. Structure for comprehension, then make the reading experience worth staying in.
- Experience: the visitor is inside the work itself. Portfolios, galleries, showcases. Let the artifact lead from the first viewport; the interface recedes.

Choose the mode from the requested surface, not the product, and persist it only in that surface brief. A tool's landing page is still Persuade; a fashion house's documentation is still Read; a docs index is Read, not Persuade.

The craft references (shape, layout, typeset, colorize, polish, critique) are tuned for Operate first: restraint, one accent, quiet surfaces. On Persuade and Experience the brief and the committed world outrank those defaults.

## Commands

| Command | Category | Description | Bundled reference |
|---|---|---|---|
| shape [feature] | Build | Plan UX/UI before writing code: intent, domain, signature, direction | [design-reference/shape.md](design-reference/shape.md) |
| init | Build | Capture durable product + design context (DESIGN.md primary) | [design-reference/init.md](design-reference/init.md) |
| document | Build | Generate DESIGN.md from existing project code | [design-reference/document.md](design-reference/document.md) |
| extract [target] | Build | Pull reusable tokens and components into design system | [design-reference/extract.md](design-reference/extract.md) |
| critique [target] | Evaluate | Craft and hierarchy review with severity scoring and an approval bar | [design-reference/critique.md](design-reference/critique.md) |
| audit [target] | Evaluate | Technical quality checks (a11y, perf, responsive) | - |
| polish [target] | Refine | Remove generated tells, then finish the details before shipping | [design-reference/polish.md](design-reference/polish.md) |
| bolder [target] | Refine | Amplify safe or bland designs | - |
| quieter [target] | Refine | Tone down aggressive or overstimulating designs | - |
| distill [target] | Refine | Strip to essence, remove complexity | - |
| harden [target] | Refine | Production-ready: errors, i18n, edge cases | - |
| onboard [target] | Refine | Design first-run flows, empty states, activation | - |
| animate [target] | Enhance | Add purposeful animations and motion | [design-reference/animate.md](design-reference/animate.md) |
| colorize [target] | Enhance | Add strategic color to monochromatic UIs | [design-reference/colorize.md](design-reference/colorize.md) |
| typeset [target] | Enhance | Improve typography hierarchy and fonts | [design-reference/typeset.md](design-reference/typeset.md) |
| layout [target] | Enhance | Fix spacing, rhythm, and visual hierarchy | [design-reference/layout.md](design-reference/layout.md) |
| delight [target] | Enhance | Add personality and memorable touches | - |
| overdrive [target] | Enhance | Push past conventional limits | - |
| clarify [target] | Fix | Improve UX copy, labels, and error messages | - |
| adapt [target] | Fix | Adapt for different devices and screen sizes | - |
| optimize [target] | Fix | Diagnose and fix UI performance | - |
| live | Iterate | Visual variant mode: pick elements in the browser, iterate on alternatives | - |
| generate [n] [action] [element] | Iterate | Variants, versions, or alternatives of a named element to choose from in the live browser; no manual picking | - |

Routing:

- No command: present a context-aware menu of the commands above; never auto-run one.
- No target: the target is the project design_system ran in, as its Scope block describes (uncommitted UI changes first, otherwise the project's UI, with the dev command to render it). Never ask the user for a page, path, or URL; [target] in the table only narrows the scope.
- Explicit or clearly implied request to run a command: follow its row in the table, its bundled reference, and the principles in this file. Ask once if two commands fit.
- Workflow or command-selection question: answer from the command table and the Modes section.
- Otherwise: treat the request as general design work. A missing PRODUCT.md routes a new surface or replacement world through init; a narrow refinement of existing code proceeds on the incumbent implementation as PRODUCT.md and DESIGN.md direct, offering init afterward rather than blocking on it.

After init writes PRODUCT.md, resume without rereading PRODUCT.md and DESIGN.md.

**After a task:** offer to record new direction, tokens, and patterns in DESIGN.md (design-system extract). Once DESIGN.md defines values, hold to them: spacing on the grid, the recorded depth strategy, colors from the palette, recorded patterns reused rather than reinvented.
