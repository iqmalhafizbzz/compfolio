# Rules

## How rules layer

An agent reads the layers in this order, and a later layer wins when two disagree:

1. `library/rules/global.md`
2. `library/rules/motion.md`
3. the System pieces a piece depends on, `library/<name>.md`
4. the piece itself, `library/<name>.md`
5. `overrides/global.md`, then `overrides/<name>.md`

## Global rules

Library-wide rules for anyone (human or agent) writing or changing Compfolio components. Each rule is one sentence plus the reason. Later layers win on conflict: this file, then `system/*/AGENTS.md`, then the component's own `AGENTS.md`, then the consumer's overrides.

### Where things stand

- Every component under `ui/` is `status: "stock"` until Phase 4. Stock means shadcn's Base UI source, styled from Compfolio's tokens through `system/tokens/style.css`, but not yet personalised in behaviour. Do not assume motion tiers, fluid hover, sizes or `Elevated` are wired in a stock component; check its `meta.json` and `AGENTS.md`.
- The colour guard scans `system/tokens/style.css` and allows exactly two literal colours there: `bg-black/10` (dialog and sheet backdrops) and `bg-white` (the slider thumb). Every other colour must be a semantic token. A new literal needs an explicit allow-list entry and a reason, not a quiet exception.

### Naming

- Never invent a token, prop or convention name: take it from shadcn first, then from Fluid's documented names, and where neither has one, say so and ask. Invented names make the library harder to learn and break drop-in swaps with stock shadcn.

### API policy

- You may add props and prop values to a shadcn component, but never rename or remove one, because a stock shadcn call site must keep working against ours.
- The one exception is `size`: it has only `default` and `compact`, plus `icon` and `icon-compact` where shadcn has icon sizes, because two sizes are what the whole size system is built on.
- Keep shadcn's other size values accepted as aliases: `xs` and `sm` mean `compact`, `lg` means `default`, `icon-xs` and `icon-sm` mean `icon-compact`, `icon-lg` means `icon`. This lets shadcn-style call sites keep compiling.
- No lint can enforce this policy, so check it in review.

### Sizes

- Resolve a size as: the component's own `size` prop, then the nearest `SizeProvider`, then `default`, so one region can switch size without touching its children.
- Size yourself only through the size variables (`--control`, `--px`, `--item-px`, `--gap`, `--icon`), because a size change must move height, padding, gap, icon and text together.
- Every interactive control is `--control` tall, so a menu row lines up with its trigger.
- Popups render outside their region, so a popup component must read the size context and set `data-size` on its own popup element (`useSizeAttr()`), otherwise it ignores the region's size.
- On touch (`pointer: coarse`), compact falls back to default and editable fields stay at 16px, which prevents the iOS focus zoom.

### Tokens and colour

- Use semantic tokens only (`background`, `card`, `primary`, `border`, `ring`, `surface-N`, ...), never raw Tailwind palette steps, so a theme or brand change reaches every component.
- Never write an arbitrary value (`text-[13px]`, `bg-[#fff]`, `h-[37px]`); add or use a named token instead, because one-off values drift apart.
- The brand colour lives on `primary` and `ring` and is declared once on `:root`, not inside a light or dark subtree, since that would break forced-theme previews.
- Use two text colours, `foreground` and `muted-foreground`, plus `destructive` for errors; do not dim text with opacity steps such as `text-foreground/60`.
- Colours are `light-dark()` pairs switched by `color-scheme`; do not write separate light and dark colour classes.

### Typography

- Take all component text from the six roles (display, title, subtitle, body, caption, micro) through `typeClass()`, never `text-sm` or pixel sizes, so compact mode scales text with everything else.
- Weights are 400, 550 and 700, each paired with its optical size, because the font looks wrong at a mismatched pair.
- No uppercase text, no letter-spacing and no eyebrow labels by default; a consumer may override this in their own rules.

### Surfaces and shadows

