# Sizes

Two sizes, default and compact, as CSS variables switched by data-size, plus a React provider and hooks.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/sizes
```

Prompt: Add the Compfolio Sizes component (@compfolio/sizes) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Control Heights

```tsx
export function ControlHeights() {
  return (
    <div className="flex items-end gap-6">
      {(["default", "compact"] as const).map((size) => (
        <SizeProvider key={size} size={size}>
          <div data-region={size} className="flex flex-col items-start gap-2">
            <code className="text-xs text-muted-foreground">{size}</code>
            <div
              className="flex items-center rounded border bg-muted px-(--px)"
              style={{ height: "var(--control)", fontSize: "var(--fs-body)" }}
            >
              {size} control
            </div>
          </div>
        </SizeProvider>
      ))}
    </div>
  )
}
```

## Agent rules

### Sizes

Status: personalised

Two sizes only: `default` and `compact`. `sizes.css` (hand-written) defines `--control`, `--px`, `--item-px`, `--gap`, `--icon` on `:root` and swaps them under `[data-size="compact"]`, only for fine pointers. On touch devices the default size always applies, matching typography.

API (`size-context.tsx`):
- `<SizeProvider size? defaultSize?>`: controlled with `size`, uncontrolled with `defaultSize`; with neither, it follows the parent provider's current size until its own `setSize` is called. Renders a `display: contents` div carrying `data-size`, so the CSS variables cascade to children.
- `useSize()`: `{ variant, control, px, itemPx, gap, icon, type }`. Numbers are the same values as the CSS variables, for JS-side math, except on touch (`pointer: coarse`): there CSS falls back to the default size while `useSize()` and `data-size` still report compact. `type` is the literal type-class map from `typeClasses`.
- `useSizeContext()`: `{ size, setSize }`. `setSize` does nothing when the provider is controlled.
- `useSizeAttr()`: `{ "data-size": "compact" }` in a compact region, `{}` otherwise. Spread it on portalled popups (before `{...props}`), which sit outside the provider's div. A popup portals to the page, where the default size already applies, so in the default size it stays unmarked and stock markup is unchanged.
- `resolveSize(prop, context)`: prop, then context, then `"default"`. Components with their own `size` prop use this.

Rules:
- One control height: every interactive control is `--control` tall (36 default, 28 compact). Never invent per-component heights.
- A row's vertical padding is derived, not a token: `(control - body line height) / 2` (8 default, 5 compact).
- Components emit `data-size` only when the size is explicit (a `size` prop) or resolved through `resolveSize` (Phase 4). Provider wrappers are the elements that carry `data-size="default"` without a `data-slot`, which is what resets a default region nested in a compact one; a shadcn part with `data-slot` never resets.
- Keep `sizeValues` in `size-context.tsx` and `sizes.css` in step; the test checks the CSS values.
