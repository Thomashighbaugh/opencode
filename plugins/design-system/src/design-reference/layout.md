# layout: Hierarchy, density, rhythm, and proportion

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

Flatness is the default: every element the same size, weight, and spacing, so nothing leads and the eye has nowhere to go. Layout work makes the hierarchy unmistakable.

## One focal point per view

Name the one thing the user came to do on this view, then make it win through size, contrast, position, or the space around it. Demote everything else on purpose: ghost the secondary actions, mute the metadata. Promotion without demotion is not hierarchy.

## Density is a number

Decide density up front and repeat the same values everywhere. 12-16px panel padding reads as a workbench; 24px on the same card reads as a brochure. Neither is right in general. Holding one deliberately is.

## Rhythm

Do not space everything equally. Group related items tightly, then put real air between groups; let dense control zones give way to open content. Same card size, same gap, same density edge to edge is the grid-of-identical-boxes tell. Differentiate cards by their content and role.

## Proportions state relationships

A 280px sidebar beside full-width content says navigation serves content; 360px says they are peers. If you cannot say what a width declares, choose again. Consider content width; full-bleed text is rarely a decision.

## Space before lines

Separate with whitespace and tonal shifts before borders and dividers. Keep a line only where separation needs one. The most refined interfaces are mostly invisible structure.

## Spacing system

- One base unit (4 or 8px), multiples only. Off-grid values such as 17px or 23px are a tell.
- Scale by context: micro (icon gaps), component (inside buttons and cards), section (between groups), major (between areas).
- Symmetric padding unless the content demands otherwise.
- Nested radii are concentric: outer radius = inner radius + padding. The same radius on parent and child is the most common reason UI feels off.
- Hit areas 44x44px (40 minimum). Extend a smaller visible control with a pseudo-element; never let hit areas overlap.

## Structural hacks to remove

Negative margins undoing parent padding, escape-hatch calc(), and absolute positioning used to dodge layout flow. The clean layout is simpler than the hack.

## Check

Squint at the rendered view: the focal element still leads and section breaks stay perceptible, with nothing jumping out.