- Never hard-code a surface level (`bg-surface-3`) in a component; use `<Elevated offset={n}>`, which lifts from whatever it sits on, so the same menu looks right on a page, a card or a dialog.
- Menus, popovers and selects use `offset={2}`; dialogs and sheets use `offset={4}`; the ladder caps at 8.
- Only floating things get a drop shadow, and only through `Elevated`; a card or a row never gets one.
- Hover and selected states are the `hover` and `selected` overlays on the current surface, so they work on any level.
- `Elevated` and the card ring add a transparent 1px outline, because forced-colours mode removes shadows and would otherwise erase the edge.

### Borders

- Do not add a frame nobody asked for: a component has no border unless this section says it does.
- Floating surfaces (menu, popover, select, dialog, toast) take their edge from `Elevated`.
- A Card takes its edge from the `ring-1` ring coloured by the `border` token; never add a border or a shadow to a Card.
- Form controls (input, textarea, select trigger) use `border border-input`, fixed at rest, so they read as fields.
- A checkbox has a 1.5px border; table rows, separators and accordion items use the `border` token (`border-b` and so on).
- In composites you may border anything except a Card, and only as `border border-border` or `border-input`, because those are the only two border colours.

### Focus

- Form controls darken their border to `foreground` at 40% on focus and show no ring, so focus reads as part of the field.
- Menus, selects and command lists show no ring; the highlighted row is the focus indicator, because a ring on the list as well would double up.
- Everything else gets a 1px `ring` in the brand colour, drawn with a small gap from the element, because a ring flush against a brand-coloured primary button is invisible.

### Third-party engines

- Sonner, cmdk, recharts, embla, react-day-picker, input-otp and resizable panels ship with shadcn and keep their own behaviour until Phase 4; their motion-lint exemptions live in the piece's `meta.json` (`lintExempt`), never hard-coded in a check.

### Structure

- A piece is a folder with `meta.json`, the source, a `*.examples.tsx` with at least one `export function` starting with a capital, and `AGENTS.md`. The docs, the registry and the MCP server read only these folders, so nothing is written twice.
- `ui/` imports only `@/components/ui/*`, `@/lib/*`, `@/hooks/*` and bare packages (examples may also use `@/components/example`), and `system/` never imports `ui/`, to keep layers one-directional.
- Every local import must appear in the piece's `registryDeps` as a bare folder name, so installing a piece pulls in what it needs.
- `meta.json.status` goes from `stock` to `personalised` as soon as you edit a stock piece, which also stops the importer from overwriting it.
- Generated files (`motion.css`, `typography.css`, `surfaces.css`, `semantic.css`, `style.css`, `style-report.md`, `tsconfig.paths.json`, the examples index) are never edited by hand; change the source and rerun the generator.

## Motion

How anything in the library moves. One sentence plus its reason per rule. These sit under `rules/global.md` and are summarised from Compfolio's design decisions.

### Durations come from three tiers

- Use `spring.fast`, `spring.moderate` or `spring.slow` (or the matching CSS variables) for every animation; never hard-code a duration or an easing, so the whole library speeds up and slows down together.
- fast (0.08s in, 0.06s out) is for hover, fades, tooltips and focus rings; moderate (0.16s in, 0.12s out) is for dropdowns, popovers, tabs, accordions and short travel; slow (0.24s in, 0.16s out) is for dialogs, drawers and other large surfaces.
- Springs have no bounce on any tier, including slow and including dialogs, because bounce reads as playful in an interface that should read as precise.
- Sonner toasts and Vaul drawers keep their library's own timings if those libraries are used, because fighting their internals costs more than it gains.
- For the rare tween use `--ease-out` or `--ease-in-out`; never ease-in, because it makes an interface feel like it is hesitating.

### Entering and leaving

- Exits are shorter than entrances and never bounce, since the user has already decided to dismiss.
- Never animate from `scale(0)`; start between 0.9 and 0.97, because something appearing from nothing looks unnatural. Icon swaps may start as low as 0.6.
- Popovers, menus and tooltips grow from the trigger with `transform-origin: var(--transform-origin)`; modals stay centred, because they do not belong to a trigger.
- Pressing a button scales it to 0.97 on `:active` on the fast tier, so it feels physically pressed.
- An icon swap exits with ease-out, not ease-in.
- When an element must stay mounted until its exit finishes, use `exitFallbackMs(tier)` for the timer, so a missed animation event cannot leave it stuck.

### What may animate

