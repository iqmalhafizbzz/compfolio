# Global rules

Library-wide rules for anyone (human or agent) writing or changing Compfolio components. Each rule is one sentence plus the reason. Later layers win on conflict: this file, then `system/*/AGENTS.md`, then the component's own `AGENTS.md`, then the consumer's overrides.

## Where things stand

- Every component under `ui/` is `status: "stock"` until Phase 4. Stock means shadcn's Base UI source, styled from Compfolio's tokens through `system/tokens/style.css`, but not yet personalised in behaviour. Do not assume motion tiers, fluid hover, sizes or `Elevated` are wired in a stock component; check its `meta.json` and `AGENTS.md`.
- The colour guard scans `system/tokens/style.css` and allows exactly two literal colours there: `bg-black/10` (dialog and sheet backdrops) and `bg-white` (the slider thumb). Every other colour must be a semantic token. A new literal needs an explicit allow-list entry and a reason, not a quiet exception.

## Naming

- Never invent a token, prop or convention name: take it from shadcn first, then from Fluid's documented names, and where neither has one, say so and ask. Invented names make the library harder to learn and break drop-in swaps with stock shadcn.

## API policy

- You may add props and prop values to a shadcn component, but never rename or remove one, because a stock shadcn call site must keep working against ours.
- The one exception is `size`: it has only `default` and `compact`, plus `icon` and `icon-compact` where shadcn has icon sizes, because two sizes are what the whole size system is built on.
- Keep shadcn's other size values accepted as aliases: `xs` and `sm` mean `compact`, `lg` means `default`, `icon-xs` and `icon-sm` mean `icon-compact`, `icon-lg` means `icon`. This lets shadcn-style call sites keep compiling.
- No lint can enforce this policy, so check it in review.

## Sizes

- Resolve a size as: the component's own `size` prop, then the nearest `SizeProvider`, then `default`, so one region can switch size without touching its children.
- Size yourself only through the size variables (`--control`, `--px`, `--item-px`, `--gap`, `--icon`), because a size change must move height, padding, gap, icon and text together.
- Every interactive control is `--control` tall, so a menu row lines up with its trigger.
- Popups render outside their region, so a popup component must read the size context and set `data-size` on its own popup element (`useSizeAttr()`), otherwise it ignores the region's size.
- On touch (`pointer: coarse`), compact falls back to default and editable fields stay at 16px, which prevents the iOS focus zoom.

## Tokens and colour

- Use semantic tokens only (`background`, `card`, `primary`, `border`, `ring`, `surface-N`, ...), never raw Tailwind palette steps, so a theme or brand change reaches every component.
- Never write an arbitrary value (`text-[13px]`, `bg-[#fff]`, `h-[37px]`); add or use a named token instead, because one-off values drift apart.
- The brand colour lives on `primary` and `ring` and is declared once on `:root`, not inside a light or dark subtree, since that would break forced-theme previews.
- Use two text colours, `foreground` and `muted-foreground`, plus `destructive` for errors; do not dim text with opacity steps such as `text-foreground/60`.
- Colours are `light-dark()` pairs switched by `color-scheme`; do not write separate light and dark colour classes.

## Typography

- Take all component text from the six roles (display, title, subtitle, body, caption, micro) through `typeClass()`, never `text-sm` or pixel sizes, so compact mode scales text with everything else.
- Weights are 400, 550 and 700, each paired with its optical size, because the font looks wrong at a mismatched pair.
- No uppercase text, no letter-spacing and no eyebrow labels by default; a consumer may override this in their own rules.

## Surfaces and shadows

- Never hard-code a surface level (`bg-surface-3`) in a component; use `<Elevated offset={n}>`, which lifts from whatever it sits on, so the same menu looks right on a page, a card or a dialog.
- Menus, popovers and selects use `offset={2}`; dialogs and sheets use `offset={4}`; the ladder caps at 8.
- Only floating things get a drop shadow, and only through `Elevated`; a card or a row never gets one.
- Hover and selected states are the `hover` and `selected` overlays on the current surface, so they work on any level.
- `Elevated` and the card ring add a transparent 1px outline, because forced-colours mode removes shadows and would otherwise erase the edge.

## Borders

- Do not add a frame nobody asked for: a component has no border unless this section says it does.
- Floating surfaces (menu, popover, select, dialog, toast) take their edge from `Elevated`.
- A Card takes its edge from the `ring-1` ring coloured by the `border` token; never add a border or a shadow to a Card.
- Form controls (input, textarea, select trigger) use `border border-input`, fixed at rest, so they read as fields.
- A checkbox has a 1.5px border; table rows, separators and accordion items use the `border` token (`border-b` and so on).
- In composites you may border anything except a Card, and only as `border border-border` or `border-input`, because those are the only two border colours.

## Focus

- Form controls darken their border to `foreground` at 40% on focus and show no ring, so focus reads as part of the field.
- Menus, selects and command lists show no ring; the highlighted row is the focus indicator, because a ring on the list as well would double up.
- Everything else gets a 1px `ring` in the brand colour, drawn with a small gap from the element, because a ring flush against a brand-coloured primary button is invisible.

## Third-party engines

- Sonner, cmdk, recharts, embla, react-day-picker, input-otp and resizable panels ship with shadcn and keep their own behaviour until Phase 4; their motion-lint exemptions live in the piece's `meta.json` (`lintExempt`), never hard-coded in a check.

## Structure

- A piece is a folder with `meta.json`, the source, a `*.examples.tsx` with at least one `export function` starting with a capital, and `AGENTS.md`. The docs, the registry and the MCP server read only these folders, so nothing is written twice.
- `ui/` imports only `@/components/ui/*`, `@/lib/*`, `@/hooks/*` and bare packages (examples may also use `@/components/example`), and `system/` never imports `ui/`, to keep layers one-directional.
- Every local import must appear in the piece's `registryDeps` as a bare folder name, so installing a piece pulls in what it needs.
- `meta.json.status` goes from `stock` to `personalised` as soon as you edit a stock piece, which also stops the importer from overwriting it.
- Generated files (`motion.css`, `typography.css`, `surfaces.css`, `semantic.css`, `style.css`, `style-report.md`, `tsconfig.paths.json`, the examples index) are never edited by hand; change the source and rerun the generator.
