# Reveal

Status: personalised

CSS-only entrance motion, with no JavaScript. It uses the motion tiers (`--spring-*`), reads `prefers-reduced-motion`, and never leaves content invisible.

When to use:
- `reveal-landing`: a section on a landing page that should fade in and rise as it scrolls into view.
- `reveal-product`: the same inside the app, with a smaller rise. Use it sparingly: panels that appear far below the fold, not things people scan every day.
- `reveal-items`: put it on a container whose direct children should enter one after another (a list, a grid of cards). Steps are 40ms, only the first six children get their own step, and the whole entrance stays under 300ms.
- `reveal-swap`: put it on the container that holds a skeleton and then its content. The skeleton stays invisible for the first 160ms, so a fast load never flashes it, and the content that replaces it fades in on the fast tier.

When not to: anything people trigger by keyboard or do many times a day, content that must be readable the instant the page loads (headings in the first screen), or long lists (only the first six children stagger; for the rest use no motion).

Notes:
- `reveal-landing` and `reveal-product` follow the nearest scrolling ancestor with a view timeline (`animation-timeline: view()`), so the element must have somewhere to scroll from. An element already fully in view at load shows with no motion.
- Where view timelines are unsupported, `@supports not (animation-timeline: view())` shows the content as it is, with no animation.
- Under reduced motion every class keeps the opacity fade and drops the rise.
- `reveal-swap` marks a skeleton as any `[data-slot="skeleton"]` inside it (the stock Skeleton), and fades in its direct children that are not skeletons. It delays the skeleton with a transition on `filter`, so the Skeleton's own pulse keeps working. Where `@starting-style` is unsupported the skeleton simply shows at once.