- Animate only `transform` and `opacity`, because the compositor runs them without layout; the only exceptions are a measured pixel height, `clip-path`, the fluid-hover highlight's measured pixel width and height (one small box, measured once per move, not per frame), `reveal-swap`'s `filter: opacity()` grace on a skeleton (so the skeleton's own opacity pulse keeps working), and `scroll-fade`'s registered mask lengths (driven by a scroll timeline, not per frame in JavaScript).
- Never use `transition-all`, because it animates properties you did not intend.
- Never read the DOM on every frame, since it forces layout.
- Do not animate actions triggered by keyboard or done a hundred times a day; speed beats delight there.

### Hover and touch

- Hover effects only apply on hover-capable devices (Tailwind's `hover:` already does this), so touch users never see a stuck hover.
- Touch devices get native behaviour, not custom gestures.
- On menus and lists, hover uses a single moving highlight (fluid hover), but keyboard moves snap with no animation, because keyboard users repeat moves quickly and a delay feels laggy.
- Build that highlight with the `fluid-hover` piece (`useFluidHover` and `FluidHoverHighlight`), so mouse-only, keyboard snapping and gap handling come for free.

### Stagger and reveal

- Stagger on landing pages in steps of at most 100ms; in the app use 30 to 80ms with a total under 300ms, because longer sequences make a tool feel slow.
- Scroll reveal is CSS-only, using view timelines, so it costs no JavaScript.
- Use the `reveal` piece's classes for entrances: `reveal-landing` and `reveal-product` on scroll, `reveal-items` for a staggered list, and `reveal-swap` so a skeleton only shows after a 160ms grace and the content fades in; they keep content visible where view timelines are missing.
- Scroll Area scrollbars show only on hover or scroll (the `scrollbars` piece) and give way to native scrolling on touch; add `scroll-fade` to a scroll container to fade an edge only where more content continues.

### Reduced motion

- Wrap the app root in `<MotionConfig reducedMotion="user">` and use `@media (prefers-reduced-motion)` in CSS; under reduced motion keep opacity and colour fades and drop transform and movement, because the fade still communicates the change without the vestibular risk.

### Tools

- Use CSS for simple state changes and the Motion library for gestures, layout and sequences, because CSS is cheaper when it is enough.

## Lint rules

In this repo these are errors on personalised pieces and warnings on stock pieces. Rules ticked under “Your projects” are errors in projects that install `@compfolio/lint`.

| Rule | Message | Your projects |
| --- | --- | --- |
| `better-tailwindcss/no-restricted-classes` | Raw height `<class>` bypasses the size tokens. Use `h-(--control)` (the control height token) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw control-sized `<class>` bypasses the size tokens. Use `h-(--control)` (or `size-(--control)` for a square) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw square size `<class>` bypasses the size tokens. Use `size-(--icon)` (the icon size token) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw horizontal padding `<class>` bypasses the size tokens. Use `px-(--px)` (the control padding token) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw side padding `<class>` bypasses the size tokens. Use `px-(--px)` (the control padding token) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw vertical padding `<class>` bypasses the size tokens. Let the control height set it with `h-(--control)`, or use `py-[calc((var(--control)-var(--lh-body))/2)]`. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw gap `<class>` bypasses the size tokens. Use `gap-(--gap)` (the gap token) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw axis gap `<class>` bypasses the size tokens. Use `gap-(--gap)` (the gap token) instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Font size `<class>` is not a type role. Use `typeClass()` or `text-(length:--fs-<role>) leading-(--lh-<role>)` with a role from the type scale. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Palette colour `<class>` is not a semantic token. Use a semantic token such as `bg-primary`, `text-foreground`, `text-muted-foreground`, `border-border` or `ring-ring`. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Do not dim text with opacity (`<class>`). Use `text-muted-foreground` for secondary text and `text-foreground` otherwise. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Border colour `<class>` is not allowed. Use `border-border` (or `border-input` for form controls); only `aria-invalid:border-destructive` and the focus borders `focus-visible:border-ring` / `focus-visible:border-foreground/40` are exceptions (spec §6.6). | ✓ |
| `better-tailwindcss/no-restricted-classes` | Drop shadow `<class>` is not a surface. Only floating things get shadows: wrap the element in `<Elevated offset={n}>` instead. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Raw duration `<class>` is not a motion tier. Use `duration-(--spring-fast-duration) ease-(--spring-fast-ease)` (or `--spring-moderate-*` / `--spring-slow-*`). | ✓ |
| `better-tailwindcss/no-restricted-classes` | Do not draw focus with a `ring-*` utility (`<class>`). Use the focus indicator described in rules/global.md: a 1px outline in the `ring` colour, drawn with a small gap. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Arbitrary value `<class>` is not a named token. Add or use a named token (a size, type or colour token) instead of a one-off value. | ✓ |
| `better-tailwindcss/no-restricted-classes` | Do not hard-code a surface level (`<class>`). Wrap the element in `<Elevated offset={n}>` so it lifts from whatever it sits on. | ✓ |
| `compfolio/motion` | Hand-written transition `<what>`. Use `spring.fast`, `spring.moderate` or `spring.slow` (from `@/lib/springs`, e.g. `transition={spring.fast}`, or `spring.slow.exit` when leaving). Spread a tier to add `delay`; `{ duration: 0 }` is the only allowed snap. | ✓ |
| `compfolio/motion` | Never use ease-in. Use `spring.fast`, `spring.moderate` or `spring.slow` (from `@/lib/springs`, e.g. `transition={spring.fast}`, or `spring.slow.exit` when leaving); for a custom curve elsewhere use ease-out. | ✓ |
| `compfolio/motion` | `ease-in` is banned. Use `spring.fast`, `spring.moderate` or `spring.slow` (from `@/lib/springs`, e.g. `transition={spring.fast}`, or `spring.slow.exit` when leaving) for movement, or `ease-out` in a CSS transition. | ✓ |
| `compfolio/motion` | `transition-all` is banned. Name the property (`transition-colors`, `transition-opacity`, `transition-transform`) or animate with `spring.fast`, `spring.moderate` or `spring.slow` (from `@/lib/springs`, e.g. `transition={spring.fast}`, or `spring.slow.exit` when leaving). | ✓ |
| `boundaries/dependencies` | `system` is the lowest layer and may not import `ui` or `composites`. Move the shared code into `system/`, or pass it in as a prop. |  |
| `boundaries/dependencies` | `ui` may not import `composites`. Composites build on ui, not the other way round: move the shared part into `ui/` or `system/`. |  |
| `jsx-a11y/alt-text` | Enforce all elements that require alternative text have meaningful information to relay back to end user. | ✓ |
| `jsx-a11y/anchor-has-content` | Enforce all anchors to contain accessible content. | ✓ |
| `jsx-a11y/anchor-is-valid` | Enforce all anchors are valid, navigable elements. | ✓ |
| `jsx-a11y/aria-activedescendant-has-tabindex` | Enforce elements with aria-activedescendant are tabbable. | ✓ |
| `jsx-a11y/aria-props` | Enforce all `aria-*` props are valid. | ✓ |
| `jsx-a11y/aria-proptypes` | Enforce ARIA state and property values are valid. | ✓ |
| `jsx-a11y/aria-role` | Enforce that elements with ARIA roles must use a valid, non-abstract ARIA role. | ✓ |
| `jsx-a11y/aria-unsupported-elements` | Enforce that elements that do not support ARIA roles, states, and properties do not have those attributes. | ✓ |
| `jsx-a11y/autocomplete-valid` | Enforce that autocomplete attributes are used correctly. | ✓ |
| `jsx-a11y/click-events-have-key-events` | Enforce a clickable non-interactive element has at least one keyboard event listener. | ✓ |
| `jsx-a11y/heading-has-content` | Enforce heading (`h1`, `h2`, etc) elements contain accessible content. | ✓ |
| `jsx-a11y/html-has-lang` | Enforce `<html>` element has `lang` prop. | ✓ |
| `jsx-a11y/iframe-has-title` | Enforce iframe elements have a title attribute. | ✓ |
| `jsx-a11y/img-redundant-alt` | Enforce `<img>` alt prop does not contain the word "image", "picture", or "photo". | ✓ |
| `jsx-a11y/interactive-supports-focus` | Enforce that elements with interactive handlers like `onClick` must be focusable. | ✓ |
| `jsx-a11y/label-has-associated-control` | Enforce that a `label` tag has a text label and an associated control. | ✓ |
| `jsx-a11y/media-has-caption` | Enforces that `<audio>` and `<video>` elements must have a `<track>` for captions. | ✓ |
| `jsx-a11y/mouse-events-have-key-events` | Enforce that `onMouseOver`/`onMouseOut` are accompanied by `onFocus`/`onBlur` for keyboard-only users. | ✓ |
| `jsx-a11y/no-access-key` | Enforce that the `accessKey` prop is not used on any element to avoid complications with keyboard commands used by a screen reader. | ✓ |
| `jsx-a11y/no-autofocus` | Enforce autoFocus prop is not used. | ✓ |
| `jsx-a11y/no-distracting-elements` | Enforce distracting elements are not used. | ✓ |
| `jsx-a11y/no-interactive-element-to-noninteractive-role` | Interactive elements should not be assigned non-interactive roles. | ✓ |
| `jsx-a11y/no-noninteractive-element-interactions` | Non-interactive elements should not be assigned mouse or keyboard event listeners. | ✓ |
| `jsx-a11y/no-noninteractive-element-to-interactive-role` | Non-interactive elements should not be assigned interactive roles. | ✓ |
| `jsx-a11y/no-noninteractive-tabindex` | `tabIndex` should only be declared on interactive elements. | ✓ |
| `jsx-a11y/no-redundant-roles` | Enforce explicit role property is not the same as implicit/default role property on element. | ✓ |
| `jsx-a11y/no-static-element-interactions` | Enforce that non-interactive, visible elements (such as `<div>`) that have click handlers use the role attribute. | ✓ |
| `jsx-a11y/role-has-required-aria-props` | Enforce that elements with ARIA roles must have all required attributes for that role. | ✓ |
| `jsx-a11y/role-supports-aria-props` | Enforce that elements with explicit or implicit roles defined contain only `aria-*` properties supported by that `role`. | ✓ |
| `jsx-a11y/scope` | Enforce `scope` prop is only used on `<th>` elements. | ✓ |
| `jsx-a11y/tabindex-no-positive` | Enforce `tabIndex` value is not greater than zero. | ✓ |
| `react-hooks/rules-of-hooks` | enforces the Rules of Hooks |  |
| `react-hooks/exhaustive-deps` | verifies the list of dependencies for Hooks like useEffect and similar |  |
| `react-hooks/static-components` | Validates that components are static, not recreated every render. Components that are recreated dynamically can reset state and trigger excessive re-rendering |  |
| `react-hooks/use-memo` | Validates usage of the useMemo() hook against common mistakes. See `useMemo()` docs for more information. |  |
| `react-hooks/preserve-manual-memoization` | Validates that existing manual memoized is preserved by the compiler. React Compiler will only compile components and hooks if its inference matches or exceeds the existing manual memoization |  |
| `react-hooks/incompatible-library` | Validates against usage of libraries which are incompatible with memoization (manual or automatic) |  |
| `react-hooks/immutability` | Validates against mutating props, state, and other values that are immutable |  |
| `react-hooks/globals` | Validates against assignment/mutation of globals during render, part of ensuring that side effects must render outside of render |  |
| `react-hooks/refs` | Validates correct usage of refs, not reading/writing during render. See the "pitfalls" section in `useRef()` usage |  |
| `react-hooks/set-state-in-effect` | Validates against calling setState synchronously in an effect. This can indicate non-local derived data, a derived event pattern, or improper external data synchronization. |  |
| `react-hooks/error-boundaries` | Validates usage of error boundaries instead of try/catch for errors in child components |  |
| `react-hooks/purity` | Validates that components/hooks are pure by checking that they do not call known-impure functions |  |
| `react-hooks/set-state-in-render` | Validates against setting state during render, which can trigger additional renders and potential infinite render loops |  |
| `react-hooks/unsupported-syntax` | Validates against syntax that we do not plan to support in React Compiler |  |
| `react-hooks/config` | Validates the compiler configuration options |  |
| `react-hooks/gating` | Validates configuration of gating mode |  |
