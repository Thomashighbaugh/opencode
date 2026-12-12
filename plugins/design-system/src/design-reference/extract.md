# extract: Pull the system out of the code into DESIGN.md

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

## Find what repeats

Scan the UI for repeated spacing, radius, color, shadow, type, and component values. Group near-duplicates, such as 15px and 16px padding or #e5e7eb and #e4e4e7. Each cluster is either one token or an inconsistency to resolve.

## Promote by evidence

- A value used across components becomes a token named for its role or world (--ink, --surface-raised), not its value (--gray-700).
- A styled element repeated twice becomes a component or variant. Extract on the second real reuse, not the first.
- Controls get their own tokens (input background, border, focus), separate from surface tokens, so they can be tuned independently.
- Pick one depth strategy (borders only, subtle shadows, layered shadows, or surface shifts) and record it. Resolve mixed strategies instead of documenting them.
- One-offs stay inline. Not every value deserves a token.

## Record in DESIGN.md

Use the sections the design-system design-md template writes:

- Visual Direction: personality, foundation, depth strategy, signature.
- Tokens: spacing base and scale, text ramp, surfaces, border, accent, semantic colors, radius scale, type face, ratio and weights, motion.
- Patterns: each component used twice or more, with measured values, for example Button primary: 36px height, 12px 16px padding, 6px radius, 14px/500.
- Decisions: decision, rationale, date.

Two calibration points, not presets to copy:

| | Precision and density | Warmth and approachability |
|---|---|---|
| Fits | dashboards, admin, power tools | collaborative and consumer apps |
| Foundation | cool (slate) | warm (stone) |
| Depth | borders only, rgba(0,0,0,0.08) | subtle shadow, 0 1px 3px rgba(0,0,0,0.08) |
| Spacing | 4px base: 4, 8, 12, 16, 24, 32 | 4px base, generous: 8, 12, 16, 24, 32, 48 |
| Radius | 4, 6, 8px | 8, 12, 16px |
| Type | 11-18px, 14 base, mono for data | 13-24px, 16 base |
| Button | 32px high, 8px 12px padding, 4px radius, 13px/500 | 40px high, 12px 20px padding, 8px radius, 15px/500 |

## Hold to it afterwards

Once DESIGN.md defines values, later work stays on the grid, uses the recorded depth strategy, draws colors from the palette, and reuses recorded patterns. Drift from it is a critique finding.
