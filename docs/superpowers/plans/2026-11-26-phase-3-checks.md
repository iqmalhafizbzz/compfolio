# Phase 3 — Checks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce the rules in `rules/global.md` / spec §7.3 with tools, not just words: ESLint (tokens, sizing, colours, surfaces, borders, text opacity, layers, a11y), a custom motion rule, Stylelint for CSS, one `pnpm check` command, a pre-commit hook and a CI workflow — with every message naming the fix so an agent can correct itself.

**Architecture:** A workspace package `packages/lint` (`@compfolio/lint`) holds the shared ESLint flat config, the custom rules and the Stylelint config, so consumers can extend it later (spec §7.2). Strictness follows each folder's `meta.json.status`: `stock` pieces (all of `ui/*` today) are not yet personalised, so the System rules report **warnings** for them and **errors** everywhere else (personalised pieces, composites, system pieces the rules target). A generated report lists the stock warnings per piece — the Phase 4 to-do list.

**Tech Stack:** ESLint 10 (fall back to 9 if a plugin's peer range rejects 10 — say so), typescript-eslint 8, eslint-plugin-react-hooks 7, eslint-plugin-jsx-a11y 6, eslint-plugin-boundaries 7, eslint-plugin-better-tailwindcss 4, Stylelint 18, simple-git-hooks 2, plus the existing Vitest/Playwright.

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` §7.3 (enforcement table), §7.2 (lint config ships to consumers), §6.4–6.6, §4.3.

## Global Constraints

- Every lint message names the fix (e.g. "Use `h-(--control)` (size token) instead of `h-9`").
- No invented token/prop/convention names (shadcn first, then Fluid); rule IDs under the `compfolio/` prefix are tool names, not design tokens, and are fine.
- **Removing Tailwind's default palette/text/duration utilities from the theme is deferred to Phase 4 (controller ruling R1):** the stock `style.css` and stock examples still use `text-sm`, palette steps etc.; stripping them now would break every stock component. Phase 3 enforces the same rules by lint instead, strict on non-stock code.
- `pnpm check` must pass on the current repo (0 errors); stock warnings are allowed and reported.
- pnpm 12: never add `minimumReleaseAgeExclude`; pin versions that pass the 24h release-age policy. If a package needs a build script, list it in `allowBuilds` only if truly required.
- Clean-room: never open/fetch the Fluid Functionalism repo or site. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't touch/stage `docs/kanban.html` or `docs/build-log.md`. Ignore iCloud `<file> 2.<ext>` copies.
- No remote exists yet: the CI workflow is written and validated locally (by running its steps), not executed on GitHub.

## Review Focus

1. **False positives on legitimate code:** `cn-*` hook classes, size tokens (`h-(--control)`), type-scale classes (`text-(length:--fs-body)`), the two allowed literals (`bg-black/10`, `bg-white`) in `style.css`, `data-*` variants — none may be flagged. Tests in Tasks 2 and 4.
2. **Status-driven strictness:** flipping one ui piece to `personalised` in a fixture turns its warnings into errors; composites are always strict. Test in Task 1.
3. **Generated and vendored files** (`apps/docs/lib/generated/*`, `system/tokens/*.css` generated outputs, `scripts/fixtures/*`) are never linted as authored code. Test in Tasks 1 and 4.
4. **The hook doesn't block a commit for unrelated reasons** (e.g. it only lints staged files; a docs-only commit is fast). Test in Task 5.
5. **Clean checkout:** `pnpm install --frozen-lockfile && pnpm check` passes. Verified in Task 5.

---

### Task 1: Lint package, scope by status, base config

**Files:** Create `packages/lint/{package.json,eslint.config.ts|js,scope.ts,index.ts}`, root `eslint.config.js` (re-exports the package config), `packages/lint/scope.test.ts`; root scripts `lint`, `lint:report`.

**Interfaces — Produces:**
- `lintScope(root: string): { strict: string[]; stock: string[]; ignored: string[] }` — globs: `stock` = files of pieces whose `meta.json.status === "stock"`; `strict` = all other piece files + `composites/**` + `apps/docs/**` (docs app gets base + a11y rules, not token rules — see Task 2); `ignored` = generated/vendored paths (`apps/docs/lib/generated/**`, `apps/docs/lib/*-index.ts`, `apps/docs/public/**`, `scripts/fixtures/**`, `**/*.css` for ESLint).
- `compfolioConfig(root): Linter.Config[]` — typescript-eslint recommended, react-hooks recommended, jsx-a11y recommended (warn on stock, error on strict), `eslint-plugin-boundaries` layers: `system` may not import `ui`/`composites`; `ui` may not import `composites`.
- `pnpm lint` runs ESLint over the repo; exits non-zero only on errors.

- [ ] **Step 1: Failing tests** — `lintScope` on a temp fixture (one stock ui piece, one personalised ui piece, one composite): stock file in `stock`, the other two in `strict`, a generated path in `ignored`. Using ESLint's `Linter`/`ESLint` API on fixtures: a `system` file importing `@/components/ui/x` → boundaries error; a jsx-a11y violation (`<img>` without alt) → error in a strict file, warning in a stock file.
- [ ] **Step 2–4:** FAIL → implement (pin versions) → PASS; `pnpm lint` on the repo: 0 errors (report the warning count).
- [ ] **Step 5:** Commit `feat(lint): shared lint package with status-based strictness`.

### Task 2: Token and class rules (better-tailwindcss)

**Files:** Modify the lint package config; create `packages/lint/class-rules.ts` (+ test).

**Interfaces — Produces:** `classRules: { pattern: string; message: string }[]` for `better-tailwindcss/no-restricted-classes`, applied with **error** to strict piece/composite files and **warn** to stock files; not applied to `apps/docs/**` beyond `no-unknown-classes`. Rules (each message names the fix):
- raw control sizing in components: `h-\d+(\.\d+)?`, `size-\d+(\.\d+)?`, `px-\d+(\.\d+)?`, `py-\d+(\.\d+)?`, `gap-\d+(\.\d+)?` → size tokens (`h-(--control)`, `px-(--px)`, `gap-(--gap)`, `size-(--icon)`); zero values (`*-0`) allowed;
- font sizes `text-(xs|sm|base|lg|xl|\dxl)` → type roles (`typeClass()` / `text-(length:--fs-<role>)`);
- arbitrary values `\w+-\[[^\]]+\]` (except `[--…]`/`var(…)` forms) → named tokens;
- palette colours `(bg|text|border|ring|fill|stroke|outline|…)-(black|white|<palette>)(-\d+)?(/\d+)?` → semantic tokens (allow nothing here — the two literals live only in generated `style.css`, which ESLint doesn't lint);
- text opacity `text-(foreground|muted-foreground)/\d+` → `muted-foreground`;
- fixed surfaces `(bg|shadow)-surface-\d` in `ui/` → `<Elevated>`;
- focus via `ring-` utilities on focus variants → the `ring` token outline rule from `rules/global.md` (message only; keep the pattern narrow to `focus-visible:ring-\d`).
Also `better-tailwindcss/no-unknown-classes` (warn everywhere, using `apps/docs/app/globals.css` as the Tailwind entry) and `no-conflicting-classes` (warn).

- [ ] **Step 1: Failing tests** — a table of `[className, file kind, expected]`: `h-9` in a strict ui file → error with a message mentioning `h-(--control)`; `h-(--control)` → clean; `cn-button-size-default` → clean; `text-(length:--fs-body) leading-(--lh-body)` → clean; `text-foreground/60` → error mentioning `muted-foreground`; `bg-surface-3` in ui → error mentioning `Elevated`; `bg-blue-500` → error; `px-0` → clean; same `h-9` in a stock file → warning.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm lint` still 0 errors.
- [ ] **Step 5:** Commit `feat(lint): token and class rules with fix-naming messages`.

### Task 3: Motion rule

**Files:** Create `packages/lint/rules/motion.ts` (+ RuleTester test); register as `compfolio/motion`.

Rule flags (error strict / warn stock), each message naming `spring.fast|moderate|slow` from `@/lib/springs`:
- a JSX `transition` prop (or a `transition:` key inside `animate`/`exit`/`variants` objects) whose object literal has a numeric `duration` or `ease`/`type` other than via a `spring.*` member reference;
- string `ease: "easeIn"` / `"ease-in"` anywhere in motion props, and the classes `ease-in`, `transition-all` in className strings;
- allowed: `transition={spring.fast}`, `transition={spring.slow.exit}`, `{ ...spring.moderate, delay: 0.05 }` (delay is fine), `transition={{ duration: 0 }}` (an explicit snap is allowed by the motion rules).

- [ ] **Step 1: Failing RuleTester cases** for each flagged and allowed form above.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm lint` 0 errors.
- [ ] **Step 5:** Commit `feat(lint): motion rule enforcing spring tiers`.

### Task 4: Stylelint for CSS

**Files:** Create `packages/lint/stylelint.config.js`, root `stylelint.config.js`, test; root script `lint:css`.

- Rejects in authored CSS: hex/rgb/hsl/oklch/lab colour literals, named colours, hand-written `transition-duration`/`animation-duration` numbers and `cubic-bezier(...)`/`ease-in` timing functions — messages point to `var(--…)` tokens and `--spring-*`.
- Ignored (generated or the token source of truth): `system/tokens/semantic.css`, `system/tokens/style.css`, `system/motion/motion.css`, `system/typography/typography.css`, `system/surfaces/surfaces.css`, `system/tokens/primitives.css`, `scripts/fixtures/**`, `apps/docs/.next/**`, `node_modules`. Hand-written token files (`system/sizes/sizes.css`) are allowed numbers but not colours.
- Tailwind v4 at-rules (`@theme`, `@utility`, `@custom-variant`, `@source`, `@apply`) must not be flagged as unknown.

- [ ] **Step 1: Failing tests** (stylelint Node API on fixture strings): `color: #fff` in an authored file → error naming tokens; `transition: opacity 300ms ease-in` → error naming `--spring-*`; `@theme inline { … }` → clean; `color: var(--foreground)` → clean; the same `#fff` in an ignored generated file → not reported.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm lint:css` on the repo: 0 errors.
- [ ] **Step 5:** Commit `feat(lint): stylelint for authored CSS`.

### Task 5: `pnpm check`, stock report, pre-commit hook, CI

**Files:** Create `scripts/check.ts` (+ test), `scripts/lint-report.ts`, `docs/lint-report.md` (generated), `.github/workflows/ci.yml`; modify root `package.json` (`check`, `lint:report`, `prepare`, `simple-git-hooks` config).

- `pnpm check` runs, in order, stopping at the first failure with a clear heading: `pnpm gen` then `git diff --exit-code` over generated paths (drift), `pnpm typecheck`, `pnpm lint`, `pnpm lint:css`, `pnpm test`. (E2E stays separate: `pnpm e2e`.)
- `pnpm lint:report` writes `docs/lint-report.md`: per stock piece, its warning count by rule, sorted by count — the Phase 4 personalisation to-do; a drift test keeps it current.
- Pre-commit hook (simple-git-hooks via the root `prepare` script, no build script needed): lints only staged `.ts/.tsx` with ESLint and staged `.css` with Stylelint (errors block, warnings don't), and runs `vitest run tests/structure.test.ts` when any `meta.json`/piece file is staged. A commit touching only `docs/**` runs nothing heavy.
- CI (`.github/workflows/ci.yml`): Node from `.node-version`, `corepack enable`, `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm exec playwright install --with-deps chromium`, `pnpm e2e`. Since there's no remote, validate by running the same commands locally in a clean temporary worktree.

- [ ] **Step 1: Failing tests** — `check.ts` exposes `steps()` returning the ordered step list (assert order and commands); `lint-report` on a fixture of two stock pieces produces the expected table; drift test for `docs/lint-report.md`; a unit test for the hook's staged-file router (given staged paths → which commands run: `docs/x.md` only → none; `ui/button/button.tsx` → eslint + structure test; `system/sizes/sizes.css` → stylelint).
- [ ] **Step 2–4:** FAIL → implement → PASS; run `pnpm check` (pass), then in a clean temporary worktree under `/private/tmp/claude-501/` run the CI steps (`pnpm install --frozen-lockfile && pnpm check && pnpm e2e`) and remove the worktree.
- [ ] **Step 5:** Commit `feat(check): pnpm check, lint report, pre-commit hook, CI workflow`.

---

## Phase 3 done when

- `pnpm check` and `pnpm e2e` pass from a clean checkout; the CI workflow's steps pass locally.
- Every §7.3 lint row is enforced and tested, except the items deferred below; messages name the fix.
- `docs/lint-report.md` lists the lint warnings per piece (source and examples apart) for Phase 4.

### Deferred (not part of Phase 3)

- **Remove Tailwind defaults** (R1): ruled to Phase 4.
- **Popups forward size**: Phase 4, with the popup work.
- **JSX-aware "no border on Card"**: the Borders row's "a border added to `Card`" needs JSX-aware linting; only the class-level border colour check ships now.
- **`lintExempt` reading**: `meta.json.lintExempt` is not read by the lint config yet.
