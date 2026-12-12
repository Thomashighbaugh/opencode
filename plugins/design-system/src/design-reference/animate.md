# animate: Motion that is felt, not watched

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

## Should it move at all

- Actions repeated many times a day (keyboard shortcuts, command palette): no animation. It makes them feel slow.
- Occasional surfaces (modals, drawers, toasts): standard animation.
- Rare or first-run moments: room for delight.

## Timing

Most UI motion stays under 300ms: press feedback 100-160ms, tooltips and popovers 125-200ms, dropdowns 150-250ms. Modals and drawers may run 200-500ms. A 180ms dropdown feels more responsive than a 400ms one.

## Easing

- Entering and interactive motion: a custom ease-out, cubic-bezier(0.23, 1, 0.32, 1). Built-in curves are too weak.
- Movement across the screen: ease-in-out, cubic-bezier(0.77, 0, 0.175, 1).
- Never ease-in for UI. It delays the first frame, which is the one the user is watching.

## Rules

- Press feedback: transform: scale(0.97) on :active, never below 0.95.
- Nothing appears from nothing: start at scale(0.95) with opacity: 0, never scale(0).
- Popovers scale from their trigger (transform-origin at the trigger). Modals stay centered.
- Animate only transform and opacity. Width, height, margin, and padding trigger layout and drop frames. Never transition: all; name the properties.
- Stagger entrances 30-80ms per item. Exits are faster and quieter than entrances.
- Respect prefers-reduced-motion: keep opacity and color transitions, drop movement.
