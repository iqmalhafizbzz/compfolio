# Phase 1 — Scaffold, shadcn import, System foundations — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Order (user's choice): import first.** Scaffold → import shadcn → bare docs shell (unstyled, error checks only) → tokens → motion/type → sizes → surfaces → `style.css` → rules. Each System task wires its CSS and browser checks into the shell as it lands.

**Goal:** A pnpm monorepo where Compfolio's own System foundations (motion tiers, type scale, sizes, surfaces, recreated from Fluid Functionalism's principles), the token files (shadcn names, brand on `primary`/`ring`), Compfolio's `style.css`, and every shadcn Base UI component (imported as `status: "stock"` with examples) live in one-folder-per-piece form, and a bare Next.js docs shell renders every example in light/dark and default/compact without errors.

**Architecture:** Each System piece and each ui component is a folder with source, `*.examples.tsx`, `AGENTS.md` and `meta.json`. `meta.json.files[].target` (shadcn registry-item convention) is the single source for the `@/…` import aliases: a generator writes them into `tsconfig.paths.json`. shadcn code is pulled by a pinned-commit script; the System is written fresh, test-first, from the values and rules in the spec.

**Tech Stack:** pnpm 12 workspaces, Turborepo 2, Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4.3 (`@tailwindcss/postcss`), `@base-ui/react` 1.9, `motion` 14, `lucide-react`, `class-variance-authority`, `tailwind-merge` 3, `tw-animate-css`, zod 4, tsx, Vitest 5 + Testing Library, Playwright 1.65.

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` (Phase 1 = §12 item 1; System = §6; structure = §5; tokens = §6.5–6.6).

## Global Constraints

- **Clean-room for Fluid.** Do not open, fetch or copy anything from Fluid's source (`github.com/mickadesign/fluid-functionalism` `registry/`, `public/r/*.json`, `app/`, or the site's `/r/*.json`). Use only the values and rules written in the spec and in this plan. Rules go into our files in our own words.
- **shadcn is the base.** Its code is copied from `shadcn-ui/ui` @ `055aa6b7837b1808456a24beb4c97a677864aa82` (`apps/v4/registry/bases/base/…`, `apps/v4/registry/styles/style-vega.css`). Licence duty: shadcn's MIT notice once, in `THIRD_PARTY_NOTICES.md` at the repo root. No per-file headers.
- **No invented names:** token, prop and convention names come from shadcn first, then Fluid (spec §1). Script-internal helper names are fine.
- **No shadcn theme/style values;** shadcn token **names** are used (spec §6.5).
- Versions (latest at 2026-11-25): next 16.4.6, react/react-dom 19.3.1, tailwindcss + @tailwindcss/postcss 4.3.5, @base-ui/react 1.9.0, motion 14.14.0, turbo 2.11.13, typescript 7.0.2 (if Next 16's type-check rejects TS 7, use the newest 6.x and say so in the commit), vitest 5.1.1, @playwright/test 1.65.1, zod 4.1, tsx 4.23. Node 24. pnpm via `corepack enable pnpm`.
- Brand colour default `#6B97FF`, on `--primary` and `--ring`; `--primary-foreground` by contrast (spec §6.5).
- Sizes: only `default` | `compact` (spec §6.4).
- Phase 1 components stay `status: "stock"`. Fluid hover, scrollbars and reveal are **Phase 4** (spec §12).
- Tailwind defaults are not stripped in Phase 1 (Phase 3).
- Next must compile files outside `apps/docs`: `turbopack.root` = repo root, and `@source` lines for `../../system` and `../../ui` in the docs CSS.

## Review Focus

1. **Re-running the import over personalised work.** `import-shadcn` must skip any `ui/<name>/` whose `meta.json.status` is not `"stock"`. Test in Task 2.
2. **A network or upstream failure mid-import.** A 404 or a missing example aborts before anything in `ui/` changes (temp dir, swap at the end). Test in Task 2.
3. **Forced-theme previews.** A `.light` subtree inside a dark page resolves light values, and `--primary`/`--ring` don't reset there. Tests in Task 4 (CSS and browser).
4. **A brand colour with poor contrast.** `pickForeground` picks the better of black/white and reports when neither reaches 4.5:1 (`#808080`). Test in Task 4.
5. **Popups and nesting.** An `Elevated` inside an `Elevated` keeps climbing and caps at 8; a size region's value is readable by a popup via context. Tests in Tasks 4 and 5.

---

## File Structure

```
package.json, pnpm-workspace.yaml, turbo.json, tsconfig.base.json, tsconfig.paths.json (generated), vitest.config.ts, .gitignore, THIRD_PARTY_NOTICES.md
scripts/
  lib/meta.ts               MetaSchema + readMeta/listPieceDirs
  lib/fetch-pinned.ts       pinned raw-GitHub fetch (shadcn only) + atomic dir write
  lib/contrast.ts           pickForeground
  lib/spring-css.ts         springToCss
  lib/shadcn-transforms.ts  rewriteImports, convertExamples, replaceIconPlaceholders, collectDeps
  lib/style-codemod.ts      unwrapStyle, mapSizeUtilities
  gen-paths.ts, build-tokens.ts, import-shadcn.ts, build-style.ts, gen-examples-index.ts
system/
  utils/       utils.ts (cn)
  tokens/      primitives.css, semantic.css (generated), token-values.ts, style.css (generated), style-report.md
  motion/      springs.ts, motion.css (generated)
  typography/  type-scale.ts, typography.css
  sizes/       size-context.tsx, sizes.css
  surfaces/    surface-context.tsx, elevated.tsx, surface-classes.ts, shape.ts, surfaces.css
  (each folder also: AGENTS.md, meta.json, <piece>.examples.tsx)
ui/<name>/{<name>.tsx, <name>.examples.tsx, AGENTS.md, meta.json}
rules/global.md, rules/motion.md
apps/docs/  (app/layout.tsx, app/page.tsx, app/c/[name]/page.tsx, app/globals.css, components/example.tsx, components/preview-controls.tsx, generated/examples.ts)
tests/structure.test.ts, tests/e2e/smoke.spec.ts, playwright.config.ts
```

---

### Task 1: Monorepo scaffold, `meta.json` schema and path aliases

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `vitest.config.ts`, `.gitignore`, `scripts/lib/meta.ts`, `scripts/gen-paths.ts`
- Test: `scripts/lib/meta.test.ts`, `scripts/gen-paths.test.ts`

**Interfaces:**
- Produces:
  - `MetaSchema` (zod) / `type Meta`, fields as spec §5.1: `name`, `layer: "system"|"ui"|"composite"`, `status: "stock"|"personalised"|"experimental"|"deprecated"`, `description`, `deps: string[]`, `registryDeps: string[]`, `upstream: { source: "shadcn"; version: string; hash: string } | null`, `files: { path: string; type: string; target: string }[]`, `lintExempt: string[]`, `figmaUrl: string|null`, `codeConnect: unknown|null`, optional `links: Record<string,string>`.
  - `readMeta(dir: string): Meta` (throws naming the folder), `listPieceDirs(root: string): string[]` (every `system/*`, `ui/*`, `composites/*` dir with a `meta.json`).
  - `genPaths(pieces: { dir: string; meta: Meta }[]): Record<string, [string]>` — `@/` + target minus extension → `./<dir>/<path>`. Example: target `components/ui/button.tsx` in `ui/button` → `"@/components/ui/button": ["./ui/button/button.tsx"]`. Throws on a duplicate alias.
  - CLI `pnpm gen:paths` writes `tsconfig.paths.json`; `tsconfig.base.json` extends it.

- [ ] **Step 1:** `git init`; `corepack enable pnpm`; create root files. Root scripts: `test`, `typecheck`, `gen:paths`, `build:tokens`, `import:shadcn`, `build:style`, `gen:examples`, `e2e`. First commit: `git add BRIEF.md docs && git commit -m "docs: brief, design spec and phase 1 plan"`.
- [ ] **Step 2: Failing tests** — `readMeta` accepts a valid fixture, rejects `status: "done"` with the folder name in the message, rejects missing `files`; `genPaths` produces the button mapping above, maps `lib/springs.ts` in `system/motion` to `"@/lib/springs": ["./system/motion/springs.ts"]`, and throws `/duplicate alias @\/lib\/utils/`.
- [ ] **Step 3:** `pnpm test` → FAIL.
- [ ] **Step 4:** Implement to the interfaces.
- [ ] **Step 5:** `pnpm test` → PASS.
- [ ] **Step 6:** `git commit -m "chore: monorepo scaffold, meta schema, path alias generator"`

---

### Task 2: Import shadcn Base UI components into `ui/*`

**Files:**
- Create: `system/utils/utils.ts` (`cn` = clsx + tailwind-merge, target `lib/utils.ts`; Task 4 extends its merge config), `system/utils/{AGENTS.md,meta.json,utils.examples.tsx}`, `scripts/lib/fetch-pinned.ts`, `scripts/lib/shadcn-transforms.ts`, `scripts/import-shadcn.ts`, `THIRD_PARTY_NOTICES.md`, `ui/<name>/…` (generated), plus a `system/<hook>/` folder for any shadcn hook a component imports (e.g. `use-mobile`, target `hooks/use-mobile.ts`)
- Test: `scripts/lib/shadcn-transforms.test.ts`, `scripts/import-shadcn.test.ts`

**Interfaces:**
- Consumes: `MetaSchema`, `genPaths` (Task 1).
- Produces:
  - `fetchShadcn(path: string): Promise<string>` — raw GitHub at the pinned SHA; throws `FetchError` naming the path on non-200.
  - `writeDirsAtomically(entries: Map<string, Map<string, string>>, root: string): void` — temp dir, then rename; `root` unchanged if any write fails.
  - `rewriteImports(src)`: `from "cn"` → `"@/lib/utils"`; `@/registry/bases/base/ui/<x>` → `@/components/ui/<x>`; `…/hooks/<x>` → `@/hooks/<x>`; `…/lib/<x>` → `@/lib/<x>`; `…/components/example` → `@/components/example`.
  - `replaceIconPlaceholders(src)`: `<IconPlaceholder lucide="ArrowRightIcon" tabler=… hugeicons=… phosphor=… {...rest} />` → `<ArrowRightIcon {...rest} />` plus one merged `import { … } from "lucide-react"`; removes the `IconPlaceholder` import; throws naming the file if `lucide` is missing.
  - `convertExamples(src)`: removes the default-export wrapper; prefixes every remaining top-level `function X(` with `export `.
  - `collectDeps(src): string[]`: bare package imports, excluding `react`, `react-dom` and `@/…`.
  - `importShadcn(opts: { root: string; only?: string[] }): Promise<{ written: string[]; skipped: string[] }>` over the `registry:ui` items in `bases/base/ui/_registry.ts`: writes `<name>.tsx`, `<name>.examples.tsx` (from `examples/<name>-example.tsx`), `meta.json` (`layer: "ui"`, `status: "stock"`, `registryDeps`, `links` from `item.meta.links`, `files: [{ path: "<name>.tsx", type: "registry:ui", target: "components/ui/<name>.tsx" }]`, `upstream: { source: "shadcn", version: <sha>, hash: <sha256> }`), and an `AGENTS.md` stub (title, "Status: stock", links).
  - `THIRD_PARTY_NOTICES.md`: shadcn's MIT licence text (from `LICENSE.md` at the pinned SHA) under a heading naming `ui/*` and `system/tokens/style.css` as derived from shadcn/ui.

- [ ] **Step 1: Failing tests** — one fixture per transform rule; the IconPlaceholder case keeps `className="size-4"` and `data-icon="inline-end"`; missing `lucide` throws. `importShadcn` with `fetchShadcn` mocked: (a) existing `ui/button/meta.json` with `status: "personalised"` → `button` in `skipped`, files byte-identical; (b) a 404 for `examples/card-example.tsx` → rejects and `ui/` unchanged; (c) an item with no upstream example rejects naming it unless it is in `NO_UPSTREAM_EXAMPLE`, in which case a stub `export function Default()` rendering `<Name />` is written.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. `_registry.ts` is an array literal: strip the `shadcn/schema` import and evaluate it.
- [ ] **Step 4:** Run → PASS. `pnpm import:shadcn && pnpm gen:paths`; put the collected deps in `ui/package.json`; `pnpm install`; type-check `ui/*/<name>.tsx` (not examples yet; `@/components/example` arrives in Task 3) → 0 errors.
- [ ] **Step 5:** `utils.examples.tsx`: `MergeClasses` (shows `cn` output). Replace each `NO_UPSTREAM_EXAMPLE` stub with one real example using the component's documented props (`links.docs`).
- [ ] **Step 6:** `git commit -m "feat(ui): import shadcn Base UI components as stock"`

---

### Task 3: Docs shell that renders every example

**Files:**
- Create: `apps/docs/package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `app/globals.css`, `app/layout.tsx`, `app/page.tsx`, `app/c/[name]/page.tsx`, `components/example.tsx`, `components/preview-controls.tsx`; `scripts/gen-examples-index.ts`; `playwright.config.ts`; `tests/e2e/smoke.spec.ts`
- Test: `scripts/gen-examples-index.test.ts`, `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: aliases (Task 1); ui examples (Task 2). Later tasks add their CSS imports, controls and browser tests to this shell.
- Produces:
  - `genExamplesIndex(pieces): string` → module exporting `examples: Record<string, { layer: string; status: string; load: () => Promise<Record<string, React.ComponentType>> }>` (dynamic `import()` per examples file).
  - `Example`, `ExampleWrapper` (`apps/docs/components/example.tsx`): same props as shadcn's (`title?`, `className?`, `containerClassName?`), token classes only; alias `@/components/example` added in `apps/docs/tsconfig.json`.
  - Route `/c/[name]`: each named export in `<section data-example="<ExportName>">`. `/`: all pieces grouped by layer.
  - `PreviewControls`: theme light/dark/system (class on `<html>`). The size control is added in Task 6.

- [ ] **Step 1: Failing tests** — `genExamplesIndex` for two fake pieces contains `"button": { layer: "ui", status: "stock", load: () => import(` with the button examples path. `smoke.spec.ts` (Playwright against `next dev`): for every name in the index, `/c/<name>` shows ≥ 1 `[data-example]` and no `console.error`/`pageerror`, in `colorScheme` light and dark. (Components are unstyled until Task 8: this task checks import, compile and runtime errors only.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. `globals.css` starts as `@import "tailwindcss"; @import "tw-animate-css";` plus `@source "../../../system"; @source "../../../ui";`. Final import order once later tasks land: `system/tokens/primitives.css` (replaces the two imports), `semantic.css`, `system/surfaces/surfaces.css`, `system/sizes/sizes.css`, `system/typography/typography.css`, `system/motion/motion.css`, `system/tokens/style.css`. `next.config.ts`: `turbopack: { root: <repo root> }`. `layout.tsx` wraps the app in `<MotionConfig reducedMotion="user">`. Fix example failures (missing `"use client"`, a peer dep) in the component folder, not the docs app.
- [ ] **Step 4:** `pnpm gen:examples && pnpm typecheck && pnpm e2e` → PASS (typecheck now covers examples too).
- [ ] **Step 5:** `git commit -m "feat(docs): shell rendering every example with theme and size toggles"`

---

### Task 4: Tokens — primitives, shadcn-named semantic tokens, brand

**Files:**
- Modify: `system/utils/utils.ts` (from Task 2)
- Create: `scripts/lib/contrast.ts`, `system/tokens/token-values.ts`, `scripts/build-tokens.ts`, `system/tokens/primitives.css`, `system/tokens/semantic.css` (generated), `system/tokens/{AGENTS.md,meta.json,tokens.examples.tsx}`
- Test: `scripts/lib/contrast.test.ts`, `scripts/build-tokens.test.ts`

**Interfaces:**
- Produces:
  - Extend `cn`'s tailwind-merge config (in `system/utils/utils.ts`, created in Task 2) so `text-(length:--fs-<role>)` is a font-size class and `leading-(--lh-<role>)` a line-height class (spec §7.3 gotcha).
  - `pickForeground(bg: string): { color: "#000000"|"#ffffff"; ratio: number; passesAA: boolean }` (WCAG 2.x contrast).
  - `token-values.ts`: `colors: Record<string, { light: string; dark: string }>` and `brand: string`, with these starting values (Tailwind v4 neutral/red steps; tune in Phase 4):
    | Token | Light | Dark |
    |---|---|---|
    | `background`, `card` | surface-1 | surface-1 |
    | `foreground`, `card-foreground`, `popover-foreground`, `secondary-foreground`, `accent-foreground` | neutral-950 | neutral-50 |
    | `popover` | surface-3 | surface-3 |
    | `secondary`, `muted` | neutral-100 | neutral-800 |
    | `muted-foreground` | neutral-500 | neutral-400 |
    | `accent` | `#e5e5e5` | `#525252` |
    | `destructive` | red-600 | red-500 |
    | `border` | foreground at 12% | foreground at 12% |
    | `input` | `#e5e5e5` | `#404040` |
    | `primary`, `ring` | brand (`#6B97FF`), `:root` only | — |
    | `primary-foreground` | `pickForeground(brand).color` | — |
    | `surface-1 … 8` | `#fafafa`, `#fcfcfc`, then `#ffffff` ×6 | `#171717`, `#1e1e1e`, `#252525`, `#2c2c2c`, `#333333`, `#3a3a3a`, `#414141`, `#484848` |
    | `overlay` (RGB triplet) | `0 0 0` | `255 255 255` |
    | `hover`, `selected` | overlay at 4%, 7% | overlay at 6%, 10% |
    Radius: `--radius: 0.625rem` plus shadcn's derivation (`--radius-sm` = ×0.6, `md` ×0.8, `lg` ×1, `xl` ×1.4, `2xl` ×1.8, `3xl` ×2.2, `4xl` ×2.6). Z-index: `z-sticky` 30, `z-overlay` 40, `z-modal` 50, `z-popover` 60, `z-tooltip` 70.
  - `buildSemanticCss(values): string` — colours as `--x: light-dark(<light>, <dark>);` in `:root`; brand-derived tokens in `:root` only; `@theme inline { --color-<name>: var(--<name>); … }` so `bg-primary`, `bg-surface-3`, `bg-hover` etc. exist.
  - `primitives.css`: `@import "tailwindcss"; @import "tw-animate-css";`, `:root { color-scheme: light dark }`, `.light { color-scheme: light }`, `.dark { color-scheme: dark }`.

- [ ] **Step 1: Failing tests** — `pickForeground("#6B97FF")` → black, ratio 7.5 ± 0.1, `passesAA: true`; `pickForeground("#1e40af").color === "#ffffff"`; `pickForeground("#808080").passesAA === false`. `buildSemanticCss`: `--background: light-dark(#fafafa, #171717)` present; `--primary: #6B97FF` and `--ring: #6B97FF` appear only in `:root` and never inside `.light`/`.dark`; `--primary-foreground: #000000`; no `light-dark(` wraps a shadow value; `--color-surface-8: var(--surface-8)` in `@theme inline`. `cn("text-(length:--fs-body)", "text-(length:--fs-caption)")` keeps only the caption class.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; `pnpm build:tokens`; `pnpm gen:paths`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** `tokens.examples.tsx`: `Swatches` (every colour token as a labelled chip) and `SurfaceLadder` (`bg-surface-1 … 8`).
- [ ] **Step 6:** In `apps/docs/app/globals.css`, replace the two Tailwind imports with `primitives.css` + `semantic.css`. Add to `tests/e2e/smoke.spec.ts`: a `.light` box inside a dark page resolves `--background` to `#fafafa` and `--primary` to `#6B97FF`. `pnpm e2e` → PASS.
- [ ] **Step 7:** `git commit -m "feat(tokens): shadcn-named semantic tokens, brand on primary and ring"`

---

### Task 5: Motion tiers and type scale

**Files:**
- Create: `system/motion/springs.ts`, `scripts/lib/spring-css.ts`, `system/motion/motion.css` (generated by `build:tokens`), `system/motion/{AGENTS.md,meta.json,motion.examples.tsx}`, `system/typography/type-scale.ts`, `system/typography/typography.css`, `system/typography/{AGENTS.md,meta.json,typography.examples.tsx}`
- Test: `system/motion/springs.test.ts`, `scripts/lib/spring-css.test.ts`, `system/typography/type-scale.test.ts`

**Interfaces:**
- Produces:
  - `spring` (target `lib/springs.ts`): `spring.fast = { type: "spring", duration: 0.08, bounce: 0, exit: { duration: 0.06 } }`, `spring.moderate = { …0.16, bounce 0, exit 0.12 }`, `spring.slow = { …0.24, bounce 0, exit 0.16 }` (spec §6.1: slow has no bounce). `exitFallbackMs(tier): number` = exit duration in ms + 100.
  - `springToCss(name, tier): string` — `--spring-<name>-duration`, `--spring-<name>-ease` (CSS `linear()` sampled from the spring, ≥ 20 stops), `--spring-<name>-exit-duration`; plus `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` and `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`.
  - Type scale (target `lib/type-scale.ts`): `type TypeScaleRole = "display"|"title"|"subtitle"|"body"|"caption"|"micro"`; `typeScale: Record<TypeScaleRole, { default: [size: number, lineHeight: number]; compact: [number, number] }>` = display 28/34 (24/30), title 16/22 (15/20), subtitle 14/20 (13/18), body 13/20 (12/18), caption 12/16 (11/14), micro 11/14 (10/12). `typeClass(role, variant = "default"): string` → `text-(length:--fs-<role>) leading-(--lh-<role>)`; `fontWeights = { normal: { wght: 400, opsz: 14 }, semibold: { wght: 550, opsz: 18 }, bold: { wght: 700, opsz: 25 } }`.
  - `typography.css`: `--fs-<role>`/`--lh-<role>` px values on `:root` and their compact values under `[data-size="compact"]`.

- [ ] **Step 1: Failing tests** — `exitFallbackMs(spring.slow) === 260`; `spring.slow.bounce === 0`; `springToCss("slow", spring.slow)` contains `--spring-slow-duration: 0.24s` and `--spring-slow-exit-duration: 0.16s`, its `linear(` list starts at `0`, ends at `1`, and no stop exceeds 1 (bounce 0); `typeClass("caption")` === `"text-(length:--fs-caption) leading-(--lh-caption)"`; generated typography CSS has `--fs-body: 13px` in `:root` and `--fs-body: 12px` under `[data-size="compact"]`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (spring sampling: integrate a damped harmonic oscillator for the given duration/bounce, or use `motion`'s spring generator).
- [ ] **Step 4:** Run → PASS; `pnpm build:tokens && pnpm gen:paths`.
- [ ] **Step 5:** Examples: `motion.examples.tsx` → `Tiers` (three boxes toggling on `spring.fast/moderate/slow` via `motion/react`); `typography.examples.tsx` → `Roles` (each role at both steps).
- [ ] **Step 6:** Import `motion.css` and `typography.css` in the docs `globals.css`; `pnpm e2e` still PASS.
- [ ] **Step 7:** `git commit -m "feat(system): motion tiers and type scale"`

---

### Task 6: Sizes — `default`/`compact`

**Files:**
- Create: `system/sizes/size-context.tsx`, `system/sizes/sizes.css`, `system/sizes/{AGENTS.md,meta.json,sizes.examples.tsx}`
- Test: `system/sizes/size-context.test.tsx`

**Interfaces:**
- Consumes: `typeClass` (Task 5).
- Produces (target `lib/size-context.tsx`; names follow Fluid's documented API, spec §6.4):
  - `type SizeVariant = "default" | "compact"`.
  - `<SizeProvider size? defaultSize? children>` — controlled/uncontrolled; renders the context **and** `<div data-size={resolved} style={{ display: "contents" }}>`.
  - `useSize(): { variant: SizeVariant; control: number; px: number; itemPx: number; gap: number; icon: number; type: Record<TypeScaleRole, string> }` with default `{ control 36, px 12, itemPx 8, gap 8, icon 16 }`, compact `{ control 28, px 10, itemPx 6, gap 4, icon 14 }`.
  - `useSizeContext(): { size: SizeVariant; setSize(v: SizeVariant): void }`; `resolveSize(prop?: SizeVariant, context?: SizeVariant): SizeVariant` (prop → context → `"default"`).
  - `useSizeAttr(): { "data-size": SizeVariant }` (for popups in Phase 4).
  - `sizes.css`: `:root { --control: 36px; --px: 12px; --item-px: 8px; --gap: 8px; --icon: 16px }` and `[data-size="compact"] { --control: 28px; --px: 10px; --item-px: 6px; --gap: 4px; --icon: 14px }` (names = Fluid's `useSize` keys; no row-padding token: a row's vertical padding is derived as `(control − body line height) / 2` = 8 / 5); under `@media (pointer: coarse)` the compact block is not applied (spec §6.4 touch rule).

- [ ] **Step 1: Failing tests** (Testing Library) — inside `<SizeProvider size="compact">` a child gets `useSize().control === 28` and `useSizeAttr()["data-size"] === "compact"`; the wrapper div has `data-size="compact"` and `display: contents`; nested `<SizeProvider size="default">` inside compact gives 36; `resolveSize("default", "compact") === "default"`, `resolveSize(undefined, "compact") === "compact"`, `resolveSize() === "default"`; `useSizeContext().setSize("compact")` on an uncontrolled provider flips `data-size`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; `pnpm gen:paths`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** `sizes.examples.tsx` → `ControlHeights` (a 36px and a 28px box side by side).
- [ ] **Step 6:** Import `sizes.css` in the docs `globals.css`; add the size control (default/compact, wraps page content in `SizeProvider`) to `PreviewControls`. Add to `smoke.spec.ts`: switching to compact changes the computed `--control` inside the content from `36px` to `28px` without reload. `pnpm e2e` → PASS.
- [ ] **Step 7:** `git commit -m "feat(system): default/compact sizes"`

---

### Task 7: Surfaces — relative ladder, `Elevated`, shadows

**Files:**
- Create: `system/surfaces/surface-context.tsx`, `system/surfaces/elevated.tsx`, `system/surfaces/surface-classes.ts`, `system/surfaces/shape.ts`, `system/surfaces/surfaces.css`, `system/surfaces/{AGENTS.md,meta.json,surfaces.examples.tsx}`
- Test: `system/surfaces/surfaces.test.tsx`

**Interfaces:**
- Consumes: `cn` (Task 4), surface colour tokens (Task 4).
- Produces (names from Fluid's documented API, spec §6.6):
  - `SurfaceProvider({ value: number; children })`, `useSurface(): number` (default 1).
  - `surfaceClasses(bgLevel: number, shadowLevel = bgLevel): string` → `bg-surface-<b> shadow-surface-<s>`, both clamped to 1…8.
  - `Elevated({ offset: number; shadowLevel?: number; className?; ...divProps; ref })` — level = `min(useSurface() + offset, 8)`; renders a div with `surfaceClasses(level, shadowLevel ?? level)`, an `outline: 1px solid transparent` (forced-colours edge), and re-provides `level` via `SurfaceProvider`.
  - `nestedRadius(outer: number, inset: number, border = 0): number` = `max(0, outer - inset - border)` (target `lib/shape.ts`).
  - `surfaces.css`: `--shadow-color: rgb(0 0 0 / 6%)`; for each level N = 1…8, `--shadow-<N>` in `.light, :root` and `.dark` blocks, built by these rules; `@theme inline { --shadow-surface-<N>: var(--shadow-<N>) }`.
    - Light: ring `0 0 0 1px var(--shadow-color)`, then for k = 1…N−1 a drop `0 o o -o/2 var(--shadow-color)` with o = 1, 3, 6, 12, 24, 48, 96 px. Inset variants `--shadow-2-inset`, `--shadow-3-inset`: the same with the ring as `inset 0 0 0 1px`.
    - Dark (alphas as hex; hi = `inset 0 1px 0 0 white`, ring = `inset 0 0 0 1px white`, outer = `0 0 0 1px black`, drops as light but in `#0000002e`):
      | N | hi | ring | outer | drops |
      |---|---|---|---|---|
      | 1 | — | `05` | — | 0 |
      | 2 | `03` | `05` | — | 1 |
      | 3 | `05` | `05` | `1f` | 2 |
      | 4 | `05` | `0a` | `24` | 3 |
      | 5 | `0a` | `0a` | `29` | 4 |
      | 6 | `0a` | `0f` | `2e` | 5 |
      | 7 | `0f` | `0f` | `33` | 6 |
      | 8 | `0f` | `0f` | `38` | 7 |

- [ ] **Step 1: Failing tests** — `<Elevated offset={2}>` on the page renders `bg-surface-3`; an `<Elevated offset={2}>` inside `<Elevated offset={4}>` renders `bg-surface-7`; inside `<SurfaceProvider value={7}>` an offset of 4 caps at `bg-surface-8`; `shadowLevel={3}` inside a level-5 substrate gives `bg-surface-7 shadow-surface-3`; `nestedRadius(12, 4) === 8`, `nestedRadius(4, 6) === 0`; the generated CSS has `--shadow-1: 0 0 0 1px var(--shadow-color)` (light), light `--shadow-8` has exactly 7 drop layers, and dark `--shadow-3` contains `0 0 0 1px #0000001f`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; generate `surfaces.css` from a small function in `scripts/build-tokens.ts`; `pnpm build:tokens && pnpm gen:paths`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** `surfaces.examples.tsx` → `Nesting` (page → `Elevated` 2 → `Elevated` 2, labels show the level) and `MenuInDialog` (an `Elevated offset={4}` containing an `Elevated offset={2}`).
- [ ] **Step 6:** Import `surfaces.css` in the docs `globals.css`; `pnpm e2e` still PASS.
- [ ] **Step 7:** `git commit -m "feat(system): relative surface ladder and Elevated"`

---

### Task 8: `style.css` for shadcn's `cn-*` hooks

**Files:**
- Create: `scripts/lib/style-codemod.ts`, `scripts/build-style.ts`, `system/tokens/style.css` (generated), `system/tokens/style-report.md` (generated)
- Modify: `system/tokens/meta.json` (add `style.css`)
- Test: `scripts/lib/style-codemod.test.ts`

**Interfaces:**
- Consumes: `fetchShadcn` (Task 2), size variables (Task 6), `--fs-<role>`/`--lh-<role>` (Task 5).
- Produces:
  - `unwrapStyle(css): string` — removes the `.style-vega { … }` wrapper and every `style-<name>:` variant inside `@apply`.
  - `mapSizeUtilities(css, hooks: Record<string, "control" | "row">): { css: string; unmapped: { hook: string; utility: string }[] }`. For listed hooks only: `h-<n>` / box `size-<n>` → `h-(--control)` / `size-(--control)`; `px-<n>` → `px-(--px)` (control) or `px-(--item-px)` (row); rows' `py-<n>` → `py-[calc((var(--control)-var(--lh-body))/2)]`; `gap-<n>` → `gap-(--gap)`; `[&_svg…]:size-<n>` → `…:size-(--icon)`; `text-xs|text-sm|text-base` → `text-(length:--fs-body) leading-(--lh-body)`. Anything else in a listed hook goes to `unmapped`; unlisted hooks are untouched.
  - `CONTROL_HOOKS` (`"control"`): `cn-button-size-default`, `cn-button-size-icon`, `cn-input`, `cn-select-trigger`, `cn-toggle-size-default`, `cn-tabs-list`, `cn-tabs-trigger`. `ROW_HOOKS` (`"row"`): `cn-select-item`, `cn-dropdown-menu-item`, `cn-context-menu-item`, `cn-menubar-item`, `cn-command-item`, `cn-combobox-item`, `cn-sidebar-menu-button`.

- [ ] **Step 1: Failing tests** — `unwrapStyle(".style-vega { .cn-x { @apply style-lyra:rounded-none h-9; } }")` → `.cn-x { @apply h-9; }`; `.cn-button-size-default { @apply h-9 gap-1.5 px-2.5 [&_svg:not([class*='size-'])]:size-4; }` → `h-(--control) gap-(--gap) px-(--px) [&_svg:not([class*='size-'])]:size-(--icon)`; `.cn-dropdown-menu-item { @apply px-2 py-1.5 text-sm; }` → `px-(--item-px) py-[calc((var(--control)-var(--lh-body))/2)] text-(length:--fs-body) leading-(--lh-body)`; `.cn-card { @apply p-6; }` unchanged and not reported; `h-[37px]` in a listed hook is reported.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; `build-style.ts` writes `style.css` (header comment: derived from shadcn/ui `style-vega.css`, see `THIRD_PARTY_NOTICES.md`; sizes on Compfolio size tokens; colours resolve through `semantic.css`) and `style-report.md` (every remaining size/spacing/radius utility per hook: the Phase 4 to-do list).
- [ ] **Step 4:** Run → PASS; `pnpm build:style`.
- [ ] **Step 5:** Import `style.css` last in the docs `globals.css`. Add to `smoke.spec.ts`: on `/c/button`, a default-size button (`cn-button-size-default`) measures 36px tall and 28px after switching to compact without reload; every page still renders without errors in light and dark. `pnpm e2e` → PASS.
- [ ] **Step 6:** `git commit -m "feat(tokens): style.css for cn-* hooks with control and row sizes on size tokens"`

---

### Task 9: Rules, System `AGENTS.md`, structure test

**Files:**
- Create: `rules/global.md`, `rules/motion.md`, `tests/structure.test.ts`
- Modify: `system/*/AGENTS.md`

**Interfaces:**
- Consumes: `listPieceDirs`, `readMeta` (Task 1).

- [ ] **Step 1: Failing test** — `tests/structure.test.ts`, for every dir from `listPieceDirs(".")`: `meta.json` parses; every `files[].path` exists; an `*.examples.tsx` with ≥ 1 `export function [A-Z]`; `AGENTS.md` exists without the line `TODO: agent rules`; `layer` matches the top folder; ui sources import only `@/components/ui/*`, `@/lib/*`, `@/hooks/*`, `@/components/example` (examples only) or bare packages; no file under `system/` or `ui/` contains `fluid-functionalism` or `fluidfunctionalism` (clean-room check).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Write, in our own words, one sentence plus its reason per rule: `rules/global.md` from spec §1 (naming rule), §4.3 (API policy, size aliases), §6.4, §6.5, §6.6 (border and focus tables), §6.7; `rules/motion.md` from §6.1–6.2. Each `system/*/AGENTS.md`: what the piece is for, when to use it, its API, its rules (from the spec section that defines it).
- [ ] **Step 4:** `pnpm test` → PASS; `pnpm e2e` still PASS.
- [ ] **Step 5:** `git commit -m "docs(rules): global and motion rules, System agent notes, structure test"`

---

## Phase 1 done when

- `pnpm test`, `pnpm typecheck` and `pnpm e2e` pass from a clean clone after `pnpm install`.
- Every shadcn Base UI component and every System foundation piece is a folder with the four files; all `ui/*` are `status: "stock"`.
- No Fluid source or text is in the repo (structure test).
- `system/tokens/style-report.md` lists what Phase 4 must still convert.
- Stop for review (spec §12).
