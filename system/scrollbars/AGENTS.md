# Scrollbars

Status: personalised

Rules on the stock Scroll Area's slots (`scroll-area-scrollbar`, `scroll-area-thumb`, `scroll-area-viewport`), plus the `scroll-fade` utility. Installing Scroll Area brings this piece. It uses the motion tiers (`--spring-*`).

When to use:
- Scroll Area: nothing to do. The custom scrollbar is hidden at rest, fades in on the fast tier while the pointer is over the area or the user scrolls, and keeps the thickness the stock style sets.
- `scroll-fade`: add it to a scroll container (a ScrollArea viewport or any `overflow: auto` box) to fade the content at an edge only where more content continues beyond it, on both axes. Set `--scroll-fade-size` to change how far the fade reaches (shadcn's knob; `min(12%, 2.5rem)` by default) and `--scroll-fade-reveal` for the scroll distance it ramps in over (6rem by default).
When not to: a container that is not scrollable (it just shows normally), or a box whose focus ring or outside shadow must stay visible at the edge, because a mask clips outside the box.

Notes:
- On touch (`@media (pointer: coarse)`) the custom scrollbar is not displayed and the viewport uses native scrolling and its native scrollbar.
- The attributes come from Base UI: `data-hovering` and `data-scrolling` on the scrollbar. Dragging the thumb keeps it visible.
- shadcn's `tailwind.css` (imported by `primitives.css`) already ships `scroll-fade-y`, `scroll-fade-x`, `scroll-fade-t` and friends, with their registered lengths `--scroll-fade-t`, `-b`, `-s`, `-e` and keyframes. Its plain `scroll-fade` is vertical only and fades both ends where scroll timelines are missing. This piece overrides `scroll-fade` alone (in `@layer utilities`, after Tailwind's own) to do both axes and to show no mask without timelines; the other shadcn classes are untouched, so use them for a single axis or edge.
- `scroll-fade` animates those lengths with scroll timelines (`animation-timeline: scroll(self y)` and `scroll(self inline)`). Where scroll timelines are unsupported, `@supports not` removes the mask, so the content is fully visible. A box that does not overflow shows no fade.
- Horizontal fades follow the inline direction, so they flip in right-to-left layouts (`dir="rtl"`).
- Convention: the scrollbar slot rules are unlayered, like style.css's hook rules, because they must beat the stock scrollbar's `transition-colors` utility.
- No new custom properties or class names: the knobs are shadcn's.
