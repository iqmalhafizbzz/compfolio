# Compfolio build log

The durable record of each phase: what landed, the decisions taken on your behalf, and the open questions waiting for you. (The detailed per-task ledger lives in `.superpowers/sdd/<plan>/progress.md`, which git ignores.)

## Open questions for you

1. **Merge Phase 1 into `main`?** Phase 1 sits on branch `phase-1` (Phase 2 continues on `phase-2`, branched from it). Nothing has been merged.
2. **A backdrop colour token?** Dialog/sheet/drawer backdrops use a literal `bg-black/10` and the slider thumb a literal `bg-white`, because neither shadcn nor Fluid has a token name for them. Do you want a token (and what name), or keep the two documented exceptions?
3. **Chart colours.** `chart-1…5` are interim: `chart-1` is your brand colour and `chart-2…5` rotate its hue by 72° steps. Pick a real palette in Phase 4.
4. **Move the repo out of iCloud.** iCloud keeps creating `file 2.ext` conflict copies (445 so far, moved into `.superpowers/icloud-duplicates/`). Moving the folder out of `~/Documents` (or renaming it to end in `.nosync`) stops it.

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
