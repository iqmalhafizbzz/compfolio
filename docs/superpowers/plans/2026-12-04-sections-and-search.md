# Decided 4c items, sidebar sections and search — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the pending work that needs no styling input: the two 4c decisions already made (brand-shade charts; docs load `style.css` the way installed projects do), user-defined sidebar sections, and keyword search with exact-name-first ranking (plus the same search for agents via the MCP server).

**Architecture:** Sections are labels: shadcn's `categories` field in `meta.json` plus one repo file listing user sections; folders and layers are untouched. Search ranks over generated docs data (names, keywords from `meta.json`'s shadcn `meta` field, descriptions) with one shared ranking function used by the docs ⌘K and the MCP `search_components` tool.

**Tech Stack:** existing generators, Next.js docs, Vitest, Playwright, MCP SDK.

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` §8.2 (sections + search); build log "Answered (2026-11-28)" (charts, hook styles).

## Global Constraints

- No visual design work; stock UI. No invented token names; new data names are recorded in the report (`categories` and `meta` are shadcn's registry-item fields).
- Sections never move files. System and Components are fixed, locked sections; only user-made pieces (layer `composite`) can carry a user section.
- Keep `pnpm check`, the full Playwright suite and `pnpm test:consumer` green after every task. Generated files committed and drift-tested.
- Out of scope tonight (needs the user): 4c styling; where user-made pieces live on disk if their derived layer isn't `composite`; the "describe what you need" box (spends API credit); merging branches.
- pnpm 12: never add `minimumReleaseAgeExclude`. Clean-room. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't touch/stage `docs/kanban.html` / `docs/build-log.md`. Ignore iCloud `<file> 2.<ext>` copies. Don't push (the controller pushes).

## Review Focus

1. **Exact names win:** searching "switch" lists Switch first; "pill" finds Badge; a no-match query shows a clear empty state. Test in Task 5.
2. **Sections can't break structure:** a piece pointing at a missing section, a library piece given a user section, or two sections with the same id fail `pnpm check` with a message naming the fix. Test in Task 3.
3. **Moving a piece changes nothing but its label:** after `pnpm section move`, the piece's files, imports and registry install targets are byte-identical; only `categories` changed. Test in Task 4.
4. **Docs match installs:** after Task 2, combobox and navigation-menu show the component's own utilities winning over hook rules in the docs, as in an installed project. Test in Task 2.
5. **Charts stay readable:** the five chart colours are distinct in both themes for the default brand, a very light brand and a very dark brand. Test in Task 1.

---

### Task 1: Brand-shade chart colours
**Files:** `system/tokens/token-values.ts` (chart entries), regenerate tokens/registry; tests next to the tokens tests.
- `chart-1` = `var(--primary)`; `chart-2…5` = lightness steps of the brand via relative colour (`oklch(from var(--primary) <l> c h)`), clamped to a readable range, alternating lighter/darker so neighbours differ. Same values in both themes unless the test shows a theme needs its own steps.
- [ ] Failing test: five distinct computed colours (ΔL ≥ 0.08 between any two) for `#6B97FF`, a very light brand (e.g. `#f5f5f5`) and a very dark brand (e.g. `#111827`), in light and dark → implement → `pnpm build:tokens && pnpm gen && pnpm check`, Playwright, `pnpm test:consumer` → commit `feat(tokens): chart colours as brand shades`.

