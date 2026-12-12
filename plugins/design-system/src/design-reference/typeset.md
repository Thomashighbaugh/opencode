# typeset: Type scale, weight, and text color

Adapted from interface-design by Damola Akinleye (MIT, see LICENSE-interface-design).

Type is the design, not a container for it. Reaching for the usual face (system UI, Inter) where a direction exists is a default. Choose a face that fits the stated feel and load the exact weights you reference.

## The scale is a ratio

Pick a ratio and step it rather than choosing sizes by feel: about 1.2 for dense or calm UI, 1.25 for most product UI, 1.333 for expressive surfaces. A 14px base at 1.25 gives caption 11, body 14, h4 16, h3 18, h2 22, h1 28, display 44+. Round to whole pixels and to the spacing grid. Sizes of 15, 16, and 17 are mush, not a scale.

## Weight and color before size

Build tiers from size, weight, and color together, never size alone. One 14px size can hold three tiers: value 600 primary, label 500 secondary, meta 400 muted. That separates more cleanly than two regular weights two points apart.

Worked example, a metric:

- Flat: Revenue and $48,200, both 14px regular gray, in three identical boxes.
- Decided: REVENUE 11px / 500 / muted / tracked, $48,200 28px / 600 / primary / tabular-nums as the hero, +12% 12px / 500 / success. Secondary metrics drop a tier.

## Four text colors

Primary, secondary, tertiary, muted: content, supporting text, metadata, disabled. Two levels is too flat.

## Details

- Tighten tracking as size grows (slightly negative on headings). Default tracking on a 32px heading reads as a document.
- Body line-height about 1.5.
- font-variant-numeric: tabular-nums on any number that updates: counters, prices, timers, table columns.
- text-wrap: balance on headings, text-wrap: pretty on body and captions.
- -webkit-font-smoothing: antialiased on the root.
- Minimum readable size for the surface; do not drop metadata below 11px.

## Check

Squint: headline, body, and label stay distinguishable without reading the words.
