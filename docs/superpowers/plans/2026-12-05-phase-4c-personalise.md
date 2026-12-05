# Phase 4c — Personalise components — Plan (roadmap + Batch 0 + Batch 1 prep)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the 64 stock components onto the System (motion tiers, fluid hover, sizes, `Elevated`, typography, tokens) in batches, with the user choosing the look of each batch from an options board, and flip each to `personalised` with strict lint and its own `AGENTS.md`.

**Architecture:** Personalised hook rules live in the piece's own folder (`ui/<name>/<name>.css`, `.cn-*` rules only); `scripts/build-style.ts` replaces Vega's rules for those hooks with the piece's own when generating `system/tokens/style.css`, so baking, the registry and the docs keep working unchanged. Before each batch is styled, an **options board** (a docs route `/options/<batch>`, deployed to the hosted site) shows each open style decision as 2–3 rendered variants in light/dark × default/compact; nothing is committed to the components until the user picks.

**Spec:** §6 (System), §6.2 (Fluid × Emil decisions), §7.3 (lint table incl. "Remove Tailwind defaults", "Popups forward size and surface level"), §12 phase 4, build log deferrals.

## Roadmap

| Batch | Pieces | Needs the user |
|---|---|---|
| **0 — Groundwork** | per-piece hook CSS in build-style; popups forward `data-size` + surface level (unit test per popup); lint reads `lintExempt`; JSX-aware "no border on Card"; components emit `data-size` only when explicit | No |
| **1 — Buttons & toggles** | button, button-group, toggle, toggle-group, badge, kbd, spinner | Picks on the options board |
| 2 — Form fields | input, textarea, input-group, input-otp, native-select, select, combobox, checkbox, radio-group, switch, slider, label, field | Picks |
| 3 — Menus & popups | dropdown-menu, context-menu, menubar, popover, hover-card, tooltip, command, navigation-menu (fluid hover, `Elevated`, moderate tier; grouped `nearest` menus with headings) | Picks |
| 4 — Overlays | dialog, alert-dialog, sheet, drawer, toast, sonner (slow tier) | Picks |
| 5 — Navigation & layout | tabs, accordion, collapsible, sidebar, breadcrumb, pagination, separator, scroll-area, resizable, aspect-ratio, card, item, empty, table | Picks |
| 6 — Content & data | avatar, alert, progress, skeleton, calendar, carousel, chart, code-block, attachment, bubble, message, message-scroller, marker, trace, questionnaire, direction | Picks |
| Final | remove Tailwind default colour/size/duration utilities from the theme (§7.3 row 1); review the docs/install divergence list; Kbd contrast; size-matrix duplicates; `scroll-padding` in fade zones | No |

Each styled batch gets its own short plan after the previous one lands (picks → implement → review → deploy → push).

## Global Constraints

- No look is committed without the user's pick on the options board. Batch 0 changes no visual output (except where a test proves a bug).
- No invented token names (shadcn first, then Fluid). Lint strict on `personalised` pieces. Clean-room. pnpm: never add `minimumReleaseAgeExclude`. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't touch/stage `docs/kanban.html` / `docs/build-log.md`; the controller pushes.
- `pnpm check`, the full Playwright suite and `pnpm test:consumer` green after every task.

## Review Focus

1. **Per-piece hook CSS changes nothing until used:** with no piece CSS present, generated `style.css`, the registry and baked sources are byte-identical. Test in Task 1.
2. **Popups keep the trigger's size and surface:** a menu opened from a compact region is compact; a popover inside a dialog sits one surface level above it. Test in Task 2.
3. **`lintExempt` is honoured and narrow:** an exempt rule is off only for the named file/rule, never the whole piece. Test in Task 3.

---

### Task 1: Per-piece hook CSS in build-style
**Files:** `scripts/build-style.ts`, `scripts/lib/style-codemod.ts` (+ tests), `scripts/lib/meta.ts` (no schema change if the CSS is found by convention `<name>.css`; otherwise a `files` entry of type `registry:style` targeting nothing — choose and report), structure test.
- If `ui/<name>/<name>.css` exists, every `.cn-*` rule in it replaces the Vega rule for that hook in the generated `style.css` (same order position); hooks not mentioned keep Vega's rule. Only bare single-class `@apply` rules allowed (the existing rule-shape guard applies). The piece CSS is not shipped separately (it's folded into `style.css`).
- [ ] Failing tests: an override replaces exactly one hook; unknown hook in a piece CSS → error naming the hook; no piece CSS → byte-identical output (Review Focus 1) → implement → `pnpm build:style && pnpm gen && pnpm check`, `pnpm test:consumer` → commit `feat(style): per-piece hook CSS`.

### Task 2: Popups forward size and surface level
**Files:** popup pieces (dropdown-menu, context-menu, menubar, popover, hover-card, tooltip, select, combobox, command popups, navigation-menu), `system/sizes`, `system/surfaces` (+ tests).
- Popup content rendered in a portal re-applies the trigger's resolved size (`data-size`) and sits one surface level above its anchor's level (`Elevated offset`, per spec §6.6), without changing stock looks otherwise. Components emit `data-size` only when the size is explicit (Phase 1 rule).
- [ ] Failing tests (unit per popup: compact region → popup content compact; inside a dialog → surface level dialog+N) → implement → `pnpm check`, Playwright → commit `feat(ui): popups forward size and surface level`.

### Task 3: Lint reads `lintExempt`; JSX-aware Card border
**Files:** `packages/lint` (+ tests), `scripts/lib/meta.ts` (`lintExempt` shape: `{ file, rule, reason }[]`).
- `lintExempt` entries turn one rule off for one file, with a required reason; unknown rules/files error.
- A JSX-aware rule: adding a border class to `<Card>` (or `cn-card` root) reports "Card already has its edge (§6.6)".
- [ ] Failing tests → implement → repo lint counts reported before/after → commit `feat(lint): lintExempt and the Card border rule`.

### Task 4: Batch 1 options board (prep; no component changes)
**Files:** `apps/docs/app/options/[batch]/page.tsx` (+ data file for the options), e2e.
- For Batch 1 (button, button-group, toggle, toggle-group, badge, kbd, spinner), list the open decisions — each grounded in shadcn/Fluid/Emil or the spec, not invented — and render 2–3 variants per decision side by side in light/dark × default/compact using scoped preview CSS (the variants are previews only; they don't touch the components). Candidate decisions: corner shape (radius token vs pill for badge/toggle), hover treatment (shade vs `--overlay` tint), press feedback (Emil `scale(0.97)` decided — show on/off for confirmation), font weight (medium vs semibold), icon-button sizes, ghost/outline emphasis, badge density.
- Each decision has an id; the page tells the user to reply with picks like `B1-radius: b`.
- Not in the sidebar; linked from the build log and the board; deployed with the site.
- [ ] e2e: the page renders every decision with its variants in both themes and sizes; axe passes → commit `feat(docs): options board for batch 1`.

## Done when (this plan)
- Tasks 1–4 landed, checks green, site redeployed with `/options/1`, pushed; build log asks the user for Batch 1 picks.
