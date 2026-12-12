# colorize: Color with a source and a job

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

## Color comes from somewhere

Walk into the physical version of the product's space: its materials, its light, its objects. The palette should come from that world, not be applied to it. Temperature is one axis; also ask quiet or loud, serious or playful, geometric or organic. A trading terminal and a meditation app are both "focused" in completely different ways.

## Distribution

- About 60/30/10: a dominant neutral surface, a secondary tone, about 10% accent.
- One accent used with intent. Gray builds structure; color communicates status, action, or identity. Unmotivated color is noise, and several accents dilute each other.
- Gradients and tints only when they mean something.

## Primitives and tokens

Every color maps to a small set of primitives: foreground, background (surfaces), border, brand, and semantic (destructive, warning, success). Bind to semantic tokens such as bg-card or text-muted-foreground, never raw literals such as bg-white, #fff, or border-gray-200; literals break theming and dark mode.

## Surfaces

- One hue across surfaces, shifting only lightness. A different hue per surface fragments the space.
- Elevation steps are a few points of lightness each (dark mode: base, +7%, +9%, +12%). Light mode stays light and adds shadow instead.
- Dropdowns and popovers sit one level above their parent surface.
- The sidebar uses the canvas color plus a subtle border, not a separate "sidebar world".
- Inputs are slightly darker than their surroundings, because they are inset.
- Borders are low-opacity rgba: dark mode around rgba(255,255,255,0.06) to rgba(255,255,255,0.12), light mode slightly higher. Build a progression: standard, soft, emphasis, focus ring.

## Dark mode

Shadows barely read, so lean on borders. Desaturate semantic colors slightly. Keep the same hierarchy with inverted values.

## Mode

These rules are restraint-first, tuned for Operate surfaces. On Persuade and Experience, a saturated or multi-color world the brief commits to is a decision, not a defect.
