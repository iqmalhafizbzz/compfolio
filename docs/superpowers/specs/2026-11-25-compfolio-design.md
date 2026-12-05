# Compfolio — design

Date: 2026-11-25 · Status: draft, awaiting approval · Source brief: `BRIEF.md`

## 1. Intent

A personal base of **customised shadcn components** plus the **agent notes** that go with them, in one repo. It replaces Storybook for viewing and tuning components, and it lets coding agents use the components correctly (through rules, an MCP server and a shadcn registry).

It is private for now but may go public. So from day one, someone else must be able to install these components and **add their own agent instructions on top** without losing upstream updates.

shadcn provides the **structure** (Base UI wiring, slots, accessibility). The **look** comes entirely from Compfolio's own System, which is modelled on Fluid Functionalism (fluid hover, spring motion, sizes, surfaces, typography, scrollbars, reveal) and combined with Emil Kowalski's animation rules. **No shadcn theme or style values are used**, but **shadcn's token names and conventions are** (`background`/`foreground` pairs, `border`, `input`, `ring`, …), with Fluid's names added only where shadcn has none.

**Naming rule for this project:** nothing is invented. Every token, prop and convention comes from shadcn first, then Fluid. Where neither has one, the doc says so and the user decides.

## 2. Goals, non-goals, anti-goals

**Goals**
- Every component is one folder, and that folder is the single source of truth. The docs site, registry, MCP server, `.md` pages and `llms.txt` are all generated from the folders. Nothing is duplicated by hand.
- Start from the **full shadcn component set (Base UI flavour)**, then personalise those components to the System. There are no existing components or Storybook stories to migrate (confirmed by the user).
- A docs site at least as useful as Storybook: live examples, code, a generated props playground, theme and size toggles, an a11y check, and a "Make it yours" token panel.
- Layered agent rules: **library global → System → component → consumer overrides**.
- Rules are enforced with checks, not just written down.
- Figma, both ways, in later phases: code → Figma (library generation) and Figma link → composite built from existing components.

**Non-goals (for now)**
- A Radix flavour. The library is Base UI only.
- shadcn's styles (Vega, Nova, Mira, …) and colour themes.
- Swappable icon sets (Lucide only).
- Public hosting of the docs or registry. Everything runs locally first, and the design keeps public hosting possible.
- React Native or other platforms.

**Anti-goals** (it fails if any of these happen, even if everything technically works)
- Content is duplicated by hand between the docs, the registry and the MCP server.
- Composites are built from raw divs instead of library components.
- Components use primitive tokens, raw values, or fixed surface levels instead of semantic tokens.
- A consumer's own rules get overwritten when they update a component.
- Animation that slows down frequent or keyboard-driven work.

## 3. Constraints