### Task 2: Docs load style.css the way installed projects do
**Files:** `apps/docs/app/globals.css` (and any layout-sensitive docs CSS), e2e.
- Import `system/tokens/style.css` into `@layer components` in the docs (installed projects get baked classes merged by `cn`, so a component's own utilities win). Check combobox and navigation-menu (named in the open question) and any other piece where a hook rule and a source utility conflict; list each changed piece in the report.
- [ ] Failing e2e: on `/c/combobox` the popup's max-height comes from the component's own utility (computed value matches the utility); the same idea for navigation-menu's transition → implement → `pnpm check`, full Playwright (update any test that asserted the old cascade, explaining why) → commit `fix(docs): style.css in the components layer, matching installs`.

### Task 3: Sections — categories, sections file, sidebar
**Files:** `scripts/lib/meta.ts` (optional `categories: string[]`), new `sections.json` at the repo root (`{ "sections": [{ "id": string, "label": string }] }`, starts empty), `tests/structure.test.ts`, `scripts/gen-docs-data.ts` (nav groups), `apps/docs/components/site-sidebar.tsx` + `site-search.tsx` group labels, `scripts/build-registry.ts` (items carry `categories`).
- Sidebar order: Getting started, System (fixed), Components (fixed), each user section in file order (empty ones hidden), then "Composites" for user-made pieces with no section (fallback; current label).
- Structure rules (messages name the fix): `categories` only on `composite` pieces; each entry is a section id in `sections.json`; ids unique and kebab-case; one category per piece for now.
- Derived-layer check: a pure `deriveLayer(imports)` (nothing from `ui` → `system`; only System → `ui`; imports `ui` pieces → `composite`) must equal each piece's `meta.layer`, failing with "this piece imports …, so its layer is …". Current pieces must pass unchanged (report any that don't instead of changing them).
- [ ] Failing tests (unit: rules + `deriveLayer`; e2e: a fixture section appears in the sidebar — use a test-only sections file or a temporary composite if no real composite exists; report the approach) → implement → `pnpm gen && pnpm check`, Playwright, `pnpm test:consumer` → commit `feat(docs): user sidebar sections`.

### Task 4: Section commands
**Files:** `scripts/section.ts` (+ test), root script `section`.
- `pnpm section add <id> <label>`, `rename <id> <label>`, `remove <id>` (refuses while pieces use it, listing them), `move <piece> <id|none>` (composite pieces only). Each edits only `sections.json` or that piece's `meta.json` `categories`, then runs `pnpm gen`.
- No in-browser editing tonight (the hosted site is static; a local-only editor needs a dev-only write route — later). Claude can run these commands.
- [ ] Failing tests: each command's edits; `move` leaves every other byte of the piece and its registry targets unchanged (Review Focus 3); errors for unknown ids/pieces and library pieces → implement → `pnpm check` → commit `feat(scripts): section commands`.

### Task 5: Keyword search and `search_components`
**Files:** `meta.json` files (`meta.keywords: string[]` under shadcn's `meta`), `scripts/lib/meta.ts`, one shared ranking module (a location both the docs and `packages/mcp` can import without the MCP consumer path importing `apps/docs`; report it), `apps/docs/components/site-search.tsx`, `packages/mcp/src/server.ts` (+ sources), tests.
- Keywords for every piece: alternative names people search for (e.g. Badge: pill, tag, chip; Tabs: segmented, view switcher; Switch: toggle, on/off; Toggle Group: segmented control; Sonner: toast, notification). Plain words, not new component names.
- Ranking: exact name/title → name prefix → keyword exact → keyword prefix → description words → fuzzy; results split into "Matches" (name hits) and "Related" (keyword/description hits). Exact names always first.
- ⌘K shows both groups and an empty state.
- MCP: `search_components({ query })` returns the ranked list (name, title, layer, why it matched) in repo and consumer modes (consumer: keywords via the registry item's `meta`).
- [ ] Failing tests: "switch" → Switch first, Tabs/Toggle Group under Related; "pill" → Badge; "toast" → Sonner; no match → empty state; the MCP tool lists the same order → implement → `pnpm gen && pnpm check`, Playwright, `pnpm test:consumer` → commit `feat(docs): keyword search` (+ `feat(mcp): search_components`).

---

## Done when
- All five tasks on the branch with `pnpm check`, Playwright and `pnpm test:consumer` green; hosted site redeployed; build log updated; branch pushed.
