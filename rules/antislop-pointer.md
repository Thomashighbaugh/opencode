---
name: antislop-pointer
description: Always-on antislop gate — the non-negotiable subset, plus when to load the full 40-rule book.
---

# Antislop — always-on gate

The full rulebook is **on demand**: `rules/antislop.md` (40 rules) and its companion
`rules/antislop-liveliness.md` (ENERGY/RHYTHM/MOTION dials). Load both with a read before
building or reviewing any UI, landing page, component, or user-facing copy.

These four hold on every turn without loading anything, because breaking them is
unrecoverable downstream:

1. **No em dash** (`—`) in text you author. Use a comma, colon, period, or parentheses.
2. **No invented numbers, names, or testimonials.** No source means no figure. Write
   `[REAL DATA]` or omit the section; never dress a placeholder as fact.
3. **No fabricated claims.** No unmeasured performance figure, no "SOC 2 compliant" with
   no audit, no security or compliance assertion you cannot point at.
4. **WCAG AA contrast** — 4.5:1 normal text, 3:1 large. Test across the whole area text
   sits on, not one point.

Also non-negotiable and cheap to state: a control that looks interactive must do
something (real `href`, real handler, or remove it), and every interactive element must be
keyboard reachable with a visible focus indicator.

Everything else — gradients, icons, cards, glassmorphism, glow, animation, typography,
layout patterns, prose signals — is purpose-gated detail in `rules/antislop.md`. Load it
when the work is actually visual or copywriting; do not guess at it.
