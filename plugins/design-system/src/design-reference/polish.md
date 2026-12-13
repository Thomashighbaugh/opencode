# polish: Remove generated tells, then finish the details

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

Fast, scoped, and behavior-preserving. The scope is the Scope block design_system prints: the project's uncommitted UI changes when there are any, otherwise the project's UI. Never ask the user which page to polish. If a fix turns into a rebuild, stop and hand it to design-system critique.

## Pass 1: squint at the rendered UI

Render it first: start the dev command from the Scope block and screenshot the pages in scope with the browse tools at desktop and mobile widths. If nothing runs, read the components and styles in scope. Slop is compositional, so line-by-line reading misses it. In order of how much each one gives away:

1. No focal point -> make the one thing the user came for dominate through size, weight, contrast, or isolation; demote the rest.
2. Flat hierarchy -> tiers from weight plus a four-step text color ramp, not size alone.
3. Monotone layout -> vary density by zone, group by proximity, differentiate cards by role.
4. Timid color -> one accent at about 10%, the rest structural neutrals.
5. Borders doing the work of space -> spacing and surface steps; lines only where separation needs one.

## Pass 2: scan the code in scope

- Tokens and color: generic names or inline hex -> semantic tokens; competing accents -> one; decorative gradients -> remove or give them a meaning; a hue per surface -> one hue, shifting lightness.
- Typography: a default face where a direction exists -> the chosen face; size-only tiers -> add weight and color; slack tracking on large headings -> tighten; updating numbers -> tabular-nums.
- Surfaces and depth: harsh solid 1px borders -> low-opacity rgba or a shadow; dramatic elevation jumps -> a few points of lightness; a different-colored sidebar -> canvas plus border; mixed depth strategies -> one; the same radius on nested parent and child -> concentric (outer = inner + padding).
- States and motion: missing hover, focus, active, or disabled states -> add them; transition: all -> named properties; ease-in or default easing -> custom ease-out under 300ms; no press feedback -> scale(0.97) on :active; animation on a keyboard-repeated action -> remove; hit areas under 44x44px -> extend.
- Spacing and structure: off-grid values -> snap to the base unit; unmotivated asymmetric padding -> symmetric; negative margins, escape-hatch calc(), or absolute positioning to dodge flow -> the clean layout.
- Reinvention: a <div onClick> acting as a button or link -> <button> or <a>; a hand-rolled dropdown, modal, or tooltip without keyboard, focus, and ARIA -> a headless primitive or the project's component; the same long class string on many elements -> a component or variant; hardcoded literals where tokens exist -> tokens. An inaccessible hand-rolled control is a bug; flag it even when it looks fine.

A wholly missing empty, loading, or error state is build work. Note it for critique instead of building it here.

## Static details

- Light-mode lift: 0 0 0 1px rgba(0,0,0,.06), 0 1px 2px -1px rgba(0,0,0,.06), 0 2px 4px rgba(0,0,0,.04). Dark mode: a single ring, 0 0 0 1px rgba(255,255,255,.08). Keep real borders for dividers and input outlines.
- Image outlines: 1px inset, rgba(0,0,0,0.1) in light mode or rgba(255,255,255,0.1) in dark mode, never a tinted near-black or near-white.
- Optical alignment: icon-side padding about text-side padding minus 2px; nudge play triangles about 2px right.
- text-wrap: balance on headings, text-wrap: pretty on body, -webkit-font-smoothing: antialiased on the root.

## Leave alone

- A bold or unusual choice that is clearly motivated. Distinctive is the goal.
- An intentional deviation with a reason, such as a heavier border on a focal card.
- Anything outside the Scope block, unless the user asks.
- Anything a linter or formatter owns.
- Choices DESIGN.md already records.

If you are unsure whether something is a tell or a decision, treat it as a decision and note it. Defaulting harder does not remove slop.

## Output

A markdown table grouped by category, with Before and After columns, one row per fix, citing file and property when it is not obvious. Pass 1 fixes come first. Close with one or two sentences, naming anything too structural for this pass.
