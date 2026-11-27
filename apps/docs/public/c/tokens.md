# Tokens

Tailwind primitives plus shadcn-named semantic colour, radius and z-index tokens, with brand on primary and ring.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/tokens
```

Prompt: Add the Compfolio Tokens component (@compfolio/tokens) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Swatches

```tsx
export function Swatches() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {names.map((name) => (
        <div key={name} className="flex flex-col gap-1.5">
          <div className="h-12 rounded-md border" style={{ background: `var(--${name})` }} />
          <code className="text-xs text-muted-foreground">{name}</code>
        </div>
      ))}
    </div>
  )
}
```

## Surface Ladder

```tsx
export function SurfaceLadder() {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-surface-1 p-3">
      <div className="bg-surface-1 rounded-md p-2 text-xs">bg-surface-1</div>
      <div className="bg-surface-2 rounded-md p-2 text-xs">bg-surface-2</div>
      <div className="bg-surface-3 rounded-md p-2 text-xs">bg-surface-3</div>
      <div className="bg-surface-4 rounded-md p-2 text-xs">bg-surface-4</div>
      <div className="bg-surface-5 rounded-md p-2 text-xs">bg-surface-5</div>
      <div className="bg-surface-6 rounded-md p-2 text-xs">bg-surface-6</div>
      <div className="bg-surface-7 rounded-md p-2 text-xs">bg-surface-7</div>
      <div className="bg-surface-8 rounded-md p-2 text-xs">bg-surface-8</div>
    </div>
  )
}
```

## Agent rules

### Tokens

Status: stock

The colour, radius and z-index tokens every component is styled from. `primitives.css` pulls in Tailwind and sets `color-scheme`. `semantic.css` is generated from `token-values.ts` by `pnpm build:tokens`, so edit the values file and rebuild; never edit the CSS by hand.

Token names follow shadcn (`background`, `card`, `primary`, `ring`, ...) with extras for `surface-1` to `surface-8`, `hover`, `selected` and `overlay`. The values are Compfolio's own. Theme colours are `light-dark()` pairs, so `.light` and `.dark` on any element flip its subtree.

Components use only these semantic tokens, never raw palette steps. Brand colour lives on `primary` and `ring` (with a computed `primary-foreground`) and is set once in `:root`, not per theme.

Other tokens: `radius` with derived `radius-sm` to `radius-4xl`; z-index `z-sticky` 30, `z-overlay` 40, `z-modal` 50, `z-popover` 60, `z-tooltip` 70. Use these instead of numeric `z-*` values so stacking order stays in one place.

Rules:
- Never use a raw palette colour or an arbitrary value in a component; pick a semantic token, or add one here with a reason.
- Do not declare the brand colour inside a light or dark subtree; it is set on `:root` only, and shades are mixed from it with `color-mix(in oklab, ...)`.
- `style.css` fills shadcn's `cn-*` hook classes from these tokens; `style-report.md` lists what Phase 4 must still convert.
