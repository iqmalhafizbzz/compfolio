# Tokens

Status: stock

The colour, radius and z-index tokens every component is styled from. `primitives.css` pulls in Tailwind and sets `color-scheme`. `semantic.css` is generated from `token-values.ts` by `pnpm build:tokens`, so edit the values file and rebuild; never edit the CSS by hand.

Token names follow shadcn (`background`, `card`, `primary`, `ring`, ...) with extras for `surface-1` to `surface-8`, `hover`, `selected` and `overlay`. The values are Compfolio's own. Theme colours are `light-dark()` pairs, so `.light` and `.dark` on any element flip its subtree.

Components use only these semantic tokens, never raw palette steps. Brand colour lives on `primary` and `ring` (with a computed `primary-foreground`) and is set once in `:root`, not per theme.
