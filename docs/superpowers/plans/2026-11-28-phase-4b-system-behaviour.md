# Phase 4b — System behaviour pieces — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recreate the System's behaviour pieces from Fluid's principles (clean-room, from the spec only): fluid hover, scrollbars with `scroll-fade`, and CSS reveal — each a System piece with a docs page and demos — plus the Styler's fluid-hover on/off.

**Architecture:** Three new folders under `system/` (one per piece, `meta.json` + source + examples + `AGENTS.md`, picked up automatically by the docs, registry and MCP). Fluid hover is a React hook + highlight component that measures on events (never per frame) and moves one absolutely positioned highlight with transforms on the fast spring tier. Scrollbars and reveal are CSS pieces built on Base UI's ScrollArea attributes and CSS scroll/view timelines, timed only with the `--spring-*` tokens. Applying these to components is Phase 4c.

**Tech Stack:** React 19, Base UI ScrollArea, Tailwind v4, CSS scroll-driven animations, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` §6.1 (motion tiers), §6.2 (Fluid × Emil decisions), §6.3 (fluid hover), §6.10 (scrollbars and reveal), §8.1 (Styler: fluid hover on/off).

## Global Constraints

- Clean-room: build from the spec text only; never open, fetch or copy from the Fluid Functionalism repo or site.
- Names come from the spec: `useFluidHover`, `registerItem`, `FluidHoverHighlight`, `nearest`; `scroll-fade`; `reveal-landing`, `reveal-product`, `reveal-items`, `reveal-swap`. Folder names: `system/fluid-hover`, `system/scrollbars` (spec §6.10 heading), `system/reveal`. No other new public names without a reason recorded in the report.
- Motion (§6.1–6.2): only the three spring tiers (`spring.*` in TS, `--spring-<tier>-duration|ease|exit-duration` in CSS); exits faster than entrances; animate transform and opacity only (exception: measured px width/height of the fluid-hover highlight, recorded as a decision); never `scale(0)`; hover only on hover-capable pointers; keyboard moves snap (no animation); reduced motion keeps opacity fades and drops movement; never read the DOM per frame.
- Content is never left invisible: every reveal must show its content when scroll-driven animations are unsupported (`@supports` guard) and under reduced motion.
- New pieces are `status: "personalised"` (authored code, strict lint). Every piece: `meta.json` (files with targets, `registryDeps` for local imports), `AGENTS.md` (when to use, when not to — e.g. fluid hover is skipped where a wrong click would hurt or only some items are clickable), at least one example.
- New CSS files ship through the registry: add each to `STYLE_ORDER` in `scripts/build-registry.ts` in the right import position; the `.compfolio/README.md` import list test and `pnpm test:consumer` must stay green.
- UI stays stock shadcn-simple in demos (the library's own `@/components/ui/*`).
- pnpm 12: never add `minimumReleaseAgeExclude`. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't touch/stage `docs/kanban.html` / `docs/build-log.md`. Ignore iCloud `<file> 2.<ext>` copies. Pre-commit must pass; lint 0 errors. The full Playwright suite starts its own dev server on 3100.

## Review Focus

1. **Touch and pen get native behaviour:** a touch or pen tap on a fluid-hover list shows no highlight and clicks the tapped item normally. Test in Task 1 (Playwright `hasTouch` / `pointerType`).
2. **Keyboard snaps, mouse slides:** arrowing/tabbing through items moves the highlight with no transition; mouse movement between items animates. Test in Task 1.
3. **Gaps:** in `nearest` mode, a click in the gap between items activates the nearest item (and only in `nearest` mode). Test in Task 1.
4. **Reveal never hides content:** with `prefers-reduced-motion: reduce`, and in a browser without `animation-timeline` support (simulate by asserting the `@supports` fallback rule), revealed content is visible (opacity 1). Test in Task 3.
5. **Fluid hover off:** with the Styler's fluid hover off, no highlight renders anywhere and items keep their normal hover styles; the setting survives reload and old saved settings without the field default to on. Test in Task 2.

---

### Task 1: Fluid hover piece

**Files:** Create `system/fluid-hover/{meta.json, fluid-hover.tsx, fluid-hover.test.tsx, fluid-hover.examples.tsx, AGENTS.md}`; Modify `rules/motion.md` (each task adds one line pointing to its piece); Test `tests/e2e/smoke.spec.ts` (or a new `tests/e2e/system.spec.ts`).

**Interfaces — Produces** (target `lib/fluid-hover.tsx`):
- `useFluidHover(options?: { nearest?: boolean }): FluidHover` where `FluidHover = { containerProps: React.HTMLAttributes<HTMLElement> & { ref: React.Ref<HTMLElement> }; registerItem: (index: number) => { ref: React.RefCallback<HTMLElement>; onFocus: React.FocusEventHandler } ; activeIndex: number | null; highlightProps: FluidHoverHighlightProps }`.
- `FluidHoverHighlight(props: FluidHoverHighlightProps & { className?: string })` — one absolutely positioned element inside the (relatively positioned) container; `data-slot="fluid-hover-highlight"`; `aria-hidden`.
- Behaviour (spec §6.3, §6.2):
  - Mouse only (`pointerType === "mouse"`); touch and pen are ignored entirely.
  - On pointer entry into the container the highlight appears at the hovered item with an opacity fade (fast tier) and no slide; subsequent moves between items translate it with `transform` on the fast tier (`--spring-fast-duration` / `--spring-fast-ease`), width/height set from the measured item rect (the one recorded exception); on pointer leave it fades out on the fast exit duration.
  - Measure item rects on pointer events and on resize (ResizeObserver), never per animation frame.
  - `nearest`: while the pointer is inside the container but over no item, the highlight goes to the nearest item; a click in a gap is routed to that item (`item.click()`). Without `nearest`, gaps hide nothing and route nothing.
  - Keyboard: focusing an item (`registerItem(i).onFocus`) sets `activeIndex` and moves the highlight with no transition (snap) when focus is visible (`:focus-visible` semantics) — no fade-in either.
  - `prefers-reduced-motion: reduce`: no transform/size transition; opacity fade only.
  - Hidden entirely when the document has `data-fluid-hover="off"` on `<html>` (Task 2 sets it; until then always on).
- Examples: a vertical list (menu-like), a horizontal row of tab-like buttons of different widths, and a grid with `nearest` — each built from stock `@/components/ui/button` or plain list items.

- [ ] **Step 1: Failing tests** — unit (vitest; switch this file to a DOM environment the repo already supports, or add `// @vitest-environment happy-dom`/`jsdom` if one is installed — check; if none, cover the pure parts — `nearestIndex(rects: DOMRectLike[], point: {x:number;y:number}): number` exported from the same file — in unit tests and the rest in e2e): `nearestIndex` picks the closest rect by distance to its edges, ties to the lower index; e2e on `/c/fluid-hover`: mouse hover on item 2 shows the highlight at item 2's rect; moving to item 3 animates (computed `transition-property` includes `transform` and the transform changes over time); Tab/arrow focus moves it with `transition-duration: 0s`; a touch tap (context with `hasTouch`) shows no highlight and activates the item; grid with `nearest`: clicking a gap point between two items fires the nearer item's click; without `nearest` it fires nothing; reduced motion (emulateMedia) → no transform transition.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS; `pnpm gen && pnpm check`; full Playwright.
- [ ] **Step 5:** Commit `feat(system): fluid hover`.

### Task 2: Fluid hover on/off in the Styler

**Files:** Modify `apps/docs/lib/make-it-yours.ts` (+ test), `apps/docs/components/make-it-yours.tsx`, `apps/docs/app/layout.tsx` (pre-paint script); Test `tests/e2e/docs.spec.ts`.

**Interfaces:** `Overrides` gains `fluidHover: boolean` (default `true`). No `STORAGE_VERSION` bump: `migrateOverrides` fills a missing `fluidHover` with `true` for v1 and v2 data. The pre-paint script sets `document.documentElement.dataset.fluidHover = "off"` when saved `fluidHover === false` (and removes it otherwise); the Styler's switch (stock `@/components/ui/switch`, labelled "Fluid hover") updates the attribute live and saves. Copy tokens output is unchanged (it's a behaviour setting, not a token); Copy install prompt mentions "fluid hover off" only when off.

- [ ] **Step 1: Failing tests** — unit: `migrateOverrides({v:2, …no fluidHover})` → `fluidHover: true`; `{v:2, fluidHover:false}` kept. e2e: on `/c/fluid-hover` turning the switch off removes every `[data-slot=fluid-hover-highlight]` from view and hovering shows none; reload keeps it off with the attribute present at DOMContentLoaded; turning it on restores the highlight.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** PASS; `pnpm check`; full Playwright.
- [ ] **Step 5:** Commit `feat(docs): fluid hover on/off in the Styler`.

### Task 3: Reveal piece

**Files:** Create `system/reveal/{meta.json, reveal.css, reveal.examples.tsx, AGENTS.md}` (+ a unit test that parses `reveal.css` if useful); Modify `scripts/build-registry.ts` (`STYLE_ORDER`), the docs global CSS import of System CSS (wherever `motion.css`/`sizes.css` are imported for the docs — follow that pattern); Test e2e.

**Interfaces — Produces** (target `styles/reveal.css`), CSS-only (§6.2: Fluid's view-timeline reveal):
- `reveal-landing` — landing-page entrance as the element scrolls into view: opacity 0→1 and a short upward translate, over a view-timeline range; stronger than product.
- `reveal-product` — the in-app version: opacity and a smaller translate.
- `reveal-items` — on a container: its direct children reveal with a stagger; in-app steps 30–80ms with the whole stagger under 300ms (§6.2), using `animation-delay` from child index (`:nth-child` up to a fixed count; later children share the last delay).
- `reveal-swap` — skeleton → data: inside a `.reveal-swap` container, a stock Skeleton (`[data-slot="skeleton"]`) only becomes visible after a 160ms grace period (so fast loads never flash a skeleton), and content that replaces it fades in on the fast tier.
- Timings only from `--spring-*` variables (the 160ms grace is a delay, written as `calc(var(--spring-moderate-duration))` = 0.16s — the moderate tier's enter duration; if that coupling is wrong, stop and report). Min start scale rule doesn't apply (no scale). Reduced motion: opacity only, no translate. `@supports not (animation-timeline: view())`: content shown with no animation.

- [ ] **Step 1: Failing tests** — e2e on `/c/reveal`: an off-screen `reveal-product` element is at opacity < 1 before scrolling and 1 after scrolling it fully into view; with reduced motion its transform stays `none`; `reveal-items` children get increasing `animation-delay` capped so the last ≤ 300ms total; `reveal-swap`: a skeleton inserted and removed within 100ms is never visible (computed opacity stays 0 during that time), one kept for 400ms becomes visible; unit or e2e: the stylesheet contains an `@supports not (animation-timeline: view())` block that sets the reveal classes to `animation: none; opacity: 1`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement; add `reveal` to `STYLE_ORDER` after `motion`. **Step 4:** PASS; `pnpm gen && pnpm check`; full Playwright; `pnpm test:consumer`.
- [ ] **Step 5:** Commit `feat(system): CSS reveal`.

### Task 4: Scrollbars piece

**Files:** Create `system/scrollbars/{meta.json, scrollbars.css, scrollbars.examples.tsx, AGENTS.md}`; Modify `ui/scroll-area/meta.json` (`registryDeps` += `scrollbars` so installing ScrollArea brings it), `scripts/build-registry.ts` (`STYLE_ORDER`), the docs CSS imports; Test e2e.

**Interfaces — Produces** (target `styles/scrollbars.css`):
- Base UI ScrollArea behaviour (spec §6.10 "thin custom scrollbars … native scrolling on touch"), as rules on the stock slots (`[data-slot="scroll-area-scrollbar"]`, `[data-slot="scroll-area-thumb"]`, the viewport slot):
  - The custom scrollbar is visible only while hovering the area or scrolling (Base UI's `data-hovering` / `data-scrolling` attributes — verify the exact names in the installed `@base-ui/react`), fading on the fast tier; thickness stays as the stock style sets it (tuning is Phase 4c).
  - On touch (`@media (pointer: coarse)`), the custom scrollbar is hidden and the viewport uses native scrolling/scrollbars.
- `scroll-fade` utility: edge masks on a scroll container that appear only on the edges with more content beyond them (no fade at the start when scrolled to the top, none at the end when at the bottom), for both axes, using CSS scroll timelines (`animation-timeline: scroll(self …)`) animating the mask; `@supports` fallback: no mask (content fully visible). Works on a ScrollArea viewport and on any overflow container.

- [ ] **Step 1: Failing tests** — e2e on `/c/scrollbars`: a ScrollArea's scrollbar is hidden at rest and visible while hovering; with `hasTouch` + coarse pointer emulation the custom scrollbar is not displayed and the viewport is natively scrollable; `scroll-fade` on a list scrolled to the top has no top mask and a bottom mask, at the bottom the reverse (assert computed `mask-image` or a sampled pixel alpha at the edges); installing check: `ui/scroll-area` item's registryDependencies include `@compfolio/scrollbars`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement; add `scrollbars` to `STYLE_ORDER` after `surfaces`. **Step 4:** PASS; `pnpm gen && pnpm check`; full Playwright; `pnpm test:consumer`.
- [ ] **Step 5:** Commit `feat(system): scrollbars and scroll-fade`.

---

## Phase 4b done when

- `pnpm check`, the full Playwright suite and `pnpm test:consumer` pass.
- `/c/fluid-hover`, `/c/reveal`, `/c/scrollbars` exist with working demos, API (where there are props) and Rules tabs; the Styler has fluid hover on/off.
- `rules/motion.md` points to the three pieces (one line each); no component uses them yet (Phase 4c).
