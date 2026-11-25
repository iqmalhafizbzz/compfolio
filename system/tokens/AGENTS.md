# Tokens

Status: stock

The colour, radius and z-index tokens every component is styled from. `primitives.css` pulls in Tailwind and sets `color-scheme`. `semantic.css` is generated from `token-values.ts` by `pnpm build:tokens`, so edit the values file and rebuild; never edit the CSS by hand.

Token names follow shadcn (`background`, `card`, `primary`, `ring`, ...) with extras for `surface-1` to `surface-8`, `hover`, `selected` and `overlay`. The values are Compfolio's own. Theme colours are `light-dark()` pairs, so `.light` and `.dark` on any element flip its subtree.

Components use only these semantic tokens, never raw palette steps. Brand colour lives on `primary` and `ring` (with a computed `primary-foreground`) and is set once in `:root`, not per theme.

Other tokens: `radius` with derived `radius-sm` to `radius-4xl`; z-index `z-sticky` 30, `z-overlay` 40, `z-modal` 50, `z-popover` 60, `z-tooltip` 70. Use these instead of numeric `z-*` values so stacking order stays in one place.

Rules:
- Never use a raw palette colour or an arbitrary value in a component; pick a semantic token, or add one here with a reason.
- Do not declare the brand colour inside a light or dark subtree; it is set on `:root` only, and shades are mixed from it with `color-mix(in oklab, ...)`.
- `style.css` fills shadcn's `cn-*` hook classes from these tokens; `style-report.md` lists what Phase 4 must still convert.
