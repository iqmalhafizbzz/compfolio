# Phase 2 — Docs site (stock look) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the bare docs shell in `apps/docs` into the Storybook replacement from spec §8: a three-column site (sidebar nav, component pages, right panel) generated from the piece folders, with Preview/Code examples, a size matrix, a11y badges, an API table + props playground, a "Make it yours" token panel, and machine-readable `.md` / `llms.txt` outputs.

**Look: stock and simple (user's instruction).** Build every screen from the library's own components with their current default styling and plain Tailwind layout (flex/grid, gaps, the existing tokens). No bespoke visual design, no custom animation, no Fluid polish — the user styles it later.

**Architecture:** Build-time generators read the folders (`meta.json`, `*.examples.tsx`, `AGENTS.md`, component source) and write typed data modules into `apps/docs/lib/generated/`. Next.js pages render from that data; interactive parts (search, tabs, panels, a11y, playground, Make it yours) are small client components. Generated files are committed with drift tests, like Phase 1's CSS.

**Tech Stack:** Phase 1's stack (Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5, Vitest 5, Playwright 1.65) plus `ts-morph` (source extraction and prop types; it bundles its own TypeScript compiler, so it works alongside the repo's TypeScript 7), `axe-core` (a11y), `marked` (AGENTS.md → HTML at build time).

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` §8 (docs site), §5 (folders), §6.4–6.6 (sizes, tokens, surfaces).

## Global Constraints

- Stock look only (see above). Use library components (`@/components/ui/*`) for UI pieces: Command for search, Tabs for Preview/Code, Badge for status, Button, Select, Switch, Input, Popover, Table, Separator, ScrollArea, Sheet (mobile nav).
- No invented names: token/prop/convention names come from shadcn first, then Fluid (spec §1). Script-internal helper names are fine.
- Generated files live in `apps/docs/lib/generated/` (and `apps/docs/public/` for `.md`/`llms` outputs), are committed, and each has a committed-equals-generator drift test.
- One aggregate command `pnpm gen` runs every generator (paths, examples, docs data, props, llms) in dependency order.
- pnpm 12: never add `minimumReleaseAgeExclude`; pin versions that pass the 24h release-age policy.
- Clean-room: never open or fetch anything from the Fluid Functionalism repo or site.
- Not in Phase 2 (later phases): fluid hover toggle (Phase 4), heading-font picker (deferred: no font system yet), registry install actually working (Phase 5 — the install block shows the command it *will* use), system-page interactive demos beyond the existing examples (Phase 4).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Ignore untracked iCloud conflict copies named `<file> 2.<ext>`; never commit them.

## Review Focus

1. **A piece with no props, a compound component, or no examples** (e.g. `direction`, `sidebar`, `dialog`): pages must still render, with the Playground/API sections omitted rather than broken. Tests in Tasks 3 and 5.
2. **Code tab accuracy:** the Code tab must show exactly the source of that named export (not the whole file, not a neighbour). Test in Task 1.
3. **Make it yours on reload and across pages:** overrides persist (localStorage) and apply before paint as far as practical; "Reset" restores defaults; a brand with poor contrast still gets a readable `primary-foreground`. Tests in Task 6.
4. **Search:** ⌘K / Ctrl+K opens it, typing filters, Enter navigates; it never traps focus after closing. Test in Task 2.
5. **Generated data drift:** adding a piece or changing an example and forgetting `pnpm gen` must fail `pnpm test`. Tests in every generator task.

---

## File Structure

```
scripts/
  gen-docs-data.ts (+ test)     folders → apps/docs/lib/generated/docs-data.ts
  lib/extract-exports.ts (+ test)   ts-morph: named export → source text
  gen-props.ts (+ test)         ts-morph: main component props → apps/docs/lib/generated/props.ts
  build-llms.ts (+ test)        docs data → apps/docs/public/llms.txt, llms-full.txt, c/<name>.md
apps/docs/
  app/layout.tsx                three-column shell
  app/page.tsx                  Introduction
  app/changelog/page.tsx        Changelog (from CHANGELOG.md)
  app/c/[name]/page.tsx         piece page
  components/site-sidebar.tsx, site-search.tsx, right-panel.tsx
  components/piece-header.tsx, install-block.tsx, example-block.tsx, preview-frame.tsx,
             a11y-badge.tsx, size-matrix.tsx, api-table.tsx, playground.tsx, make-it-yours.tsx
  lib/generated/{docs-data.ts, props.ts}
  lib/make-it-yours.ts (+ test)  override state → CSS variables / export snippet
CHANGELOG.md
tests/e2e/docs.spec.ts
```

---

### Task 1: Docs data generator

**Files:** Create `scripts/lib/extract-exports.ts`, `scripts/gen-docs-data.ts`, `apps/docs/lib/generated/docs-data.ts` (generated); add `gen:docs` and `gen` root scripts. Test: `scripts/lib/extract-exports.test.ts`, `scripts/gen-docs-data.test.ts`.

**Interfaces — Produces:**
- `extractExports(source: string, fileName: string): { name: string; code: string }[]` — every exported function/const in declaration order; `code` is the exact source text of that declaration (leading JSDoc kept, `export ` keyword kept).
- `type PieceDoc = { name: string; title: string; layer: "system"|"ui"|"composite"; status: string; description: string; links: Record<string,string>; figmaUrl: string|null; registryDeps: string[]; agentsHtml: string; agentsMd: string; examples: { name: string; title: string; code: string }[]; prev: string|null; next: string|null }`
  - `title`: kebab name → Title Case words (`dropdown-menu` → `Dropdown Menu`); example `title`: PascalCase export → words (`ButtonIconLeft` → `Button Icon Left`).
  - `agentsHtml`: `marked` output of `AGENTS.md`.
  - Order: layer order system → ui → composite, alphabetical inside a layer; `prev`/`next` follow that order across layers.
- `type NavGroup = { layer: string; label: "System"|"UI"|"Composites"; items: { name: string; title: string; status: string }[] }`
- `docs-data.ts` exports `pieces: Record<string, PieceDoc>`, `order: string[]`, `nav: NavGroup[]`.
- Root scripts: `gen:docs` → `tsx scripts/gen-docs-data.ts`; `gen` → `pnpm gen:paths && pnpm gen:examples && pnpm gen:docs && pnpm gen:props && pnpm gen:llms` (the last two exist after Tasks 6 and 8; until then `gen` runs what exists).

- [ ] **Step 1: Failing tests** — `extractExports` on a fixture with two exported functions, a non-exported helper and an exported const returns exactly the two functions + the const, each `code` starting with `export` and ending at its closing brace/semicolon, the helper absent. `gen-docs-data` on a temp fixture tree (one system piece, two ui pieces, one with no AGENTS links): `order` is system first then alphabetical ui; `prev`/`next` chain across the layer boundary; titles converted as above; `agentsHtml` contains `<h1>` for a `# Title` line; a drift test asserts the committed `docs-data.ts` equals generator output for the real repo.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement with `ts-morph` (pin the newest version that passes the release-age policy) and `marked`.
- [ ] **Step 4:** `pnpm gen:docs`; run → PASS; `pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(docs): generate docs data from piece folders`.

---

### Task 2: Three-column shell, sidebar and search

**Files:** Modify `apps/docs/app/layout.tsx`, `apps/docs/app/page.tsx`; create `apps/docs/components/site-sidebar.tsx`, `site-search.tsx`, `right-panel.tsx`, `apps/docs/app/changelog/page.tsx`, `CHANGELOG.md`. Test: `tests/e2e/docs.spec.ts`.

**Interfaces — Consumes:** `nav`, `pieces`, `order` (Task 1). **Produces:** `<RightPanel>` with two slots: `top` (global, filled in Task 7) and `page` (per-page, filled in Task 6), rendered via a React context `RightPanelSlot` so a page can portal its controls into the panel.

- Layout: header (site name, search trigger showing ⌘K, theme + size controls stay for now), then a grid: left sidebar (fixed width ~240px, scrolls), centre (max-width readable), right panel (~280px). Below 1024px the right panel stacks under content; below 768px the sidebar moves into a `Sheet` opened from a header button.
- Sidebar: Introduction, Changelog, then the three `nav` groups with item counts; each item shows a small status `Badge` (`stock`/`personalised`); the active page is marked with `aria-current="page"`.
- Search: library `Command` in a dialog; lists every page (Introduction, Changelog, every piece by title, grouped by layer); ⌘K / Ctrl+K toggles it; Enter navigates; Escape closes and returns focus to the trigger.
- Introduction page: short intro of what Compfolio is (2–3 sentences from spec §1), counts per layer, link list. Changelog: render `CHANGELOG.md` (with `marked` at build time or server-side) — start the file with a Phase 1 entry summarising what landed.

- [ ] **Step 1: Failing e2e** — sidebar lists every piece in `order` (count matches `order.length`); clicking "Button" lands on `/c/button` with that link `aria-current="page"`; Ctrl+K opens search, typing "dropd" shows "Dropdown Menu", Enter navigates to `/c/dropdown-menu`, Escape closes and focus is back on the trigger; at 375px wide the sidebar is hidden and opens from the menu button. Existing `smoke.spec.ts` stays green.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `pnpm e2e` + `pnpm typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(docs): three-column shell with sidebar nav and search`.

---

### Task 3: Piece page — header, install block, examples with Preview/Code

**Files:** Modify `apps/docs/app/c/[name]/page.tsx`; create `piece-header.tsx`, `install-block.tsx`, `example-block.tsx`. Test: extend `tests/e2e/docs.spec.ts` (keep `smoke.spec.ts`'s `[data-example]` contract: every example still renders inside `section[data-example="<ExportName>"]`).

**Interfaces — Consumes:** `pieces[name]` (Task 1), the existing examples loader. **Produces:** `<ExampleBlock name exampleName title code>` with Preview/Code `Tabs`, used again by Tasks 4–5.

- Header: title, description, layer + status `Badge`s, "View in Figma" link only when `figmaUrl`, prev/next links from `prev`/`next`, links from `meta.links` (shadcn docs, Base UI API) as plain links.
- Install block: the command `npx shadcn@latest add @compfolio/<name>` and a "Copy prompt" button whose text is: `Add the Compfolio <Title> component (@compfolio/<name>) to this project and follow its agent rules.` Both copy via `navigator.clipboard.writeText` with a visible "Copied" state; a note under it says the registry goes live in Phase 5.
- Examples: one `ExampleBlock` per example in `pieces[name].examples` order; Preview tab renders the export; Code tab shows `code` in a `<pre><code>` (the library's `code-block` component if it renders plain code without network; otherwise plain `pre`). A copy button on the code.
- Agent rules section at the bottom: `agentsHtml` rendered inside a plain `div` with basic prose spacing.

- [ ] **Step 1: Failing e2e** — on `/c/button`: title "Button", status badge "stock", prev/next links point at the neighbours in `order`; each example has Preview and Code tabs; switching to Code on the first example shows text starting with `export function` and containing that export's name and not the next export's name; the install command text is present; clicking "Copy prompt" shows "Copied" (grant clipboard permission in the test context); the Agent rules section shows the AGENTS.md heading. `/c/direction` (single hand-written example) renders without errors.
- [ ] **Step 2–4:** FAIL → implement → `pnpm e2e && pnpm typecheck` PASS.
- [ ] **Step 5:** Commit `feat(docs): piece page with header, install block and Preview/Code examples`.

---

### Task 4: Preview tools — viewport, light/dark side by side, size matrix, a11y badge

**Files:** Create `preview-frame.tsx`, `size-matrix.tsx`, `a11y-badge.tsx`; modify `example-block.tsx`, piece page. Test: extend `tests/e2e/docs.spec.ts`.

**Interfaces — Consumes:** `ExampleBlock` (Task 3), `SizeProvider` (`@/lib/size-context`). **Produces:** `<PreviewFrame width="full"|"tablet"|"mobile" themes="current"|"both">` wrapping each Preview.

- Viewport toggle (full / 768px / 375px) and a "Light + dark" toggle on each example's toolbar: "both" renders the example twice side by side inside `.light` and `.dark` boxes (stacked below 768px).
- Size matrix section (after the examples) for every `ui` piece: the first example rendered twice, inside `<SizeProvider size="default">` and `<SizeProvider size="compact">`, labelled.
- a11y badge per example: client-side `axe-core` run on that example's preview container after mount; badge shows "a11y ✓" or "a11y N"; clicking opens a `Popover` listing each violation's `id`, `impact` and `help`. Runs once per mount, not on every render.

- [ ] **Step 1: Failing e2e** — on `/c/button`: the mobile toggle makes the first preview container 375px wide; "Light + dark" renders two previews whose `--background` computed values differ; the size matrix shows two first-example buttons measuring 36px and 28px tall; every example shows an a11y badge, and on a deliberately broken fixture (an `<img>` without alt rendered in a test-only route or via a hand-picked existing example that axe flags) the badge shows a count and the popover lists the rule id.
- [ ] **Step 2–4:** FAIL → implement (add `axe-core`) → PASS.
- [ ] **Step 5:** Commit `feat(docs): viewport, light/dark, size matrix and a11y badges`.

---

### Task 5: Props extraction, API table and Playground

**Files:** Create `scripts/gen-props.ts`, `apps/docs/lib/generated/props.ts` (generated), `api-table.tsx`, `playground.tsx`; root script `gen:props`. Test: `scripts/gen-props.test.ts`, extend `tests/e2e/docs.spec.ts`.

**Interfaces — Produces:**
- `type PropDoc = { name: string; type: string; required: boolean; defaultValue: string|null; options: string[]|null }` (`options` = string-literal union members, e.g. Button `variant`).
- `props: Record<string /* piece */, { component: string; props: PropDoc[] } | null>` — `component` is the piece's main export: the PascalCase of the piece name if exported from `<name>.tsx` (e.g. `button` → `Button`), else `null` for the piece. Only the component's own declared props plus cva `VariantProps` members; inherited DOM/Base UI props are excluded (list them as one line "+ all <element> props").
- `gen:props` → `tsx scripts/gen-props.ts`.

- API table section: name, type, default, required; omitted when `props[name]` is null.
- Playground (top of the page, before the examples) for pieces with props: renders `<Component {...state}>{Title}</Component>` (children only if the component accepts children); controls go into the right panel's `page` slot: `options` → `Select`, `boolean` → `Switch`, `string` → `Input`; other types not shown. Defaults from `defaultValue`. A "Reset" button.

- [ ] **Step 1: Failing tests** — `gen-props` on the real `ui/button/button.tsx`: component `Button`, `variant.options` equals `["default","outline","secondary","ghost","destructive","link"]`, `size.options` contains `"default"` and `"sm"`; on `ui/dialog/dialog.tsx` (compound) returns a result without crashing; drift test for the committed `props.ts`. E2e on `/c/button`: picking `outline` in the Variant select gives the playground button a class containing `cn-button-variant-outline`; the API table lists `variant`; `/c/direction` shows no Playground and no API table and no errors.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(docs): API table and props playground from extracted prop types`.

