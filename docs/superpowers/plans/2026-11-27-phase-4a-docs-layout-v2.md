# Phase 4a — Docs site layout v2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the docs site to the decided layout (spec §8.1): top bar with theme toggle, collapsible sidebar with a Rules page, piece pages as Playground · API · Rules tabs, a right panel split into Styler and Controls, a font picker, and an Inspect overlay — all in stock shadcn looks.

**Architecture:** Same Next.js app and generated data as Phase 2; the page becomes server-rendered tab panels (every panel in the HTML, so `.md`, search and SSG are unaffected) switched on the client by URL hash. New generated data: the Rules page content (rules + lint rule list) and a hook → token-class map for Inspect, both from the existing sources. Fonts are self-hosted `@fontsource-variable` packages behind Tailwind's `--font-sans` / `--font-mono` and shadcn's `--font-heading`.

**Tech Stack:** Next.js 16, the library's own ui pieces (Tabs, Collapsible, ToggleGroup, Select, …), Vitest, Playwright, shadcn 4.23.0 `createStyleMap`.

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` §8 and §8.1 (layout v2), §6.7 (typography), §7.3 (lint rules shown on the Rules page).

## Phase 4 roadmap (this plan is 4a)

Phase 4 is four plans, run in this order; each produces working software on its own.

| Plan | What | Needs you? |
|---|---|---|
| **4a (this)** | Docs layout v2, stock look | No — layout already decided |
| 4b | System behaviour pieces: fluid hover (§6.3), scrollbars + `scroll-fade` (§6.10), reveal (§6.10), each with a docs page and demo | No — behaviour is specified; looks stay stock |
| 4c | Personalise components in batches (motion tiers, fluid hover, sizes, `Elevated`, typography; Tailwind default removal; popups forward size; `lintExempt`; JSX-aware Card border; flip `status`) | **Yes** — you direct the look per batch from light/dark × default/compact previews; answers to open questions 2, 3 and 6 (backdrop token, chart palette, hook layering) and the icon-library choice |
| 4d | Edit tab: the token-bound inspector (§8.1) writing patches to style hooks | After 4c (patches target the personalised hooks) |

## Global Constraints

- UI stays stock shadcn-simple: compose the library's own `@/components/ui/*` pieces with stock classes; no new visual design (memory: style later, Phase 4c).
- No invented names: shadcn first, then Fluid; token names here are Tailwind's `--font-sans`, `--font-mono` and shadcn's `--font-heading` (shadcn's CLI maps the `cn-font-heading` marker to the `font-heading` utility when `--font-heading` is defined).
- No "Add new" button and no Edit tab in 4a (spec §8.1: Add new arrives with Phase 7; Edit is 4d). Showcase stays out until composites exist.
- Every tab panel is server-rendered (in the HTML); switching is client-side via the URL hash (`#playground`, `#api`, `#rules`). Pages stay statically generated.
- Generated files are committed and drift-tested (`pnpm gen`, `scripts/check.ts` `GENERATED_PATHS`).
- Saved preferences: bump `STORAGE_VERSION` only with a migration from the previous version; never drop a user's saved theme/brand/radius/size.
- pnpm 12: never add `minimumReleaseAgeExclude`. Clean-room (never open/fetch/copy from the Fluid Functionalism repo or site). Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't touch/stage `docs/kanban.html` / `docs/build-log.md`. Ignore iCloud `<file> 2.<ext>` copies. Pre-commit hook must pass; lint 0 errors.

## Review Focus

1. **Deep links and reloads:** opening `/c/button#api`, reloading it, and Back/Forward between tabs land on the right tab; an unknown hash falls back to Playground. Test in Task 3.
2. **Pieces with less content:** a piece with no controllable props, no examples, no props table or no agent rules shows no empty tab and no empty Controls tab; the right panel then shows Styler only. Test in Tasks 2–3 (pick real pieces: a hook like `use-mobile`, a System piece like `motion`).
3. **Saved preferences across the upgrade:** a browser holding v1 data (`{v:1, theme:"dark", brand:"#e11d48", radius:"0.5rem", size:"compact"}`) keeps all of it after the font fields are added, and the chosen font applies before first paint (no flash of the default font). Test in Task 5.
4. **Keyboard and screen readers:** tabs, the sidebar section toggles, the theme toggle and the Inspect toggle are reachable and operable by keyboard with correct roles/states; axe passes on a piece page in both themes. Test in Tasks 1, 3, 6.
5. **Narrow screens:** at 375px the sidebar is the existing sheet, the right panel stacks below the page, the tabs list doesn't overflow the viewport, and the top bar keeps search reachable. Test in Tasks 1–3.

---

### Task 1: Top bar and collapsible sidebar

**Files:** Modify `apps/docs/app/layout.tsx`, `apps/docs/components/site-sidebar.tsx`, `apps/docs/components/make-it-yours.tsx` (theme control moves out); Create `apps/docs/components/theme-toggle.tsx`, `apps/docs/lib/sidebar-state.ts` (+ test); Test `tests/e2e/docs.spec.ts`.

**Interfaces — Produces:**
- `ThemeToggle()` — a ToggleGroup (System / Light / Dark) reading and writing `Overrides.theme` through the same storage and `applyTheme` path the Styler used (theme stays in `Overrides`; storage shape unchanged).
- `sidebar-state.ts`: `SIDEBAR_KEY = "compfolio-sidebar"`; `readOpenSections(raw: string | null): Record<SectionId, boolean>`; `type SectionId = "getting-started" | "system" | "ui" | "composite"`. Default: all open. The section holding the current page is always open regardless of saved state.
- Sidebar sections, in order: **Getting started** (Introduction `/`, Changelog `/changelog`, Rules `/rules`), **System**, **Components** (the `ui` layer), **Composites** (rendered only when it has items). Each section is a Collapsible with its trigger as a button showing the count.

- [ ] **Step 1: Failing tests** — unit: `readOpenSections(null)` → all true; invalid JSON → all true; `{"system":false}` → system false, others true. e2e: top bar contains "Compfolio", a theme toggle group with System/Light/Dark, and search; choosing Dark sets `html.dark` and survives reload; the Styler no longer has a theme control; collapsing System hides its links and survives reload; on `/c/motion` the System section is open even when saved closed; Rules link points to `/rules`; keyboard: Tab to a section trigger, Enter toggles it, `aria-expanded` flips; at 375px the menu button opens the sheet with the same sections.
- [ ] **Step 2:** Run `pnpm vitest run apps/docs/lib/sidebar-state.test.ts` and the new e2e cases — FAIL.
- [ ] **Step 3:** Implement. Saved section state is applied after hydration (render all open on the server) to avoid hydration mismatch.
- [ ] **Step 4:** Tests PASS; `pnpm check`.
- [ ] **Step 5:** Commit `feat(docs): top bar theme toggle and collapsible sidebar sections`.

### Task 2: Right panel tabs — Styler and Controls

**Files:** Modify `apps/docs/components/right-panel.tsx`, `apps/docs/components/make-it-yours.tsx` (renamed in UI to "Styler"; file name may stay), `apps/docs/components/playground.tsx` (its controls portal into the Controls tab); Test `tests/e2e/docs.spec.ts`.

**Interfaces — Produces:**
- `RightPanel` renders Tabs **Styler** | **Controls**. Slots become `"styler"` and `"controls"` (replacing `"top"` / `"page"`); `RightPanelPortal({ slot: "styler" | "controls" })`.
- The Controls tab exists only while something is portalled into it; when it exists it is the selected tab on page load; otherwise only Styler shows (no tab list with a single tab — render the Styler content directly).

- [ ] **Step 1: Failing e2e** — on `/c/button` the right panel shows tabs Styler and Controls with Controls selected and the button's variant/size controls inside; switching to Styler shows brand/radius/size and "Copy tokens"; on `/` and `/c/use-mobile` there is no Controls tab and the Styler content shows directly; changing a control still updates the playground preview; at 375px the panel stacks under the page.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement with `@/components/ui/tabs`.
- [ ] **Step 4:** PASS; `pnpm check`.
- [ ] **Step 5:** Commit `feat(docs): right panel split into Styler and Controls`.

### Task 3: Piece page tabs — Playground · API · Rules

**Files:** Modify `apps/docs/app/c/[name]/page.tsx`, `apps/docs/components/piece-header.tsx`, `apps/docs/components/install-block.tsx` (position only); Create `apps/docs/components/piece-tabs.tsx`, `apps/docs/lib/piece-tab.ts` (+ test); Test `tests/e2e/docs.spec.ts`.

**Interfaces — Produces:**
- `piece-tab.ts`: `type PieceTab = "playground" | "api" | "rules"`; `tabFromHash(hash: string, available: PieceTab[]): PieceTab` (unknown or unavailable → first available); `availableTabs(p: { hasPlayground: boolean; hasExamples: boolean; hasApi: boolean; hasRules: boolean }): PieceTab[]` (Playground when it has a playground or examples).
- `PieceTabs({ tabs, panels })` — client component over `@/components/ui/tabs`; selected tab follows `location.hash` (`hashchange` listener; selecting a tab sets the hash with `history.pushState` so Back/Forward work); every panel is server-rendered and kept mounted (hidden panels stay in the HTML).
- Page order: header (title, prev/next arrows as today, status badge, Figma link) → install block → tabs. "View as Markdown" link moves into the header row.
- **Playground panel:** a ToggleGroup **Single / Variants** plus a **Code** view: Single = today's `Playground` (live props) or, for pieces without controllable props, the first example; Variants = today's example blocks (Preview/Code each, a11y badge, viewport + light/dark tools) followed by the size matrix where it applies; Code = the code of the current Single view with Copy: the first example's code when Single shows an example; when it shows the live playground, `playgroundCode(componentName: string, values: Record<string, unknown>, defaults: Record<string, unknown>): string` (new, in `apps/docs/lib/controllable.ts`) renders a self-closing JSX tag with only the props that differ from their defaults, e.g. `<Button variant="outline" size="sm" />`.
- **API panel:** today's `ApiTable`. **Rules panel:** today's agent-rules HTML.

- [ ] **Step 1: Failing tests** — unit: `playgroundCode("Button", { variant: "outline", size: "default" }, { variant: "default", size: "default" })` → `<Button variant="outline" />`; booleans render as bare props when true and are omitted when false; `tabFromHash("#api", ["playground","api","rules"])` → `"api"`; `tabFromHash("#nope", …)` → `"playground"`; `tabFromHash("#api", ["playground","rules"])` → `"playground"`; `availableTabs` drops tabs with no content. e2e: `/c/button` shows tabs Playground/API/Rules with Playground selected; `/c/button#api` opens API, reload keeps it, clicking Rules then Back returns to API; the page HTML (fetch, no JS) contains the API table and rules text; `/c/use-mobile` shows no empty tabs; Single/Variants toggle switches between the live playground and the example blocks; Code shows copyable code; the install block sits directly under the header; axe passes on `/c/button` in light and dark; at 375px the tab list fits the viewport.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement; keep existing e2e coverage for examples, size matrix and a11y badges passing by updating selectors (they now live under Variants).
- [ ] **Step 4:** PASS; `pnpm check`.
- [ ] **Step 5:** Commit `feat(docs): piece pages as Playground, API and Rules tabs`.

### Task 4: Getting started → Rules page

**Files:** Create `scripts/gen-rules-page.ts` (+ test), generated `apps/docs/lib/generated/rules-page.ts`, `apps/docs/app/rules/page.tsx`; Modify `package.json` (`gen:rules` in `gen`, before `gen:llms`), `scripts/build-llms.ts` (add the Rules page to `llms.txt`/`llms-full.txt` and `/rules.md`), `scripts/check.ts` only if a new generated path is outside `GENERATED_PATHS`.

**Interfaces — Produces:**
- `buildRulesPage(root: string): { globalHtml: string; motionHtml: string; layersHtml: string; lint: { rule: string; message: string }[] }` — rules rendered with the same Markdown renderer the docs data uses; lint rows read from the real definitions in `packages/lint` (`classRules` entries with their messages, the `motion` rule's messages, and the plugin rule sets by name for jsx-a11y / react-hooks / boundaries), never re-typed.
- `/rules` page: sections "How rules layer" (`layersHtml`: the layer-order paragraph of `.compfolio/README.md` — export that paragraph from `scripts/build-registry.ts` as `LAYERS_TEXT` and reuse it, no new copy), "Global rules", "Motion", "Lint rules" (a table: rule, message; one sentence above it: in this repo these are errors on personalised pieces and warnings on stock pieces; in your projects `@compfolio/lint` makes them errors).

- [ ] **Step 1: Failing tests** — unit: `buildRulesPage` includes the `## Borders` heading text from `rules/global.md`, a lint row whose message equals the first `classRules` entry's message, and the motion rule; drift test (committed = generated). e2e: `/rules` renders the three sections and is reachable from the sidebar; `/rules.md` exists.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS; `pnpm gen && pnpm check`.
- [ ] **Step 5:** Commit `feat(docs): Rules page generated from the rules and lint package`.

### Task 5: Font picker in the Styler

**Files:** Modify `system/tokens` generation (`scripts/build-tokens.ts` → `semantic.css`) to declare `--font-sans`, `--font-mono` (Tailwind's names, default to Tailwind's default stacks) and `--font-heading` (default `var(--font-sans)`) in the theme; `scripts/lib/style-codemod.ts` adds `.cn-font-heading { @apply font-heading; }`; `apps/docs/lib/make-it-yours.ts` (+ test), `apps/docs/components/make-it-yours.tsx`, `apps/docs/app/layout.tsx` (restore script), `apps/docs/app/globals.css` (font-face imports), `apps/docs/package.json` (fontsource deps); regenerate tokens/style/registry.

**Interfaces — Produces:**
- `FONTS: { id: string; label: string; family: string; package: string; kind: "sans" | "mono" }[]` in `make-it-yours.ts` — curated, about 10 sans + 2 mono, each an `@fontsource-variable/*` package that exists at a version older than 24 hours (candidates: Inter, Geist, Figtree, DM Sans, Manrope, Plus Jakarta Sans, Public Sans, IBM Plex Sans, Source Sans 3, Space Grotesk; mono: Geist Mono, JetBrains Mono — drop any that has no variable package).
- `Overrides` gains `fontSans: string | null`, `fontHeading: string | null`, `fontMono: string | null` (font ids; null = default). `STORAGE_VERSION` → 2 with `migrateOverrides(raw: unknown): Overrides | null` accepting v1 (fills the new fields with null) and v2.
- `overridesToCssVars` adds `--font-sans`, `--font-heading`, `--font-mono` when set; `KNOWN_VARS` includes them so the restore script applies them before paint.
- Copy tokens output includes the font variables; Copy install prompt adds the install line for each chosen package (`npm i @fontsource-variable/<x>` and its CSS import).
- `globals.css` imports every listed package's CSS (only `@font-face` rules; a font file downloads only when its family is used).

- [ ] **Step 1: Failing tests** — unit: `migrateOverrides({v:1, theme:"dark", brand:"#e11d48", radius:"0.5rem", size:"compact"})` keeps all four and sets the three font fields to null; `migrateOverrides({v:3})` → null; `overridesToCssVars({...DEFAULT_OVERRIDES, fontSans:"inter"})["--font-sans"]` starts with the Inter family; every `FONTS` package is a dependency in `apps/docs/package.json`; style-codemod test: `.cn-font-heading` maps to `font-heading`; registry test: shipped `semantic.css` defines `--font-heading` (so shadcn's CLI keeps the heading marker as `font-heading` in consumer projects). e2e: picking a sans font changes the computed `font-family` of body text, survives reload with no flash (an init script records `document.documentElement.style.getPropertyValue("--font-sans")` at `DOMContentLoaded`; assert it is already set), and a v1 localStorage value is kept after upgrade.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement; `pnpm build:tokens && pnpm build:style && pnpm gen`.
- [ ] **Step 4:** PASS; `pnpm check`; `pnpm test:consumer` (font tokens ship in the tokens item).
- [ ] **Step 5:** Commit `feat(docs): font picker on Tailwind's font tokens and shadcn's heading font`.

### Task 6: Inspect overlay in the Playground

**Files:** Create `scripts/gen-style-map.ts` (+ test), generated `apps/docs/lib/generated/style-map.ts`, `apps/docs/components/inspect-overlay.tsx`, `apps/docs/lib/inspect.ts` (+ test); Modify `apps/docs/components/piece-tabs.tsx` (Inspect toggle in the Playground toolbar), `package.json` (`gen:style-map` in `gen`).

**Interfaces — Produces:**
- `style-map.ts` (generated): `STYLE_MAP: Record<string, string>` = shadcn's `createStyleMap(system/tokens/style.css)` — hook class → its token classes.
- `inspect.ts`: `describeElement(className: string, slot: string | null, map: Record<string, string>): { slot: string | null; hooks: { hook: string; classes: string[] }[] }` — picks the `cn-*` classes off the element and looks each up.
- `InspectOverlay({ root })` — when on: outlines every `[data-slot]` element inside the preview with its slot name; hovering or focusing (keyboard: Tab cycles slots inside the preview) shows a small panel listing the slot's hooks and their token classes (e.g. `cn-button` → `h-(--control) px-(--px) …`). Off by default; toggle is a Toggle with `aria-pressed`. No editing (that's 4d).

- [ ] **Step 1: Failing tests** — unit: generated map has an entry for `cn-button` whose classes include `h-(--control)`; drift test; `describeElement("cn-button cn-button-variant-default foo", "button", map)` lists both hooks with their classes and ignores `foo`. e2e: on `/c/button` turning Inspect on shows a labelled outline for the button slot; hovering shows `cn-button` and `h-(--control)`; keyboard Tab moves between slots; turning it off removes all outlines; axe still passes with Inspect on.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS; `pnpm gen && pnpm check`.
- [ ] **Step 5:** Commit `feat(docs): Inspect overlay showing slots, hooks and token classes`.

---

## Phase 4a done when

- `pnpm check` passes; the Playwright suite passes; `pnpm test:consumer` passes.
- The site matches spec §8.1 except the parts assigned to 4b–4d (Edit tab, fluid hover toggle in the Styler, Showcase, Add new, theme selector).
- Deferred to 4c (unchanged): playground that runs the real examples with live props, controls grouped into props/state, popups opened in the size matrix, compact size flashing default before hydration.
