# Aesthetic rule: decide, don't default

Applies to every design-system command and to the @designer and @frontend-design agents. It extends the core antislop rules (rules/antislop.md R-01 color, R-05 layout, R-06 typography, R-19 animation, R-20 visual identity, R-31 written reasons) for design work. It does not replace them.

## How the gate works

Each item under Never is a default, a choice nobody made. It fails when it ships without a written reason tied to this product. It passes when one of these holds:

1. The brief pins it (a named font, palette, era, or brand guide).
2. The project's DESIGN.md or existing design system already records it.
3. The platform expects it: SF Pro on native iOS, Roboto on native Android, system UI inside an OS-level utility.
4. A one-line reason in the per-component decision statement ties it to this person, task, and feel.

A ban list does not cure defaulting. Swapping Inter for the next most common "distinctive" font, or a purple gradient for a teal one, is the same default one step over. The test is whether the choice came from this product, not whether it is on a list.

## DS-1 Typography

Never, by default:
- Inter, Roboto, Arial, Helvetica, Open Sans, or a bare system-ui stack picked because it is safe.
- The replacement defaults: Space Grotesk, Poppins, Montserrat, DM Sans, Plus Jakarta Sans, reached for because they look less default.
- Monospace headings to signal "tech", or uppercase labels with wide tracking used as decoration.
- Hierarchy built from size alone.

Do:
- Choose the face from the product's world and write the reason: the face, why it fits the stated feel, and the weights that load.
- Pair a display face with a text face only where the surface has display moments. Operate surfaces often want one well-chosen text face with tabular figures and a strong weight range.
- Load exactly the weights you reference, set fallback metrics (size-adjust) so the swap does not shift layout, and subset when the surface allows.
- Build tiers from size, weight, and color together (design-reference/typeset.md).

## DS-2 Color

Never, by default:
- Purple, violet, or indigo gradients on a white background or on a near-black one.
- Blue to purple, blue to cyan, or purple to pink hero glows and radial orbs.
- Neon accents on black to say "tech", or a dark theme chosen only because the product is technical.
- Framework palette values (indigo-500, slate-900, the stock shadcn neutrals) shipped as the brand.
- One saturated accent smeared over buttons, icons, links, badges, and borders at once.

Do:
- Derive the palette from the product's color world (design-reference/shape.md): materials, light, and objects from the physical version of the space. Write where each core color comes from.
- Keep one hue family across surfaces and shift lightness for elevation. Use one accent at about 10% of the screen and map semantic colors (destructive, warning, success) explicitly.
- Name tokens for their role or their world (--ink, --surface-raised), never their value (--gray-700).
- Check contrast on every surface the text sits on (R-25).

## DS-3 Layout and components

Never, by default:
- The template page: hero, three feature cards, logo bar, testimonials, pricing in three columns, closing CTA.
- Grids of identical cards, everything centered, the same gap and density edge to edge.
- A component library's stock look shipped unmodified: default radius, default neutrals, default shadows.
- The same component shape for content that differs in role or weight.

Do:
- Derive structure from the content and the one task the screen exists for. Name the focal element and make it win (design-reference/layout.md).
- Vary density by zone and use proportions that state a relationship.
- Reuse the project's components and accessible primitives, then style them to the direction. Reuse is not sameness: a reused Button still carries this product's tokens.

## DS-4 Motion

Never, by default:
- Fade-up on every section, floating or bouncing ornaments, or scroll effects with no job.
- Animation on actions repeated many times a day (keyboard shortcuts, command palette).
- transition: all, ease-in curves, layout properties (width, height, margin) animated, or motion that ignores prefers-reduced-motion.

Do use motion for effects and micro-interactions that have a job:
- Feedback: press (scale 0.97 on active), hover, focus, toggles.
- Continuity: show where something came from (popovers scale from their trigger, items enter in a 30-80ms stagger).
- State change: loading to loaded, empty to filled, error to resolved.
- One or two signature moments per surface, tied to the product's character (two on long pages).

Write each animation's job in one line. Timing and easing follow design-reference/animate.md: mostly under 300ms, custom ease-out, transform and opacity only.

## DS-5 Context-specific character

Every component carries at least one decision you can trace to this product: a token name, the signature element, a data treatment, iconography relevant to the content, or copy in the product's voice.

- Name test: remove the product name. Can someone still tell what it is for?
- Swap test: swap the face for the usual one and the layout for a standard template. Wherever nothing would change, you defaulted.
- Mode: on Operate surfaces, character shows as precision and restraint: exact spacing, considered numbers, quiet surfaces with one signature detail. Restraint that was decided passes. Blandness that was defaulted fails.

## Delivery check

Before presenting UI work, scan what changed:

1. font-family values: each one is pinned, recorded, platform-expected, or has a written reason.
2. Gradients and hex values in the violet and indigo range (roughly hue 240 to 290): each one has a stated purpose.
3. transition declarations: none use all, none use ease-in.
4. Repeated identical class strings or card markup: extract a component, or vary it by role.
5. Token names: they describe a role or a world, not a value.

A finding fails delivery until it is fixed or given its one-line reason in the decision statement.
