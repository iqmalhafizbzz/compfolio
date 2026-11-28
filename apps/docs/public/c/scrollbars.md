# Scrollbars

Thin custom scrollbars that show on hover or scroll and give way to native scrolling on touch, plus a scroll-fade utility for edge masks.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/scrollbars
```

Prompt: Add the Compfolio Scrollbars component (@compfolio/scrollbars) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Scrollbar

```tsx
export function Scrollbar() {
  return (
    <div data-scroll-example>
      <Area />
    </div>
  )
}
```

## Scroll Area Fade

```tsx
export function ScrollAreaFade() {
  return (
    <div data-scroll-example>
      <Area fade />
    </div>
  )
}
```

## Fade Vertical

```tsx
export function FadeVertical() {
  return (
    <ul data-fade className="scroll-fade h-40 w-56 overflow-auto rounded-lg border p-3 text-sm">
      {items.map((item) => (
        <li key={item} className="py-1">{item}</li>
      ))}
    </ul>
  )
}
```

## Fade Horizontal

```tsx
export function FadeHorizontal() {
  return (
    <ul data-fade className="scroll-fade flex w-56 gap-2 overflow-auto rounded-lg border p-3 text-sm">
      {items.map((item) => (
        <li key={item} className="shrink-0 rounded-md border px-3 py-1">{item}</li>
      ))}
    </ul>
  )
}
```

## Agent rules

### Scrollbars

Status: personalised

Rules on the stock Scroll Area's slots (`scroll-area-scrollbar`, `scroll-area-thumb`, `scroll-area-viewport`), plus the `scroll-fade` utility. Installing Scroll Area brings this piece. It uses the motion tiers (`--spring-*`).

When to use:
- Scroll Area: nothing to do. The custom scrollbar is hidden at rest, fades in on the fast tier (`--spring-fast-duration`, `--spring-fast-ease`) while the pointer is over the area or the user scrolls, fades out on the fast exit duration (`--spring-fast-exit-duration`), as fluid hover's highlight does, and keeps the thickness the stock style sets.
- `scroll-fade`: add it to a scroll container (a ScrollArea viewport or any `overflow: auto` box) to fade the content at an edge only where more content continues beyond it, on both axes. Set `--scroll-fade-size` to change how far the fade reaches (shadcn's knob; `min(12%, 2.5rem)` by default) and `--scroll-fade-reveal` for the scroll distance it ramps in over (6rem by default).
When not to: a container that is not scrollable (it just shows normally). A mask clips everything outside the box, including a focus ring. A ScrollArea viewport is handled here: the root draws the ring when a `scroll-fade` viewport has keyboard focus. For a plain `overflow: auto` box that people can focus, wrap it and put a `focus-within` ring on the wrapper.

Notes:
- On touch (`@media (pointer: coarse)`) the custom scrollbar is not displayed and the viewport uses native scrolling and its native scrollbar.
- The attributes come from Base UI: `data-hovering` and `data-scrolling` on the scrollbar. Dragging the thumb keeps it visible.
- shadcn's `tailwind.css` (imported by `primitives.css`) already ships `scroll-fade-y`, `scroll-fade-x`, `scroll-fade-t` and friends, with their registered lengths `--scroll-fade-t`, `-b`, `-s`, `-e` and keyframes. Its plain `scroll-fade` is vertical only and fades both ends where scroll timelines are missing. This piece overrides `scroll-fade` alone (in `@layer utilities`, after Tailwind's own) to do both axes and to show no mask without timelines; the other shadcn classes are untouched, so use them for a single axis or edge.
- `scroll-fade` animates those lengths with scroll timelines (`animation-timeline: scroll(self y)` and `scroll(self inline)`). Where scroll timelines are unsupported, `@supports not` removes the mask, so the content is fully visible. A box that does not overflow shows no fade.
- `scroll-fade` is a superset of shadcn's vertical `scroll-fade` and keeps its hooks: `scroll-fade-none` switches it off, and `--scroll-fade-t-size`, `-b-size`, `-s-size`, `-e-size` set one edge. Without scroll timelines the whole family (`scroll-fade`, `-x`, `-y`, `-t`, `-b`, `-l`, `-r`, `-s`, `-e`) gets `--scroll-fade-mask: none`, where shadcn alone would fade the ends.
- The mask colour is an opaque black (the private `--_scroll-fade-opaque`, the piece's one literal colour, with a stylelint exception): only its alpha matters, so it must not follow the theme.
- Horizontal fades follow the inline direction, so they flip in right-to-left layouts (`dir="rtl"`).
- Convention: the scrollbar slot rules are unlayered, like style.css's hook rules, because they must beat the stock scrollbar's `transition-colors` utility (the `transition` shorthand replaces it). So a utility such as `opacity-100` on the scrollbar will not force it visible; an "always show" option would need a data attribute and an unlayered rule.
- No new custom properties or class names: the knobs are shadcn's.