- Tailwind v4, Base UI (`@base-ui/react`), React, TypeScript.
- Component source must use shadcn's import aliases (`@/components/ui/*`, `@/lib/*`, `@/hooks/*`), so registry output works without rewriting.
- Inter variable font, loaded with the `opsz` and `wght` axes (needed for the weight/optical-size pairing in §6.7).
- **Base is shadcn's Base UI code** (MIT). Its code is copied; the only licence duty is shadcn's MIT notice in one `THIRD_PARTY_NOTICES.md` at the repo root (no per-file headers).
- **Fluid Functionalism is a reference, not a source** (user's choice: no licensing or attribution to manage). Its *principles, rules and observed values* are recreated in Compfolio's own code and words. Nobody building Compfolio opens Fluid's source files (`registry/`, `public/r/*.json`, `app/`) or copies its text; the docs pages and `craft.md` may be read for ideas, and their rules are rewritten in our own words.
- Not yet a git repo. Phase 1 starts with `git init`.

## 4. Approaches considered

### 4.1 How other people's agent rules sit next to the library's
| Option | Trade-off |
|---|---|
| A. Fork and rewrite the rules | Simple, but forks lose upstream updates |
| **B. Layered rules (chosen)** | The library ships its rules; the consumer adds override files that are never overwritten; the MCP server merges them. More work, but updates keep flowing |

Chosen by the user: **B**.

### 4.2 How components animate
| Option | Trade-off |
|---|---|
| Motion library everywhere (Fluid's approach) | One mechanism, but all ~50 shadcn components would need rewriting from CSS to Motion, and bundles grow |
| CSS only (Emil's ladder) | Light, but fluid hover, layout animation and drag need JavaScript springs |
| **Hybrid with shared tokens (chosen)** | One token source emitted two ways: Motion spring configs and CSS `linear()` easing curves. CSS for most component enter/exit, using Base UI's `data-starting-style`/`data-ending-style`. Motion only for fluid hover, layout changes and drag gestures |

My call, accepted by the user.

### 4.3 How far personalised components may drift from shadcn's API
| Option | Trade-off |
|---|---|
| **Add props only (chosen, with one exception)** | shadcn's existing props, values and defaults keep working; new props and values may be added. A stock shadcn component can be swapped for a Compfolio one without touching call sites |
| Let it diverge | Cleaner per-component APIs, but no longer a drop-in replacement |

**The exception is `size`** (§6.4): it has only `default` and `compact` (plus `icon`/`icon-compact` where shadcn has icon sizes). shadcn's other values stay accepted as aliases (`xs`, `sm` → `compact`; `lg` → `default`; `icon-xs`, `icon-sm` → `icon-compact`; `icon-lg` → `icon`), so shadcn-style call sites keep working. Renaming or removing any other shadcn prop or value is not allowed. `check.ts` can't enforce this, so it's a rule in `rules/global.md` and a review item.

### 4.4 How size/density works
| Option | Trade-off |
|---|---|
| shadcn's install-time styles (Vega 36px, Nova 32px, Mira 28px) | No runtime switching or per-region size; and it is shadcn's theme, which the user ruled out |
| Density as a full ladder (xs/sm/default/lg shifted per density) | Keeps every shadcn size, but four sizes × two densities to design and test |
| **Two sizes, `default` and `compact`, through CSS variables (chosen)** | Fluid's model. A size changes height, padding, gap, icon, text and rows together; switchable per region and live; popups need the size handed to them |

Chosen by the user.

### 4.5 Layers
The brief proposed primitives → components → composites. shadcn components already wrap Base UI directly, so a separate primitives layer would be almost empty. **Chosen (my call, accepted): system → ui → composites.**

### 4.6 Token structure
| Option | Trade-off |
|---|---|
| **Two tiers: Tailwind primitives → shadcn-named semantic tokens, plus Fluid's names where shadcn has none (chosen)** | Components use semantic tokens only; primitives stay Tailwind's; a consumer's stock shadcn components pick up our values automatically because the names match |
| Two tiers with Compfolio's own semantic names | Avoids clashing with a consumer's shadcn theme, but means inventing a vocabulary (rejected by the user) |
| Three tiers (adding per-component tokens everywhere) | Maximum control, but hundreds of tokens nobody turns |

Chosen by the user (two tiers, shadcn names). Per-component tokens exist only where a real knob is needed (e.g. card spacing).

## 5. Repo structure

```
rules/
  global.md                 ← library-wide agent rules (tokens, a11y, naming, motion, hover, API policy)
  motion.md                 ← motion rules (§6.2), linked from global.md
system/                     ← the System layer: tokens + hooks + providers
  tokens/
    primitives.css          ← Tier 1: Tailwind primitives + the few custom ones (§6.5)
    semantic.css            ← Tier 2: semantic tokens, light-dark(), size tokens
    style.css               ← Compfolio's own fill for shadcn's cn-* hook classes (§6.8)
    AGENTS.md, meta.json, tokens.examples.tsx
  motion/      springs.ts, motion.css, AGENTS.md, meta.json, *.examples.tsx
  fluid-hover/ use-fluid-hover.ts, fluid-hover-highlight.tsx, …
  sizes/       size-context.tsx, …
  surfaces/    elevated.tsx, surface-context.tsx, shape.ts, …
  typography/  type-scale.ts, typeset.css, …
  scrollbars/  (Base UI ScrollArea wrapper + scroll-fade CSS)
  reveal/      reveal.css
ui/
  button/
    button.tsx
    button.examples.tsx     ← named exports = examples (replaces *.stories)
    AGENTS.md               ← component rules
    meta.json
  … (every shadcn component)
composites/
  header/ …                 ← same shape; may import only ui/ and system/
apps/docs/                  ← the Storybook replacement (Next.js)
packages/mcp/               ← MCP server (TypeScript MCP SDK)
packages/lint/              ← ESLint plugin/config + Stylelint config (§7.3)
fixtures/consumer/          ← test consumer project (§7.4)
scripts/
  import-shadcn.ts          ← pulls shadcn Base UI components into ui/ folders
  build-registry.ts         ← writes registry.json + public/r/*.json
  build-llms.ts             ← writes per-page .md, llms.txt, llms-full.txt
  check.ts                  ← structure, layer and token checks
  import-figma.ts           ← later phase
registry.json               ← generated
```

Exact workspace wiring (how `apps/docs` resolves the `@/` aliases onto `system/`, `ui/` and `composites/`) is left to the builder, within the constraint in §3.

### 5.1 `meta.json`
```jsonc
{
  "name": "button",
  "layer": "system" | "ui" | "composite",
  "status": "stock" | "personalised" | "experimental" | "deprecated",
  "description": "…",
  "deps": ["@base-ui/react", "motion"],   // npm deps
  "registryDeps": ["motion", "sizes"],   // bare item names = folder names (shadcn style)
  "upstream": { "source": "shadcn", "version": "x.y.z", "hash": "…" }, // for diffing later
  "files": [{ "path": "button.tsx", "type": "registry:ui", "target": "components/ui/button.tsx" }], // shadcn registry-item convention; also drives the @/ path aliases
  "lintExempt": [],                        // e.g. third-party engine timings (§6.9)
  "figmaUrl": null,
  "codeConnect": null
}
```
`status: "stock"` means imported but not yet personalised to the System. The docs show it as a badge.

## 6. The System layer

### 6.1 Motion tokens
Three tiers, the only durations allowed anywhere:

| Tier | Enter (spring) | Exit (tween) | Use |
|---|---|---|---|
| fast | 0.08s, bounce 0 | 0.06s | hover, fades, tooltips, focus rings |
| moderate | 0.16s, bounce 0 | 0.12s | dropdowns, popovers, tabs, accordions, short travel |
| slow | 0.24s, **bounce 0** | 0.16s | dialogs, drawers, large surfaces |

Note: slow uses bounce 0, not Fluid's 0.12. That was the user's pick.

- Emitted as `spring.fast|moderate|slow` (Motion) and as CSS custom properties (`--spring-fast-duration`, `--spring-fast-ease` (a `linear()` spring approximation) and `--spring-fast-exit-duration`, likewise for moderate and slow).
- `exitFallbackMs(tier)` = exit duration + 100ms, for deferred unmount timers.
- Non-spring ease curves (for the rare tween): `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` and `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`. Never ease-in.
- Root uses `<MotionConfig reducedMotion="user">`, and CSS uses `@media (prefers-reduced-motion)`. Reduced motion keeps opacity and colour fades and drops transform and movement.

### 6.2 Fluid × Emil conflict resolutions (decided)

| Area | Decision |
|---|---|
| Timing system | **Fluid's three tiers** for everything. Exceptions: Sonner toasts and Vaul drawers keep their library timings if those libraries are used |
| Button press | **Emil:** `scale(0.97)` on `:active`, fast tier |
| Dialog bounce | **None** |
| Modal / drawer / dropdown / tooltip / accordion / tab indicator | Follow the tier table (slow / slow / moderate / fast / moderate / moderate) |
| Animation tool | Hybrid (§4.2) |
| Hover on menus and lists | **Fluid hover kept**; **keyboard moves snap** (no animation) |
| Icon swap exit easing | **Emil:** ease-out, not ease-in |
| Stagger | Landing pages: Fluid (≤100ms steps). In-app: 30–80ms, total under 300ms |
| Scroll reveal | **Fluid's** CSS view-timeline reveal |
| Minimum start scale | 0.9–0.97 for everything, **except icon swaps** (0.6 allowed) |

Agreed by both, and therefore rules: animate only transform and opacity (exceptions: measured px height, clip-path). Exits are faster than entrances and never bounce. Popovers/menus/tooltips use `transform-origin: var(--transform-origin)` and modals stay centred. Never `scale(0)`. Hover is gated to hover-capable devices (Tailwind v4's `hover:` already does this). Touch gets native behaviour. Don't animate keyboard-triggered or 100+/day actions. Never read the DOM per frame.

### 6.3 Fluid hover
A hook plus a highlight component, behaving as Fluid documents: one absolutely positioned highlight that moves with transforms on the fast tier, an optional `nearest` mode for gap-free lists/grids, routing of clicks in gaps, a per-pointer-entry fade-in, mouse only, and keyboard setting the active index without animating. Applies to menus, selects, comboboxes, command menu, tabs, sidebars and lists. It is skipped where a wrong click would hurt or only some items are clickable. The API shape can follow Fluid's documented one (`useFluidHover`, `registerItem`, `FluidHoverHighlight`), rebuilt, not copied.

### 6.4 Sizes: `default` and `compact`

**Model.** There are exactly two sizes. Each one sets a whole set of values at once: control height, padding, gap, icon size, text size, row height and container padding.

```tsx
<Button />                      // default: 36px
<Button size="compact" />       // 28px, smaller text/icon/padding
<SizeProvider size="compact">   // a whole region, popups included
  <Button />                    // → compact
  <Button size="default" />     // explicit prop wins
</SizeProvider>
```

Resolution order: explicit `size` prop → nearest `SizeProvider` → `default`. Icon-only buttons use `icon` / `icon-compact`. shadcn's other size values are accepted as aliases (§4.3).

**Mechanism.** Size tokens are CSS custom properties: defaults on `:root`, overridden under `[data-size="compact"]` (`data-size` is the attribute shadcn's own components already use). Components size themselves only through these tokens, so it works in server components and the docs panel can flip it live. Token names follow the keys Fluid's `useSize()` returns: `control`, `gap`, `icon`, `text`, `field` (e.g. `h-(--control)`). Fluid exposes these through JS, not CSS variables, so the CSS variable form is ours; the names are Fluid's. `SizeProvider` sets `data-size` on its region and exposes the value through React context. **CSS does not reach popups** (they render outside the region), so every popup component reads the context and sets `data-size` on its own popup element. A component's own `size` prop sets `data-size` on itself.

**Size tokens** (px). Values recreated from Fluid's documented ladder; compact rows are 5 + 18 + 5 = 28:

| Token | Default | Compact | Source |
|---|---|---|---|
| Control height | 36 | 28 | Fluid (= shadcn Vega/Mira, which confirms the numbers) |
| Control horizontal padding | 12 | 10 | Fluid |
| Row vertical padding | 8 | 5 | Fluid (8+20+8 = 36, 5+18+5 = 28) |
| Gap | 8 | 4 | Fluid |
| Icon | 16 | 14 | Fluid |
| Body text | 13 | 12 | Fluid type scale (§6.7) |
| Checkbox box | 16 | 14 | Fluid (1.5px border; 5px / 4px radius) |
| Popover / dialog padding | 16 / 24 | 10 / 16 | Reference only: observed in shadcn's Vega vs Mira styles |
| Card spacing / field gap | 24 / 12 | 16 / 8 | Reference only: same |
| Table rows | 36 | 28 | Fluid (rows sit on the control ladder). Header height: no source, tune in Phase 4 |
| Calendar cell | 32 | 24 | Reference only: shadcn Vega vs Mira |

**Rules**
- **One control height.** Buttons, inputs, select triggers, toggles, tabs, and menu/select/command/sidebar rows share `--control`, so a popup row lines up with its trigger (Fluid).
- **Scaled by size:** all controls, rows, tables, sidebar, badge, calendar, checkbox (Fluid), and the paddings and gaps above. Radio and switch: follow Fluid's components when ported.
- **Touch (my call):** on `pointer: coarse`, `compact` falls back to `default`, and editable fields keep 16px text at any size (prevents iOS zoom on focus).
- Rejected: shrinking Tailwind v4's `--spacing` base under a compact region. It's one line, but it also shrinks layout margins and produces fractional pixels (breaks the whole-pixel rule).

### 6.5 Tokens: Tailwind primitives → shadcn-named semantic tokens

**Tier 1, primitives.** Tailwind's own scales: colour palettes (incl. `black`/`white`), `--spacing` (4px), text scale, radius. Plus what Tailwind has no primitive for: Fluid's type sizes and line heights (13px, 11px, …) and the brand colour the user picks.

**Tier 2, semantic.** The only tokens components may use.

**From shadcn** (names and meanings exactly as shadcn's theming docs define them; values ours):

| Token | shadcn meaning | Value source |
|---|---|---|
| `background` / `foreground` | App background and default text | Fluid surface 1 / Fluid foreground |
| `card` / `card-foreground` | Card surfaces | Fluid (cards sit on their substrate) |
| `popover` / `popover-foreground` | Floating surfaces | Fluid surface ladder via `Elevated` (§6.6) |
| `primary` / `primary-foreground` | High-emphasis actions and brand surfaces | **The brand colour** (user's choice; departs from Fluid, whose primary is dark). `primary-foreground` is black or white, whichever reaches 4.5:1 on the brand colour (my call; Fluid's default `#6B97FF` only reaches ≈2.8:1 with white text, so it gets black). The docs flag any brand pick where neither reaches 4.5:1 |
| `secondary` / `secondary-foreground` | Lower-emphasis filled actions | Fluid |
| `muted` / `muted-foreground` | Subtle surfaces, secondary text | Fluid |
| `accent` / `accent-foreground` | Hover/active surfaces | Fluid (it keeps shadcn's `accent` too: `#e5e5e5` / `#525252`) |
| `destructive` | Errors, destructive actions | Fluid |
| `border` | Borders and separators | Fluid: `foreground` at 12% |
| `input` | Form control borders | Fluid: `#e5e5e5` / `#404040` |
| `ring` | Focus rings | **The brand colour** (user's choice), same as `primary`. Fluid keeps `ring` grey and adds a separate `--focus-ring` for its accent; we fold that into `ring`, so the brand picker changes every focus ring |
| `chart-1 … 5`, `sidebar-*` | As shadcn | Fluid / tune |
| `radius` + derived `radius-sm … 4xl` | Corner scale | shadcn's derivation; nested corners use Fluid's `nestedRadius()` |

**From Fluid** (shadcn has no equivalent):

| Token | Fluid meaning |
|---|---|
| `surface-1 … 8` | The elevation ladder (§6.6) |
| `shadow-surface-1 … 8`, `shadow-2-inset`, `shadow-3-inset` | Shadow recipe per level |
| `--overlay`, `hover`, `selected` | Neutral overlay tint (black on light, white on dark); hover 4% / 6%, selected 7% / 10% (light / dark). Fluid also has `active`, `tint`, `tint-hover`, `destructive-light`; add them in Phase 4 only if a component needs them |
| `z-sticky` 30, `z-overlay` 40, `z-modal` 50, `z-popover` 60, `z-tooltip` 70 | Stacking |
| `--fs-<role>`, `--lh-<role>` | Type scale (§6.7) |

**Theme switching (Fluid's approach):** colours are written once with CSS `light-dark()` and the theme is switched with `color-scheme`, so a docs preview can show light and dark side by side. `light-dark()` only takes colours, so shadows switch via a `.light`/`.dark` class. The brand colour is declared on `:root` only, never inside a light/dark subtree (that breaks forced-theme previews); shades are mixed from it with `color-mix(in oklab, …)`.

**Deriving Fluid's values from Tailwind primitives (my call, not a naming decision):** Fluid writes its surface ladder as literal hex. Only `#fafafa` (neutral-50) and `#171717` (neutral-900) are Tailwind values; the dark steps (+7 per channel up to `#484848`) can be reproduced by mixing white into neutral-900 **in sRGB** (≈3% per level). If this proves fiddly, use Fluid's literal values as custom primitives.

**Not adopted (no source in shadcn or Fluid):** status colours beyond `destructive` (success/warning/info) and role-named layout spacing tokens. To be decided by the user if needed.

### 6.6 Surfaces, borders and focus

**The surface ladder is relative (Fluid).** Components never pick a fixed level. `<Elevated offset={n}>` reads the level it sits on (via React context, which reaches popups) and lifts from it: **+2 for menus, popovers and selects, +4 for dialogs**, capped at 8. `shadowLevel` can be set separately so a dropdown keeps the same shadow weight at any depth. Hover and selected are overlays (`hover`, `selected`) on the current level.

**Shadows (Fluid):** layered recipes with doubling offsets (1, 3, 6, 12, 24, 48, 96px). Light: level 1 is a 1px ring, higher levels add drop layers. Dark: inner top highlight and inner ring brightening with level, plus an outer dark ring from level 3. Inset variants for levels 2–3.

**Borders: a conscious choice.** Components don't add frames you didn't ask for. In composites you may put a border on **anything except a Card** (a Card already has its edge).

| What | Default | Source |
|---|---|---|
| Floating surface (menu, popover, select, dialog, toast) | `Elevated` → `shadow-surface-N` (edge included) | Fluid |
| Card | shadcn's ring edge: `ring-1`, coloured by the `border` token. No drop shadow (only floating things get shadows) | shadcn draws `ring-1 ring-foreground/10`; binding it to `border` is my call so the card edge follows the token |
| Form control (Input, Textarea, Select trigger) | `border border-input`, fixed at rest | shadcn |
| Checkbox | 1.5px border | Fluid |
| Table rows, separators, accordion items | `border` (`border-b` etc.), as shadcn draws them; table row borders fade under the hover highlight | shadcn + Fluid |
| **Anything else, in composites** | **No border unless you add one:** `border border-border` (or `border-input`) | shadcn tokens |

**Focus:**
- Form controls: the border **darkens to `foreground` at 40%**; no ring (Fluid).
- Menus, selects, command lists: **no ring**; the highlighted row is the focus indicator (Fluid).
- Everything else: a **1px `ring`** in the brand colour (Fluid's width, shadcn's token), **drawn with a small gap from the element** (my call). Without the gap, a ring in the brand colour is invisible on a brand-coloured primary button.

**Forced colours (Windows High Contrast) removes box-shadows**, so the Card ring and `Elevated` edges would vanish. Both add a transparent 1px outline, which forced-colours mode makes visible. (This is a platform fact, not a Fluid or shadcn rule.)

### 6.7 Typography
Six roles (display, title, subtitle, body, caption, micro), each with a default and a compact step, accessed through `typeClass()` / the size context. No raw `text-[13px]` or `text-sm` in components. Two text colours plus red for errors. Weight is paired with optical size (400/opsz 14, 550/opsz 18, 700/opsz 25). Editable fields are ≥16px on touch. A `.typeset` prose class. Fluid's stylistic rules (no uppercase, no letter-spacing, no eyebrow labels) **are adopted as defaults in `rules/global.md`**, and consumers can override them.

### 6.8 No shadcn theme: Compfolio's own style file
shadcn's Base UI source puts all styling behind named hook classes (`cn-button`, `cn-button-size-default`, `cn-input`, …). Each shadcn style (Vega, Mira, …) is just a CSS file filling those hooks. Compfolio writes **its own** `system/tokens/style.css` that fills every hook from semantic tokens only. No shadcn style values or colour themes are used. How the hook classes are resolved in registry output (shipping the CSS vs inlining the classes per component) is left to the builder.

### 6.9 Third-party engines (my call)
Phase 1 imports whatever shadcn's Base UI flavour ships, including its third-party engines (Sonner, Vaul, cmdk, react-day-picker, recharts, embla, input-otp, resizable panels). Each one's motion-lint exemptions are listed in its `meta.json` (`lintExempt`), not hard-coded in the checks. Replacements are decided per component in Phase 4. The known candidate is **Command**: cmdk's own highlighted item conflicts with fluid hover, so in Phase 4 it is either rebuilt on Base UI + fluid hover, or left on cmdk with fluid hover off and a note in its `AGENTS.md`.

### 6.10 Scrollbars and reveal
Thin custom scrollbars on Base UI ScrollArea, with `scroll-fade` edge masks, and native scrolling on touch. Reveal is CSS-only (`reveal-landing`, `reveal-product`, `reveal-items`, `reveal-swap` for skeleton → data with a 160ms grace period).

## 7. Agent rules and enforcement

### 7.1 Layers and precedence
1. `rules/global.md` (+ `rules/motion.md`): library-wide
2. `system/*/AGENTS.md`: System pieces
3. `ui|composites/<name>/AGENTS.md`: per component (when to use, when not to, variants, gotchas)
4. **Consumer overrides** (in the consumer's project, never shipped by the library):
   - `.compfolio/overrides/global.md`
   - `.compfolio/overrides/<name>.md`

Later layers win on conflict. Merged output keeps each layer under a labelled heading, so an agent can see where a rule came from.

### 7.2 Distribution to consumers
- Each registry item installs its rules as a file at `.compfolio/library/<name>.md`. The library owns this file and overwrites it on update (`--overwrite`).
- Overrides live in `.compfolio/overrides/`, which the library never writes to. So updates never touch the consumer's rules.
- A registry item `compfolio-rules` installs `rules/global.md` → `.compfolio/library/rules/global.md` and `rules/motion.md` → `.compfolio/library/rules/motion.md`, plus `.compfolio/README.md`, which explains the layers and gives the one line to add to the consumer's own `AGENTS.md`/`CLAUDE.md`. It **never writes the consumer's `AGENTS.md`**, because shadcn overwrites rather than appends.
- The lint config (§7.3) ships the same way, and consumers extend it and turn rules down or off in their own config, mirroring rule overrides.

### 7.3 Enforcement
The strongest check is making wrong classes not exist; lint catches the rest.

| Check | Tool | Catches | Message points to |
|---|---|---|---|
| **Remove Tailwind defaults from the theme** | Tailwind v4 `@theme` | Default colour utilities, font sizes and durations produce no CSS (`bg-blue-500`, `text-sm`, `duration-300` don't exist). Primitives remain available as CSS variables | — |
| Unknown classes | `eslint-plugin-better-tailwindcss` `no-unknown-classes` | Classes that aren't tokens, typos | nearest token |
| Primitives / raw sizing in components | same plugin, `no-restricted-classes` (only `ui/`, `composites/`) | primitive colour classes, `h-9`, `px-2.5`, `gap-1.5`, icon `size-4` | semantic/size tokens |
| Arbitrary values | same | `text-[13px]`, `bg-[#fff]`, `h-[37px]`, ad-hoc overlay alphas | named tokens |
| Fixed surfaces | same | `bg-surface-N`, `shadow-surface-N` written directly in `ui/` | `<Elevated>` |
| Borders | same | Border colours other than `border-border` / `border-input`; a border added to `Card` (it already has its edge); drop shadows outside `Elevated` | §6.6 table |
| Text opacity | same | `text-foreground/60` and similar (Fluid: two text colours, no opacity steps) | `muted-foreground` |
| Motion in code | small custom ESLint rule | literal `transition={{ duration: … }}`, ease-in, `transition-all` | `spring.*` tiers |
| Raw values in CSS | Stylelint | hex/rgb colours, hand-written durations/easings in `.css` outside `system/tokens/` | `var(--…)` tokens |
| Layers | `eslint-plugin-boundaries` | ui importing composites, system importing ui | — |
| Accessibility | `eslint-plugin-jsx-a11y` + axe in the docs | missing labels/roles | — |
| Structure | `scripts/check.ts` | missing files, invalid `meta.json`, layer violations | — |
| Popups forward size and surface level | unit test per popup component | a popup that ignores `data-size` or the surface context | — |

Not linted because something else already covers it: hover gating (Tailwind v4's `hover:`), `size` values (TypeScript).

**Where it runs:** editor, pre-commit (staged files), CI (everything), and the MCP `check_component` tool, so agents hit the same rules before writing a file. **Every message names the fix**, so an agent can correct itself.

**Gotcha:** `tailwind-merge` (used by `cn()`) doesn't know custom token names and would treat e.g. `text-body` as a colour and drop it. Its config must be extended with the token groups.

### 7.4 How real the consumer path is now (my call)
The user isn't sharing this yet, so Phase 5 targets **the user's own other projects**: a registry served by the local docs server, and the MCP server run by path or `pnpm dlx` from the repo. No npm publishing and no public hosting. To keep "could go public" honest, Phase 5 adds `fixtures/consumer/` and a script that exercises install → add override → update → verify the override survived, and that `get_component` merges the layers correctly. Consumers do not receive `.examples.tsx` through the registry; the MCP fetches examples from the registry server instead (`/r/<name>.examples.json`, generated alongside each item).

## 8. Docs site (`apps/docs`)

Next.js app, built **with the library's own components** (dogfooding). It follows Fluid's three-column layout.

**Left sidebar:** search (⌘K, using the library's command menu), Introduction, Changelog, **System** (one page per System piece, plus Tokens), **UI** (all ui components, alphabetical, with a status dot for `stock`/`personalised`), **Composites**. Generated from the folders.

**Centre, component page (top to bottom):**
1. Title, description, prev/next, status badge, Figma link (if `figmaUrl`)
2. Install block with copy buttons (shadcn CLI command and "Copy prompt" for agents)
3. **Playground**: Preview / Code tabs, rendering the first example with live props from the right panel
4. One section per named export in `*.examples.tsx`, each with Preview / Code tabs and an **a11y badge** (axe-core; click to see violations)
5. **Size matrix** (for every component with a `size` prop or size-scaled parts): default and compact side by side, popups opened where relevant
6. API reference table generated from TS types (react-docgen-typescript or equivalent)
7. **Agent rules**: the rendered `AGENTS.md`

**System pages** get interactive demos where they explain the idea, e.g. Surfaces shows the ladder nesting (a slider choosing which slice of levels to nest) and a dropdown inside a dialog; Tokens shows primitives → semantic mappings.

**Right panel:**
- Top, **"Make it yours"** (global, persists across pages): theme (light/dark/system), brand colour (sets `primary` and `ring`; `primary-foreground` follows by contrast), heading font, radius (shadcn's `--radius`; derived radii follow), size (default/compact), fluid hover on/off. It edits semantic token assignments live (never primitives), and "Copy install prompt/tokens" exports the result.
- Bottom, **Playground controls** for this page, generated from props (enums → selects, booleans → toggles, strings → inputs), grouped into props and state.
- Viewport width toggle (mobile/tablet/desktop) and a light/dark side-by-side toggle on the preview frame.

**Machine-readable outputs:** every page also at `<url>.md`; `/llms.txt` (index) and `/llms-full.txt` (all pages). These are generated by `build-llms.ts` from the same folders.

### 8.1 Docs site layout, version 2 (decided 2026-11-26; built in Phase 4)

This replaces the column-by-column layout above where they differ. Phases 2–3 built the version above with stock shadcn looks; Phase 4 moves it to this one.

Four regions: **top bar**, **left sidebar**, **centre page**, **right panel**.

**Top bar:** brand logo (KIV), theme toggle (system/light/dark; moved here from "Make it yours", not repeated there), search (⌘K). An "Add new" button only arrives with Phase 7 (create from a Figma link): no dead button before then.

**Left sidebar:** collapsible sections, generated from the folders:
- **Getting started:** Introduction, Changelog, **Rules** (renders `rules/global.md` and `rules/motion.md`, plus the lint rules and their messages generated from `packages/lint`, so the page can't drift from the code).
- **Showcase** (KIV: waits until composites exist; Fluid's showcase tab is the reference only).
- **System**, **Components** (the `ui` layer), **Composites**.
- Theme selector: later (themes per project, §14).

**Centre page (components):**
1. Page name with prev/next arrows (as built in Phase 2), status, Figma link.
2. Install command directly under the name.
3. Tabs: **Playground · API · Rules · Edit**.
   - **Playground:** toggle **Single** (one live instance driven by the right panel's controls) / **Variants** (the examples from `*.examples.tsx`, i.e. today's example blocks), plus a **Code** view with copy, plus an **Inspect** toggle that overlays part names (`data-slot`), spacing, and which token each value comes from. Viewport, light+dark, size matrix and a11y badge stay as preview tools.
   - **API:** the props table.
   - **Rules:** the piece's merged agent rules (moved from the bottom of the page; too long for the right panel).
   - **Edit:** the token-bound inspector (below). Per-component design overrides (KIV) use the same patch format.

**Right panel:** two tabs:
- **Styler** (global, persists across pages; today's "Make it yours"): brand colour, radius, size, font (below), fluid hover. Copy tokens / Copy install prompt.
- **Controls** (per component; the default tab on component pages): variant/prop controls for the Playground.

**Edit: a token-bound inspector, not a canvas editor.** There is no free-form (Paper-style) canvas: free dragging produces raw values that break the token rules, turning canvas edits back into component code is the hard part, and Figma both ways (Phases 6–7) is the visual editor. Instead:
- The stage shows the live component in its variants, with pan/zoom.
- Clicking a part (`data-slot`) lists its properties as tokens (spacing step, size token, colour token, radius). Values change only by picking another token; a raw value is an explicit escape hatch that lint reports.
- The result is a patch to that piece's style hook (`style.css` `cn-*` rule) or variant, shown as a diff. First: "Copy as agent prompt". Later: "Apply" (a development-only local write that flips `status` to `personalised` and runs lint).

**Font selector (Styler):** a curated list (about 10 fonts, not every Google font), mapped to Tailwind's `--font-sans` / `--font-mono` and shadcn's heading-font hook (`cn-font-heading`); no new token names. Fonts load on demand in the docs; Copy tokens adds the font variable and an install line for the project. Today there are no font tokens (system font stack). Caveat: the type scale is in px per role, so fonts with a different x-height look a size off; CSS `font-size-adjust` can correct that later.

**Icons:** today every stock component imports `lucide-react` directly (64 files). shadcn's convention for choosing a library per project is `iconLibrary` in `components.json` plus source written with shadcn's `<IconPlaceholder lucide=… phosphor=… …>` element, which the CLI rewrites on install (checked in shadcn 4.23.0: it only rewrites `IconPlaceholder`; direct `lucide-react` imports pass through unchanged). Decided 2026-11-28: Lucide only (shadcn's default); per-project icon libraries (re-importing with the placeholder form kept) only if a project needs one. The library is an install-time choice, not a live Styler switch (that would bundle every library into the docs).

### 8.2 Your own sidebar sections and semantic search (decided 2026-12-04)

**Sections are labels, not folders.** The folders (`system/`, `ui/`, `composites/`) stay architecture: they decide what a piece may import (lint layer rules), where its files install (`meta.json` targets), and how the registry, MCP server and docs find it. Sidebar sections are presentation on top:

- Each piece's `meta.json` gets shadcn's `categories` field (the section it shows under). A small sections file in the repo holds the list and order of user sections (until auth; then per user).
- Moving a component to another section changes its label only. Nothing moves on disk, so imports, lint, the registry and git history are untouched. Consumers see the same categories through the registry.
- Two fixed, locked sections hold the library: **System** and **Components** (shadcn's wording). Library pieces stay there, so shadcn updates stay predictable. User sections sit below them; only components the user made can be moved between sections.
- Not "Primitives": that word already means Tailwind's raw values in our tokens (`primitives.css`), and Base UI uses it for unstyled parts.
- **Layer: corrected 2026-12-04.** The earlier idea that a piece's layer can be derived from its imports doesn't hold: shadcn's `ui` pieces import each other, and imports can't tell `system` from `ui` (28 of 76 current pieces would "derive" differently). Imports only give a minimum layer (importing `ui` → at least `ui`; importing a composite → `composite`), which the lint layer rules already enforce. Decided 2026-12-05: user-made pieces default to `composite` (`composites/<name>/`), since they are usually built from library components; the user can say a piece is really a building block and make it `ui` or `system` instead. Lint enforces what each layer may import.
- Sections are managed with `pnpm section add | rename | remove | move` (built 2026-12-04), which Claude can run; editing from inside the docs is a later local (development-only) feature, like Edit's "Apply". The hosted site shows the result read-only.

**Search finds by meaning, but exact names win.**

1. **First: keywords + fuzzy matching.** Each piece lists alternative names under shadcn's free-form `meta` field in `meta.json` (e.g. Badge: pill, tag, chip; Tabs: segmented, view switcher). Search matches names, keywords and descriptions; exact name matches rank first, related pieces follow under "Related" (searching "switch" shows Switch, then Tabs and Toggle Group). Works offline and on the hosted static site.
2. **Later: a "describe what you need" box**, separate from search: a plain-language need ("choose one of a few views") returns a few pieces, each with one sentence on when to use it. Backed by Claude (Haiku) over the catalog through a small server function (a Cloudflare Worker next to the hosted site); it reuses what the MCP server knows. (The MCP server's `search_components` tool already exists for keyword search — built 2026-12-04 — and would gain the describe mode then.)
3. Embedding search is not planned: it still needs a model at query time and a third-party embeddings provider; revisit only if keywords + the describe box fall short.

Sequencing: a small docs-site phase of its own, after Phase 4c (or before it if wanted sooner); it does not depend on the styling pass.

## 9. Registry

`build-registry.ts` writes a shadcn-compatible `registry.json` and `public/r/<name>.json`, served by the docs app. Each item carries: source files, npm deps, `registryDependencies` (from `meta.json`), and the rules file (§7.2). The token files and style file ship as their own items that every component depends on. Namespace: `@compfolio`. Private and local for now, served from the local docs server. Public hosting later.

## 10. MCP server (`packages/mcp`)

TypeScript MCP SDK, stdio first (HTTP later).

**Content source:** in this repo it reads the folders directly. In a consumer project it reads the installed `.compfolio/library/` files plus the registry URL (for source/examples). It always reads `.compfolio/overrides/` from the working directory.

Tools:
- `list_components({ layer?, status? })`
- `get_component(name)` → merged rules (global → system deps → component → overrides, labelled) + source + examples + meta
- `get_tokens()` → semantic tokens with their primitive mappings and the "what to use" tables (e.g. §6.6 borders)
- `get_rules()` → merged global rules including overrides
- `search_components({ query })` → keyword search with exact names first (added 2026-12-04, §8.2)
- later: `check_component(code)` → runs the §7.3 checks on a snippet

## 11. Figma (later phases)

**Code → Figma ("build this in Figma"):** driven through Claude Code with the Figma MCP (it can write to Figma):
1. Tokens → Figma variables, matching the two tiers: a **Primitives** collection, and a **Semantic** collection with two mode sets, **light/dark** and **default/compact**. Shadows become effect styles per level.
2. Each ui component → a Figma component with variants bound to the semantic variables.
3. Code Connect mapping back to the code folder, with `meta.json.figmaUrl`/`codeConnect` filled in.

Hover and motion do not carry over. Feasibility and quality are **unproven**, so this phase starts with a spike on 2–3 components before committing to the full set.

**Figma → code** (`pnpm import <figma-url> [--name] [--layer composite]`, `--resync <name>`): as in the brief. Pull context, variables and a screenshot. Reuse Code-Connected instances as library components. Map variables to semantic tokens and flag anything unmapped. Generate the folder. Run `check`. Show a screenshot diff if feasible. Depends on the code → Figma phase existing, so the Code Connect mappings are there.

The Figma MCP needs authorising (`/mcp`) before these phases.

## 12. Phases (stop for review after each)

1. **Scaffold + System foundations + import.** `git init`, pnpm workspaces + Turborepo, Next.js docs shell, primitive and semantic tokens, Compfolio's own `style.css`, the System foundations recreated from Fluid's principles (motion tiers, type scale, sizes, surfaces/`Elevated`), `rules/global.md` + `rules/motion.md`, `import-shadcn.ts`, and every shadcn Base UI component imported as `status: "stock"` with at least one example each. Stock components are already styled from semantic tokens (via `style.css`), but not yet personalised in behaviour.
2. **Docs site.** Everything in §8, plus `.md` pages and `llms.txt`.
3. **Checks.** §7.3: theme restrictions, ESLint/Stylelint, custom rules, `check.ts`, pre-commit hook, CI config.
4. **Personalise.** Includes moving the docs site to the layout in §8.1. First recreate the behaviour pieces of the System from Fluid's principles: fluid hover (§6.3), scrollbars and reveal (§6.10). Then apply the System to components in batches (motion tokens, fluid hover on lists/menus/tabs, sizes, `Elevated`, typography). Write `AGENTS.md` for each. Flip `status` to `personalised`.
5. **Registry + MCP**, including consumer override layering and the fixture consumer (§7.2, §7.4, §10).
6. **Code → Figma** (spike first).
7. **Figma → code** import, tested on a real header.
8. **Polish.**

## 13. Left to the builder

- Monorepo wiring of the `@/` aliases across `system/`, `ui/`, `composites/` and `apps/docs`
- Props extraction library and playground control mapping details
- Test setup (unit tests for hooks such as fluid hover, size resolution and surface context; visual/a11y tests)
- Pre-commit tool (lefthook/husky) and CI provider
- How `import-shadcn.ts` sources components and examples (shadcn CLI into a temp project vs. reading the shadcn registry source), and how the upstream hash is computed. It imports the Base UI component source with its `cn-*` hook classes intact; it does **not** take any shadcn style's values
- How `cn-*` hook classes are resolved in registry output (§6.8)
- The CSS `linear()` approximation for each spring tier
- Shadow and token values: start from Fluid's observed values (shadow colour `#0000000f`; dark highlights `#ffffff03`–`#ffffff0f`; dark rings `#ffffff05`–`#ffffff0f`; dark drop `#0000002e`; `border` = foreground 12%; `input` = `#e5e5e5` / `#404040`), rebuilt rather than copied
- Default brand colour: Fluid's `#6B97FF` (applied to `ring`)

## 14. Decided directions for later phases (2026-11-25)

- **Who it's for:** the user first, across their own projects. Auth comes later; when it does, themes and other state are stored per user.
- **Themes per project** (shadcn's term, `registry:theme`): a project gets its own theme file, holding only the tokens it overrides on top of the base theme (radius, brand, default size, …). Components are identical across projects; only the theme file differs. Stored as files in the repo (`themes/<project>.json`) until auth exists.
- **Updates follow shadcn's copy-in model:** a project re-runs `shadcn add … --overwrite` to take library changes. No runtime sync.
- **"Make it yours" exports** a theme file (installable as a `registry:theme` item). The same theme file also generates the Figma variables (Phase 6).
- **Categories:** `meta.json` gains shadcn's `categories` field for sidebar grouping; the layers (system / ui / composites) still decide imports. Superseded 2026-12-04 by §8.2: user-defined sections on top of categories; user-made pieces default to the composites layer, with the user able to choose ui or system for a building block (decided 2026-12-05).
- **Creating components:** Figma link first (Phase 7). Pasted code and AI chat are deferred. If added, pasted code is reference only (rebuilt from library components, never kept), and creation runs through Claude Code + the Compfolio MCP server before any in-app chat.
- **Figma ↔ Compfolio goes through the agent** (2026-11-26): the Compfolio MCP server and Figma's own MCP server are both connected to Claude; MCP servers don't call each other. Figma → code (Phase 7): the agent reads a frame through Figma's MCP and asks Compfolio's MCP which components, tokens and rules to use. Code → Figma (Phase 6): the agent reads tokens/components from Compfolio's MCP and writes variables/components through Figma's MCP; Code Connect (`meta.json` `codeConnect`) links them back.
- **Figma access confirmed** (2026-11-25): the official Figma MCP server is connected in Claude Code with a Full seat on two teams, so reading from and writing into Figma both work for files those teams own.