---

### Task 6: Make it yours

**Files:** Create `apps/docs/lib/make-it-yours.ts`, `make-it-yours.tsx`; modify the right panel and header (move theme + size controls into the panel). Test: `apps/docs/lib/make-it-yours.test.ts`, extend `tests/e2e/docs.spec.ts`.

**Interfaces — Consumes:** `pickForeground` (`@/lib/contrast`), `SizeProvider`/`useSizeContext`. **Produces:**
- `type Overrides = { theme: "light"|"dark"|"system"; brand: string|null; radius: string|null; size: "default"|"compact" }`
- `overridesToCssVars(o: Overrides): Record<string,string>` — brand → `--primary`, `--ring`, `--primary-foreground` (= `pickForeground(brand).color`); radius → `--radius`.
- `overridesToCss(o: Overrides): string` — a `:root { … }` snippet of only the changed tokens (for "Copy tokens").
- Panel controls: theme (light/dark/system), brand colour (`<input type="color">` + hex text input), radius (`Select`: 0, 0.25rem, 0.5rem, 0.625rem (default), 0.75rem, 1rem), size (default/compact). Applied by setting the CSS variables on `document.documentElement` (brand on `:root` only, per spec); persisted in `localStorage` under one key; restored on load (an inline script in the layout that applies saved overrides before hydration, to avoid a flash). "Copy tokens" and "Reset".

