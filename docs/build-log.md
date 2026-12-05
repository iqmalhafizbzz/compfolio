# Compfolio build log

The durable record of each phase: what landed, the decisions taken on your behalf, and the open questions waiting for you. (The detailed per-task ledger lives in `.superpowers/sdd/<plan>/progress.md`, which git ignores.)

## Overnight work (2026-12-04) — complete

You asked me to work through everything pending overnight. **All done**: 1,140+ unit tests, 308 browser tests, 80 install checks pass; the hosted site is redeployed (⌘K "pill" finds Badge there) and every branch is on GitHub. Final review: ready, with a tidy-up pass (`4bab760`: fallback chart colours spread, test-only pages no longer published, cleaner `pnpm section` errors, search tie-breaks). Did (plan `docs/superpowers/plans/2026-12-04-sections-and-search.md`, branch `sections-search`, from `phase-4b`): the two 4c items you already decided (brand-shade charts, docs loading `style.css` like installs), your own sidebar sections, keyword search + `search_components` for agents. Not doing (needs you): 4c styling, 4d, merging, the "describe what you need" box (spends API credit), and where your own components live on disk when they aren't composites. Everything is on GitHub (`iqmalhafizbzz/compfolio`), pushed after each finished item.

- **Brand-shade chart colours (done, `5721de4`, `17fe642`).** `chart-1` is your brand; `chart-2…5` are your brand's hue at four more lightnesses spaced evenly around it (between L 0.30 and 0.90, slightly less saturated so strong reds/magentas still spread). Checked across 1,296 brand colours: every one gives five clearly different series; a 100-brand browser test also checks none of them gets lost against the page background. Browsers without `mod()` (roughly Chrome 119–124) get a simpler fallback with fixed lightnesses. Note: if your brand itself is extremely light or dark, `chart-1` (the brand) can be hard to see on the matching theme — that's the "chart-1 = brand" choice. Review found the first formula failed for most brands; replaced.
- **Docs match installed projects (done, `34ac574`, `c07e7bf`).** The docs now load `style.css` in the components layer, so a component's own classes win over the hook styles, as in an installed copy. **Please look through the docs:** about 30 pieces' examples now render with their own classes winning (expected, but more than the two we knew about), and piece pages have 8px more space under the tabs (the docs' own `gap-4` now wins). Six small cases still differ from installs, because an install keeps a hook's state-specific class (on focus, from a breakpoint, while open) that the docs now override: accordion focus border, questionnaire buttons' height on wider screens, navigation-menu open/close timing (2), sidebar staying visible when collapsed to icons, and one harmless alert case. A test lists them and fails if a new one appears. Fully matching would mean rendering the baked code in the docs, which would remove the hooks Inspect shows — so not done.
- **Your own sidebar sections (done, `659007b`, `00e6a27`).** `sections.json` (at the repo root, empty for now) lists your sections and their order; a component joins one through shadcn's `categories` field in its `meta.json`. The sidebar shows Getting started, System, Components, then your sections (empty ones hidden), then Composites for your components with no section. Checks with messages that say how to fix: a section that doesn't exist, a library piece given a section, duplicate or reserved section ids, more than one section per component. Registry items carry the section. Today's sidebar looks the same (no sections yet). The "layer worked out from imports" check was dropped — see open question 3.
- **Section commands (done, `20c6616`).** `pnpm section add <id> <label>`, `rename <id> <label>`, `remove <id>` (refuses while components use it, and lists them), `move <component> <id|none>`. They give the same messages as `pnpm check`, write nothing when something's wrong, change only the section line of a component's `meta.json`, then regenerate the docs and registry. Claude can run them for you. Editing sections from inside the docs site is for later (the hosted site is static). Review clean.
- **Keyword search (done, `49900b0`, `5fcb825`).** Every component has a few alternative names in its `meta.json` (Badge: pill, tag, chip…; Tabs: segmented, view switcher…). ⌘K now shows **Matches** (name hits, exact names first) then **Related** (keyword and description hits, each with why it matched), small typos still find things ("dailog" → Dialog), and an empty state. Agents get the same results through a new MCP tool, `search_components`, in this repo and in your projects (keywords travel in the registry). Review approved. Final tidy-ups: shorter names win ties ("tab" → Tabs before Table), description matches are whole words, and three weak keywords replaced.

## Open questions for you

- **Your picks for Batch 1 (buttons & toggles).** Open the options board: https://compfolio-docs.compfolio-docs.workers.dev/options/1 — each decision shows its variants in light/dark × default/compact (compact needs a mouse). Reply with picks like `B1-corners: b, B1-hover: a`. Anything you don't mention: **open** ones stay stock (a), **confirm** ones take the decided look (b).

| Id | Kind | Question | Variants |
|---|---|---|---|
| `B1-corners` | open | Corner shape for buttons, toggles, badges | a stock (badges pill) · b badges use Kbd's small corner · c pill everywhere |
| `B1-hover` | open | How buttons/toggles show hover | a stock colour shade · b the `--hover` overlay tint |
| `B1-press` | confirm | Button press | a stock 1px nudge · b scale 0.97 on the fast tier (decided) |
| `B1-toggle-press` | open | Should toggles get press feedback too? | a none · b scale 0.97 |
| `B1-weight` | open | Label weight | a 500 · b 550 · c 600 |
| `B1-text` | confirm | Label size | a stock 14px · b body role 13/12px (decided) |
| `B1-glyph` | confirm | Icons/spinner follow size | a 16px always · b 16/14px (decided) |
| `B1-outline` | open | Outline button/toggle edge | a stock border + small shadow · b border only · c level-2 shadow on surface-2 |
| `B1-group-spacing` | open | Toggle groups gapped or joined | a gapped · b joined |
| `B1-chip` | confirm + open | Badges scale with size (decided); should Kbd too? | a stock · b badges scale, Kbd stays · c both scale |
| `B1-toggle-on` | confirm | Pressed toggle look | a stock muted fill · b `--selected` overlay (decided) |


- **4c Batch 0 — per-piece styles (done, `9451132`, `8c46cb2`).** A component can now hold its own style rules in `ui/<name>/<name>.css`; each rule replaces shadcn's rule for that hook in the generated `style.css` (so the registry and docs pick it up). Rules are kept exactly as written; on the size-token hooks a raw size stops the build with the token to use. Nothing uses it yet, so nothing looks different.
- **4c Batch 0 — popups keep size and surface (done, `65efe2e`, `d18ecc0`).** Menus, popovers, tooltips, select/combobox lists, dialogs, sheets and drawers now keep the size of where they were opened (a menu from a compact area is compact) and sit one surface step above it (+2 popups, +4 dialogs, capped at 8). Nothing looks different by default. Not yet: navigation-menu's size (menus batch) and alert-dialog's size (overlays batch). Re-running the shadcn importer now skips any component edited since import and lists it ("locally modified — merge by hand"), so these edits can't be wiped.
- **4c Batch 0 — lint exemptions + Card border rule (done, `6cd9042`, `d8d9421`).** `lintExempt` in a component's `meta.json` turns off one named rule for one named file, with a required reason — nothing wider. New rule `compfolio/card-border` flags a border or static ring added to a `<Card>` ("Card already has its edge"); removing an edge (`border-t-0`) and focus/hover rings are fine. It ships to your projects in `@compfolio/lint` too. Lint still 0 errors.
- **4c Batch 1 options board (done, `f0ead22`, `a5493b9`)** — live at `/options/1` (not in the sidebar or search). **Plus a site-wide fix (`e029838`):** shadcn sets every border's default colour to the border token, and we'd never had that rule — so plain borders across the docs drew in the text colour. Restored (it ships to your projects too, harmless if they already have it). Borders on the docs now look lighter: header, sidebar, right panel, example frames, and stock pieces like Alert, Item, Menubar, Table rows and Trace.
- **Waiting for you:** Batch 1 picks (table above). Batch 1 styling starts once you reply.

### Answered (2026-12-05)

- **Merge:** `main` fast-forwarded to `sections-search` and pushed — GitHub's default branch now shows the whole project; the phase branches stay as history. New work branches from `main`.
- **iCloud:** you'll move the folder out of `~/Documents` yourself (e.g. to `~/Code/Compfolio`) and reopen it. After moving: run `pnpm install` once; Claude's saved notes for this project are keyed to the folder path, so copy `~/.claude/projects/<old-path>/memory/` to the new project's folder (or ask me to rewrite them).
- **Your own components' layer:** they default to Composites (`composites/<name>/`); say "make this a Component" or "make this System" when one is really a building block. Lint enforces what each layer may import.
- **Phase 4c:** plan the batches; each batch shows you options in light/dark × default/compact before anything is styled.

### Decided (2026-12-04)

- **ui-sdk:** researched (Vercel Labs' headless behaviour library, beta; now a shadcn base). Stay on Base UI for now; revisit when it leaves beta. Not the foundation for the chat builder.
- **Your own sidebar sections + semantic search:** written into the design doc (§8.2). Sections are labels (shadcn's `categories`), not folders; System and Components stay fixed; only your own components move. (The idea that a new piece's layer is worked out from its imports turned out wrong — see open question 3.) Search: keywords + fuzzy first (exact names win), a "describe what you need" box later. Built overnight on 2026-12-04, ahead of 4c.

### Answered (2026-11-28)

- **Backdrop colour:** keep shadcn's literal `bg-black/10` (and the slider thumb's `bg-white`) as documented exceptions — no new token.
- **Chart colours:** five lightness steps of the brand colour (replacing the hue rotation). Built in 4c.
- **Hook styles vs a component's own classes:** the docs load `style.css` in the components layer, so the docs show exactly what an install gives you (combobox and navigation-menu change slightly in the docs). Built in 4c.
- **Icons:** Lucide only, as shadcn's default; revisit if a project needs another library.

## Hosted preview (2026-11-27)

The docs site is on Cloudflare (your account, Workers static assets): https://compfolio-docs.compfolio-docs.workers.dev — public to anyone with the link. Redeploy: `pnpm --filter @compfolio/docs build:static`, then `npx wrangler@4.168.0 deploy` from `apps/docs`. Install commands and the registry point at this hosted URL (`SITE_URL` in `apps/docs/lib/install.ts`); a local docs server serves the same registry at `http://localhost:3000`.

## Phase 4 — Personalise (4a and 4b complete; 4c waits for you)

Split into four plans, run in order: **4a** docs layout v2 (stock look), **4b** System behaviour pieces (fluid hover, scrollbars, reveal), **4c** personalising components in batches (you direct the look), **4d** the Edit inspector. Plan for 4a: `docs/superpowers/plans/2026-11-27-phase-4a-docs-layout-v2.md` (branch `phase-4a`, from `phase-5`) — approved 2026-11-27; **4a complete** (`0ee187b..97b8f6a`): 942 unit tests, 245 browser tests, `pnpm check` passes, redeployed to the hosted site.

**4b** plan: `docs/superpowers/plans/2026-11-28-phase-4b-system-behaviour.md` (branch `phase-4b`, from `phase-4a`) — you said plan and execute, so it ran without a separate review. **4b complete** (`1910a7b..b1966ee`): 993 unit tests, 290 browser tests, 80 install checks, redeployed. Four tasks: fluid hover, its Styler on/off, CSS reveal, scrollbars + `scroll-fade`.

- **4b Task 1 — fluid hover (done, `1910a7b..e83fc40`).** New System piece `fluid-hover` (`useFluidHover`, `registerItem`, `FluidHoverHighlight`, `nearest`): one highlight slides between items under a mouse on the fast spring tier; it fades in on entry, snaps for keyboard focus, ignores touch and pen, and in `nearest` mode sends gap clicks to the nearest item. Reviews found and fixed: press-on-one/release-on-another being treated as a click, gap clicks still working with fluid hover off, and the highlight using stale positions after an inner scroll. Docs page `/c/fluid-hover`. 260 browser tests.
- **4b Task 2 — fluid hover on/off (done, `3cc5d29`).** A "Fluid hover" switch in the Styler; saved, applied before the page paints, and older saved settings default to on. When it's off, items fall back to a plain hover background (the fluid-hover rules now require one). Review clean. 261 browser tests.
- **4b Task 3 — reveal (done, `05dfd8d`, `093a4f0`).** New System piece `reveal`, CSS only: `reveal-landing` / `reveal-product` fade and rise as they scroll into view (CSS view timelines), `reveal-items` staggers a list's items (40ms steps, done within 300ms), `reveal-swap` keeps a loading skeleton hidden for its first 160ms so quick loads never flash one. Content is never left hidden (no scroll-animation support → no animation; reduced motion → fade only). Review found that animated children (a pulsing skeleton, a spinner) looped the reveal forever — fixed: the reveal now yields to a child's own animation. Two knobs introduced here (no shadcn/Fluid equivalent): `--reveal-distance`, `--reveal-step`. 273 browser tests.
- **4b Task 4 — scrollbars (done, `62062a4`, `f0e72a6`).** New System piece `scrollbars`: a ScrollArea's scrollbar shows only while you hover or scroll (fast fade), touch devices get the native scrollbar, and `scroll-fade` fades only the edges with more content beyond them. shadcn's CSS already has a `scroll-fade` family (vertical-only `scroll-fade`, plus `-x`/`-y`/per-edge); ours extends plain `scroll-fade` to both directions and keeps shadcn's controls working (`scroll-fade-none`, edge sizes). Where scroll animations aren't supported, no edge fades at all — shadcn's own fallback faded both ends permanently. Review found the fade mask hid the keyboard focus ring entirely — fixed by drawing the ring on the scroll area's outer box. ScrollArea now brings `scrollbars` when installed. 286 browser tests.

- **4a Task 1 — top bar + sidebar (done, `0ee187b`, `1dab073`).** Theme toggle (System/Light/Dark) moved to the top bar; sidebar sections (Getting started with Introduction/Changelog/Rules, System, Components, Composites when it has items) collapse and remember it; the current page's section opens when you navigate to it and can still be collapsed. Review found a dead toggle on the current section and the top bar overflowing at phone width — both fixed. 203 browser tests.
- **4a Task 2 — Styler / Controls (done, `0dc3d36`, `d692c04`).** The right panel has Styler (brand, radius, size, copy tokens) and Controls (the playground's props) tabs; Controls only exists on pages with controls and is selected when it appears; if you pick Styler it stays picked while you move between component pages. Review found a one-frame flash of the wrong tab — fixed. 209 browser tests.
- **4a Task 3 — piece page tabs (done, `58d1655..c879c32`).** Piece pages are now header → install → **Playground · API · Rules** tabs; `/c/<name>#api` / `#rules` open that tab (no flash, Back/Forward work); every tab is in the page HTML. Playground has **Single** (live props or the first example), **Variants** (all examples, size matrix) and **Code** (copyable). Controls only show while the playground is. Reviews found: duplicate example ids from a hidden copy (fixed), a deep-link flash and then a blank panel before load (fixed), and a library-wide bug (below). 231 browser tests.
  - **Library-wide fix:** shadcn's components rely on `shadcn/tailwind.css` (it defines the `data-horizontal`, `data-selected`, … style variants that match Base UI's attributes), and we never imported it — horizontal separators were invisible, orientation styles on slider/scroll-area/tabs/toggle-group/button-group never applied, and every Command item looked selected. `primitives.css` now imports it, as shadcn's own setup does; the `tokens` registry item brings the `shadcn` package. Some stock pieces now look as shadcn intends (visible separators, stacked tabs).
- **4a Task 4 — Rules page (done, `093be24`, `d6c2663`).** Getting started → Rules shows how rule layers work, the global and motion rules, and every lint rule with its message, generated from `rules/*.md` and the lint package (also at `/rules.md` and in `llms.txt`). A "Your projects" column ticks the rules `@compfolio/lint` enforces in your projects (worked out from the shipped config) — review caught that my own wording had claimed all of them. 233 browser tests.
- **4a Task 5 — font picker (done, `5b83dbd`).** The Styler picks body, heading and code fonts from 10 sans + 2 mono, self-hosted (`@fontsource-variable/*`, downloaded only when chosen), on Tailwind's `--font-sans`/`--font-mono` and shadcn's `--font-heading` (heading defaults to the body font; installed components keep their heading font). Your saved settings from before carry over, and the font choice is set before the page paints (on a first, uncached visit the font file itself can still swap in). Copy tokens / install prompt include the font. Review clean. 236 browser tests.
- **4a Task 6 — Inspect (done, `069f26e`, `1d34fc5`).** An Inspect toggle in the Playground (Single view) outlines each part (`data-slot`) of the component; hovering or tabbing to a part shows its `cn-*` hooks and the token classes behind them (from shadcn's `createStyleMap` over `style.css`). Escape turns it off; screen readers hear only keyboard-focused details. Known limits: Single view only; parts inside popups aren't outlined. 243 browser tests.
- **4a final review (`97b8f6a`).** No serious issues. Polish: `#api`/`#playground` links no longer scroll the page down, ⌘K search lists the Rules page and says "Components", a stray line under the Styler removed, Rules page tidy-ups.
- **4b final review (`6fd9ba8`, `b1966ee`).** Fixed: fluid hover's `nearest` mode no longer turns clicks on a search box or scrollbar inside the list into item clicks; the highlight follows the item under a still mouse after scrolling inside a scroll area (recommended layout: the list inside the scroll area); the scrollbar fades out faster than in; motion rules list the two extra animated properties; the install test now installs the 4b pieces; a flaky scroll-fade test made robust.
- Left for 4c: grouped `nearest` menus need a plan for headings between groups; keep focused items out of the fade zone (`scroll-padding`).

### Decisions I made (Phase 4b)

- Fluid hover's highlight animates its measured width and height as well as position (items differ in size); the motion rules now say so. — One exception to "transform and opacity only".
- `reveal-swap`'s 160ms skeleton grace reuses the moderate motion duration (0.16s) so the CSS stays on tokens; it hides the skeleton with a `filter` fade so the stock pulse keeps working. — Two coupled values.
- System CSS that styles other elements' children sits in the components layer, so a component's own utilities win (a pulsing skeleton inside a reveal keeps pulsing); the scrollbar visibility rules are the exception, unlayered on purpose. — A convention for 4c.
- `scroll-fade` means both directions here (shadcn's means vertical only); shadcn's other `scroll-fade-*` classes behave as shadcn documents, but never fade where scroll animations are missing. — Swap to shadcn's exact behaviour if you prefer.
- New knobs with no shadcn/Fluid name: `--reveal-distance`, `--reveal-step`. — Rename if you have better names.
- The Styler's fluid hover switch affects only the System demo pages until 4c puts fluid hover into components. — None.

### Decisions I made (Phase 4a)

- Things that reach your projects through the registry: the `tokens` item now depends on `shadcn@4.23.0` and imports `shadcn/tailwind.css` (shadcn's own setup); `semantic.css` ships `--font-sans` / `--font-mono` / `--font-heading` theme tokens; `style.css` ships a `.cn-font-heading` rule. — Re-install `@compfolio/tokens` to pick them up.
- Controls show only while the Playground's Single or Code view is showing (hidden in Variants, API, Rules); Inspect works in Single only. — Variants coverage comes with the Edit inspector (4d).
- The top-bar theme toggle and the Styler stay in sync through a browser event rather than shared state. — Move to shared state if a third place needs the settings.
- Browser tests wait up to 10s per check (the dev server compiles pages on first visit). — Slower failures, no effect on the site.
- The lint report grew from 974 to 995 warnings: shadcn's variant classes are now recognised, so the classes behind them get linted too. — It's the 4c to-do list.
- Not built yet and assigned to 4d: Inspect's spacing overlay (spec §8.1), outlining parts inside popups.
- Logged for 4c (styling): the stock keyboard-hint (`Kbd`) colours have low contrast; the size matrix renders the first example extra times.

## Phase 5 — Registry + MCP (complete)

Branch `phase-5` (from `phase-3`). Plan: `docs/superpowers/plans/2026-11-26-phase-5-registry-mcp.md`.

Commits `b57827c..d42ee0b`. 899 unit tests, 195 browser checks, consumer round trip 67 checks (`pnpm test:consumer`, needs the network); `pnpm check` passes.

- Resumed after your docs-site layout decisions (now in the design doc, §8.1, built in Phase 4). Added **Task 5** (ship the lint config to your projects — the spec asked for it and my plan had dropped it) and the stale install-block note to Task 4.
- **Task 1 — registry (done, `2154834`).** `pnpm gen:registry` writes a shadcn-compatible registry into `apps/docs/public/r/`: `registry.json`, one `<name>.json` per piece (73) plus `compfolio-rules.json`, and `<name>.examples.json` for the MCP. Every item is validated with shadcn's own schema. Items depend on each other as `@compfolio/<name>`; every item brings `compfolio-rules` (global + motion rules and a `.compfolio/README.md`), and ui pieces bring `tokens`. Each item installs its agent notes as `.compfolio/library/<name>.md`. Approved (minor notes accepted).
- **Task 2 — consumer round trip (done, `1c1c1f7..44e0b36`).** `pnpm test:consumer` (separate from `pnpm check`, needs the network for npm installs) installs `@compfolio/button` — then dropdown-menu, calendar and sonner — into a throwaway project with the real shadcn CLI, checks the files are exactly Compfolio's (not shadcn's own), adds an override, pushes an update, and checks the override is untouched while the library rules refresh. 27/27. Two review rounds.
  - **Found and fixed:** the shadcn CLI strips every `cn-*` class on install, so installed components would have been unstyled. Fixed the way shadcn's own registry does it: the registry build bakes `style.css` into the shipped component code (shadcn's `createStyleMap`/`transformStyle`). Your source folders keep the `cn-*` hooks; only the registry output is baked. A test fails if a style rule is ever written in a shape the baking can't carry.
- **Task 3 — MCP server, repo mode (done, `b8a9b3e`).** `pnpm mcp` starts a stdio MCP server with the four tools from the spec: `list_components`, `get_component` (rules layered global → motion → System notes → the piece → your overrides, each under a labelled heading, then meta, source and examples), `get_tokens` (semantic tokens with light/dark values and the primitive each maps to, plus the "what to use" sections of `rules/global.md`) and `get_rules`. A misspelled name returns close matches. 840 tests; approved (its minor notes were fixed in Task 4). Not registered in your Claude config — Task 4 documents the one command.
- **Task 4 — MCP consumer mode + setup (done, `4ad74c5..d22c43d`).** In one of your projects, the server reads `.compfolio/library/` and your `.compfolio/overrides/`, and fetches source and examples from the registry; if the docs server isn't running it still returns the rules and says source is unavailable. It picks repo or consumer mode by itself (`--source`, `--cwd`, `--registry` override it). `packages/mcp/README.md` has the `claude mcp add` commands (not run — your config is untouched). The docs install block now shows the one-time `components.json` line the install command needs. 858 unit / 195 browser tests; approved, small notes fixed.
- **Task 5 — lint for your projects (done, `d9a8f2e..4ab48c7`).** `npx shadcn add @compfolio/lint` installs the lint config under `.compfolio/library/lint/`; your `eslint.config.mjs` spreads `consumerConfig()` and can turn any rule down after it; Stylelint `extends` the shipped config. Files Compfolio installed (and `.compfolio/`) are skipped by default — they're the library's, overwritten on update (`lintLibrary: true` lints them anyway). Updates never touch your config. Review found three real problems (CSS ignores not working through `extends`, ~840 errors on installed pieces, output that could differ between Node versions); all fixed and re-checked. 879 unit tests; consumer round trip 45 checks.
- **Final review + fix wave (`e10c20e`, `d42ee0b`).** The whole-branch review found two real gaps, both fixed with regression tests and re-checked: installed components didn't bring the size/typography CSS their classes read (a button would have had no height) — the registry now works out each piece's System CSS from the variables it uses; and the `motion` piece's notes and the library motion rules installed to the same file — library-wide rules now install to `.compfolio/library/rules/`, and the build refuses two items writing one file. Install commands now pin the tested shadcn version (`npx shadcn@4.23.0 add …`).
- **Setting it up in a project** (manual, once): add the `registries` line to `components.json`, `npx shadcn@4.23.0 add @compfolio/<name>` with the docs server running (`pnpm --filter docs dev`), import the installed `styles/*.css` as `.compfolio/README.md` says, and register the MCP server with the command in `packages/mcp/README.md`.

### Decisions I made (Phase 5)

- Installed files land where each `meta.json` already says (`styles/primitives.css`, `lib/utils.ts`, …) instead of the plan's `styles/compfolio/` folder: one source of truth. — Consumers get a plain `styles/` folder.
- shadcn CLI 4.23.0 pinned (4.23.1 was under 24 hours old). — A version bump later.
- Two `style.css` rules were rewritten so the baking can carry them, with the same result: 16px text in fields on touch screens is now `pointer-coarse:text-[16px]` on each field hook, and the questionnaire card layout is a `has-[…]:` variant on the card content hook. — None (checked with Tailwind's compiler and the touch tests).
- Docs layout v2 written into the design doc (§8.1) from your notes, with my recommendations you accepted: agent rules as a centre tab (Playground · API · Rules · Edit), the right panel split into Styler and Controls, a Getting started → Rules page generated from the rules and lint package, no "Add new" button until Phase 7, Showcase waits for composites, Edit is a token-bound inspector (no free canvas), a curated font list on Tailwind's `--font-sans`/`--font-mono`. — Built in Phase 4.
- Icons: checked that shadcn's CLI only swaps icon libraries for its `IconPlaceholder` element, not the direct `lucide-react` imports our 64 stock files use. So Lucide for now; per-project icon libraries are a Phase 4 decision (re-import keeping the placeholder). — None yet.
- The lint config ships as plain `.mjs` (types stripped at registry build) so your projects need no TypeScript loader for ESLint. — Shipped files are a little less readable than the source.
- Your lint config skips the files Compfolio installed, by default. — Flip `lintLibrary: true` if you want them linted.
- Library-wide rules install to `.compfolio/library/rules/global.md` and `rules/motion.md` (mirroring this repo's `rules/` folder) instead of `.compfolio/library/global.md`, because the `motion` piece's own notes need `.compfolio/library/motion.md`. Spec §7.2 updated. — Rename the folder if you prefer another name.
- Install commands pin shadcn 4.23.0 (the version the baking is tested against) instead of `@latest`. — Bump it together with the consumer test.
- Left for later (small, no effect today): the CSS-dependency scan misses Tailwind's typed `text-(length:--x)` form (every such piece gets the variable through `tokens` anyway), and any piece's CSS could become a variable "provider" (today only System pieces ship CSS). — Fold in when the registry builder is next touched.
- Translucent menus are baked in, so installed menus look like the library's; shadcn's `menuColor` setting doesn't apply (Compfolio doesn't use shadcn's theme settings). — Re-add the marker if you want per-project menu colour.

## Phase 3 — Checks (complete)

Branch `phase-3`, commits `559d314..9145959`. 813 unit tests, 195 browser checks; `pnpm check` passes from a clean checkout.

- Shared lint package (`packages/lint`): strict (errors) on code we've written or personalised, warnings on stock shadcn pieces; layer rules (system < ui < composites); accessibility; React hooks.
- Class rules with messages that name the fix: raw sizes, font sizes, palette colours, arbitrary values, fixed surfaces in ui, borders and shadows, text opacity, focus rings, hand-written durations.
- A motion rule (only the three spring speeds; no ease-in or `transition-all`) and CSS linting (no raw colours or timings in hand-written CSS).
- `pnpm check` runs everything (incl. "generated files match their sources"); `docs/lint-report.md` lists the remaining stock warnings per piece, split into source and examples — the Phase 4 to-do; a pre-commit hook; a CI workflow (validated locally — there's no remote yet).

### Decisions I made (Phase 3)

- Removing Tailwind's default colour/size classes is deferred to Phase 4, because stock components still use them; lint enforces the same rules meanwhile. — Defaults still exist until Phase 4.
- The six System pieces we wrote ourselves (motion, sizes, surfaces, tokens, typography, utils) are marked `personalised`, so their rules are strict. Example files are demo scaffolding: sizing rules only warn there; colour, motion and accessibility stay strict. — Example rules can be tightened later.
- ESLint 9 instead of 10 (the accessibility plugin doesn't support 10 yet). — An upgrade later.
- Deferred: JSX-aware "no border on a Card", reading `lintExempt` from meta.json, popups forwarding size. — Later phases.
- Phase 5 next instead of Phase 4 (see open question 5). — Phases swap order.

## Phase 2 — Docs site, stock look (complete)

Branch `phase-2`, commits `cfcbce1..d6c1685`. 628 unit tests, 195 browser checks, typecheck clean; `next build` pre-renders all 73 piece pages; verified in a production build (no page errors, heavy page data never reaches the browser).

- Generated page data from the folders: titles, nav, prev/next, the exact code of each example, agent notes; extracted prop types; `.md` for every page, `llms.txt`, `llms-full.txt`.
- Three-column site: sidebar from folders, ⌘K/Ctrl+K search, Introduction, Changelog.
- Piece pages: header, install block (registry goes live in Phase 5), Preview/Code examples, viewport and light+dark side-by-side toggles, a default/compact size matrix (pieces with a `size` prop), accessibility badges that re-check on every toggle, API table, props playground with controls in the right panel.
- "Make it yours": theme, brand colour (→ `primary`/`ring`, readable text colour picked automatically), radius, size; saved, versioned, applied before the page paints; Copy tokens, Copy install prompt, Reset.

### Decisions I made (Phase 2)

- Generators run in one `pnpm gen` command; page data stays on the server and only small slices reach the browser. — Prop plumbing.
- A test-only accessibility fixture page exists in development and returns 404 in production. — One tiny route.
- The `dark:` styling rule now picks the nearest light/dark container, so a dark preview on a light page works (a dark→light→dark triple nest stays light). — One selector.
- Deferred to Phase 4 (cheap §8 items were built now): a playground that runs the real examples with live props and Preview/Code tabs, controls grouped into props/state, popups opened in the size matrix, and the compact size flashing default before the page loads. — These land in Phase 4.

## Phase 1 — Scaffold, shadcn import, System foundations (complete)

Branch `phase-1`, commits `3bd6c0a..cb9d2ee`. 574 unit tests, 158 browser checks, typecheck clean, reproducible from a frozen lockfile offline.

- pnpm + Turborepo monorepo; `meta.json` schema; `@/` aliases generated from each folder's `files[].target`.
- 64 shadcn Base UI components imported as `stock` into `ui/*` from a pinned shadcn commit; re-runnable importer that never overwrites personalised work or hand-written examples/notes.
- Bare docs shell rendering every example in light/dark and default/compact.
- Tokens: shadcn names, Compfolio values, brand on `primary`/`ring`, `primary-foreground` by contrast, colours and shadows written once with `light-dark()`.
- System pieces written from scratch (Fluid as reference only): motion tiers, type scale, default/compact sizes, relative surface ladder with `Elevated`.
- `style.css`: Compfolio's own fill for shadcn's `cn-*` hooks — structure from shadcn's Vega, colours through token names, control/row sizes on size tokens, 16px editable fields on touch; 337 hooks still carry raw sizes for Phase 4 (listed in `system/tokens/style-report.md`).
- `rules/global.md`, `rules/motion.md`, an `AGENTS.md` per System piece, and a structure test over every folder.

### Decisions I made (Phase 1)

Each with what it costs if wrong.

- Work on branch `phase-1`; `main` holds only the docs. — Cost: none.
- Compact sizes and compact type switch off on touch screens (`pointer: coarse`). — One media wrapper to remove.
- TypeScript 7 kept (Next 16 accepted it). — A version bump.
- pnpm's 24-hour release-age guard is never loosened; too-new packages are pinned back instead. — Slightly older versions.
- Hand-written examples (and later hand-written agent notes) survive a re-import. — None.
- Example-only dependencies added; three chat examples (message, message-scroller, trace) are hand-written static demos because their upstream examples need an AI backend. — Three examples to maintain.
- A `paths.extra.json` adds the docs-only `@/components/example` alias. — One small config file.
- A plan test ("#808080 fails contrast with both black and white") was impossible; replaced with real assertions. — None.
- `background` = `surface-1`; theme colours declared on `:root, .light, .dark` so forced light/dark boxes work; brand only on `:root`; `--overlay` is a colour, not an RGB triplet. — Minor rework if you want different mechanics.
- The contrast helper lives in `system/tokens/` so the token files ship self-contained. — A file move.
- Type-scale classes are a literal map so Tailwind always generates them. — None.
- `registryDeps` lists bare item names (folder names), checked against imports by the structure test. — None.
- Shadows are written once with `light-dark()` instead of separate light/dark blocks. — A few transparent shadow layers.
- Utilities Vega needs but Tailwind lacks (`no-scrollbar`) are defined in `style.css`. — A tiny utility.
- Backdrop `bg-black/10` and slider thumb `bg-white` stay literal on a documented allow-list (see open question 2). — Two exceptions.
- Chart tokens derived from the brand (see open question 3). — Chart palette changes later.
- A nested default-size region resets only on provider wrappers (`[data-size="default"]:not([data-slot])`), because shadcn parts always emit `data-size="default"`. Phase 4 rule: components emit `data-size` only when the size is explicit. — One selector.
- Editable fields get 16px text on touch (plain px, no new token). — None.
- Phase 1 is not merged automatically; Phase 2 branches from it. — One merge step later.
