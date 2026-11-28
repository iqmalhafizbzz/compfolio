# Motion rules

How anything in the library moves. One sentence plus its reason per rule. These sit under `rules/global.md` and are summarised from Compfolio's design decisions.

## Durations come from three tiers

- Use `spring.fast`, `spring.moderate` or `spring.slow` (or the matching CSS variables) for every animation; never hard-code a duration or an easing, so the whole library speeds up and slows down together.
- fast (0.08s in, 0.06s out) is for hover, fades, tooltips and focus rings; moderate (0.16s in, 0.12s out) is for dropdowns, popovers, tabs, accordions and short travel; slow (0.24s in, 0.16s out) is for dialogs, drawers and other large surfaces.
- Springs have no bounce on any tier, including slow and including dialogs, because bounce reads as playful in an interface that should read as precise.
- Sonner toasts and Vaul drawers keep their library's own timings if those libraries are used, because fighting their internals costs more than it gains.
- For the rare tween use `--ease-out` or `--ease-in-out`; never ease-in, because it makes an interface feel like it is hesitating.

## Entering and leaving

- Exits are shorter than entrances and never bounce, since the user has already decided to dismiss.
- Never animate from `scale(0)`; start between 0.9 and 0.97, because something appearing from nothing looks unnatural. Icon swaps may start as low as 0.6.
- Popovers, menus and tooltips grow from the trigger with `transform-origin: var(--transform-origin)`; modals stay centred, because they do not belong to a trigger.
- Pressing a button scales it to 0.97 on `:active` on the fast tier, so it feels physically pressed.
- An icon swap exits with ease-out, not ease-in.
- When an element must stay mounted until its exit finishes, use `exitFallbackMs(tier)` for the timer, so a missed animation event cannot leave it stuck.

## What may animate

- Animate only `transform` and `opacity`, because the compositor runs them without layout; the only exceptions are a measured pixel height, `clip-path`, the fluid-hover highlight's measured pixel width and height (one small box, measured once per move, not per frame), `reveal-swap`'s `filter: opacity()` grace on a skeleton (so the skeleton's own opacity pulse keeps working), and `scroll-fade`'s registered mask lengths (driven by a scroll timeline, not per frame in JavaScript).
- Never use `transition-all`, because it animates properties you did not intend.
- Never read the DOM on every frame, since it forces layout.
- Do not animate actions triggered by keyboard or done a hundred times a day; speed beats delight there.

## Hover and touch

- Hover effects only apply on hover-capable devices (Tailwind's `hover:` already does this), so touch users never see a stuck hover.
- Touch devices get native behaviour, not custom gestures.
- On menus and lists, hover uses a single moving highlight (fluid hover), but keyboard moves snap with no animation, because keyboard users repeat moves quickly and a delay feels laggy.
- Build that highlight with the `fluid-hover` piece (`useFluidHover` and `FluidHoverHighlight`), so mouse-only, keyboard snapping and gap handling come for free.

## Stagger and reveal

- Stagger on landing pages in steps of at most 100ms; in the app use 30 to 80ms with a total under 300ms, because longer sequences make a tool feel slow.
- Scroll reveal is CSS-only, using view timelines, so it costs no JavaScript.
- Use the `reveal` piece's classes for entrances: `reveal-landing` and `reveal-product` on scroll, `reveal-items` for a staggered list, and `reveal-swap` so a skeleton only shows after a 160ms grace and the content fades in; they keep content visible where view timelines are missing.
- Scroll Area scrollbars show only on hover or scroll (the `scrollbars` piece) and give way to native scrolling on touch; add `scroll-fade` to a scroll container to fade an edge only where more content continues.

## Reduced motion

- Wrap the app root in `<MotionConfig reducedMotion="user">` and use `@media (prefers-reduced-motion)` in CSS; under reduced motion keep opacity and colour fades and drop transform and movement, because the fade still communicates the change without the vestibular risk.

## Tools

- Use CSS for simple state changes and the Motion library for gestures, layout and sequences, because CSS is cheaper when it is enough.