- [ ] **Step 1: Failing tests** — unit: `overridesToCssVars({ brand: "#1e40af", … })` gives `--primary: #1e40af`, `--ring: #1e40af`, `--primary-foreground: #ffffff`; `#6B97FF` gives `#000000`; `overridesToCss` with no changes returns an empty string and with radius `1rem` returns a `:root` block containing only `--radius: 1rem`. E2e: setting brand to `#1e40af` changes computed `--primary` on `<html>`; after reload it is still `#1e40af`; navigating to another piece keeps it; "Reset" restores `#6B97FF`; radius `1rem` changes a card's computed border-radius.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat(docs): Make it yours panel with persistent token overrides`.

---

### Task 7: Machine-readable outputs

**Files:** Create `scripts/build-llms.ts` (root script `gen:llms`), generated `apps/docs/public/llms.txt`, `apps/docs/public/llms-full.txt`, `apps/docs/public/c/<name>.md`. Test: `scripts/build-llms.test.ts`, extend `tests/e2e/docs.spec.ts`.

**Interfaces — Consumes:** `pieces`, `order`, `props`.

- `c/<name>.md`: `# <Title>`, description, status, install command, each example as a `## <Example title>` with a ```tsx fenced code block, the props table in Markdown (if any), and the AGENTS.md text under `## Agent rules`.
- `llms.txt`: title line, one-paragraph description, then a Markdown list of every page: `- [<Title>](/c/<name>.md): <description>` grouped by layer.
- `llms-full.txt`: every `c/<name>.md` concatenated in `order`.
- The piece page links its `.md` version ("View as Markdown").

- [ ] **Step 1: Failing tests** — unit: `.md` for button contains `# Button`, a ```tsx block whose first line starts with `export function`, and `## Agent rules`; `llms.txt` lists every piece in `order`; drift test for all generated files. E2e: `GET /c/button.md` returns 200 with `# Button`; `GET /llms.txt` returns 200.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm gen` runs every generator cleanly.
- [ ] **Step 5:** Commit `feat(docs): .md pages and llms.txt from the same data`.

---

## Phase 2 done when

- `pnpm gen && pnpm test && pnpm typecheck && pnpm e2e` pass from a clean clone after `pnpm install`.
- Every piece has a page with header, install block, Preview/Code examples, size matrix (ui), a11y badges, agent rules, and (where props exist) Playground + API table; search and sidebar reach every page; Make it yours persists; `.md`/`llms` outputs exist.
- The look is stock (library components, default styling).
