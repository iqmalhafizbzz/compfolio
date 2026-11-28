# Fluid hover

Status: personalised

One highlight that follows the mouse across a list's items, instead of each item lighting up on its own. It fades in where the pointer enters, slides between items on the fast spring, and fades out on leave. Keyboard focus moves it with no animation. Touch and pen get native behaviour: no highlight, taps click the item as usual.

When to use: menus, selects, comboboxes, the command menu, tabs, sidebars and lists, where every item is clickable and a slightly wrong click is harmless.

When not to: lists where only some items are clickable, or where a wrong click would hurt (delete, send, pay). Use plain per-item hover styles there.

API (`fluid-hover.tsx`):
- `useFluidHover({ nearest? })` returns `{ containerProps, registerItem, activeIndex, highlightProps }`.
  - Spread `containerProps` on the container and give it `relative isolate`, so the highlight sits behind the items.
  - Spread `registerItem(i)` on each item (its `ref` and `onFocus`), with `i` the item's position.
  - `activeIndex` is the item under the highlight, or `null` when it is hidden.
  - `nearest: true` is for gap-free lists and grids: with the mouse in a gap the highlight goes to the closest item, and a mouse click that starts and ends in the same gap clicks that item. A press on one item released elsewhere, a touch or pen tap, a keyboard-generated click, and a press on a control of its own inside the container (a link, button, input, label, scrollbar, or anything with `tabindex` or `contenteditable`) are never routed. A `nearest` container should hold only items and spacing: put a search field, a group heading or a scrollbar outside it. Without `nearest`, gaps do nothing.
  - The spreads own handlers. `containerProps` sets `ref`, `onPointerEnter`, `onPointerMove`, `onPointerOver`, `onPointerLeave`, `onPointerDown`, `onClick`, `onScrollCapture`, `onAnimationEndCapture`, `onTransitionEndCapture` and `onBlur`; `registerItem(i)` sets `ref` and `onFocus`. A prop written after the spread replaces the hook's, so to add your own, call both: `const reg = hover.registerItem(i)` then `onFocus={(e) => { reg.onFocus(e); mine(e) }}`. Merge a ref of your own the same way (call both in one callback). `onClick` on an item is yours: the hook does not set it.
- `<FluidHoverHighlight {...highlightProps} />`: render once, inside the container. `className` restyles it (default `rounded-md bg-accent`).
- `nearestIndex(rects, point)`: the index of the rect closest to a point, by distance to its edges; ties go to the lower index.

Rules:
- Do not give the items a `hover:` background that shows while fluid hover is on; the highlight is the hover. Do keep a plain hover style that applies only when it is off, e.g. `[html[data-fluid-hover=off]_&]:hover:bg-accent`, so a list never has no hover feedback at all.
- Keep a visible focus indicator on the items: the highlight is hidden when fluid hover is off.
- `<html data-fluid-hover="off">` hides every highlight and turns off gap clicks.
- In a Scroll Area, put the fluid-hover container inside the viewport (Root > Viewport > container > items), so the highlight scrolls, clips and fades (`scroll-fade`) with the items. After a wheel scroll under a still mouse, the browser reports the new item with `pointerover`, which the hook handles like `pointermove`. A viewport inside the container instead leaves the highlight unclipped by the viewport and, with `nearest`, makes every gap a press inside the focusable viewport, so nothing is routed.
- Motion: opacity on the fast tier to appear and the fast exit duration to leave; transform plus the measured width and height on the fast tier to move (the measured-size exception recorded in `rules/motion.md`); keyboard snaps; under reduced motion it fades but never slides. Item boxes are measured when the pointer enters, on keyboard focus and on resize (a `ResizeObserver`), cached in between, and never per frame. The cache is also dropped when anything inside the container scrolls (an inner viewport included) or finishes an animation or transition (items animating in), and the highlight snaps to the item's new box; its own transitions are ignored. If the highlighted item unmounts, the highlight hides.
