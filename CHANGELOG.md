# Changelog

## Phase 1: scaffold, shadcn import, System foundations

- pnpm + Turborepo monorepo; `meta.json` schema; `@/` aliases generated from each folder's `files[].target`.
- 64 shadcn Base UI components imported as `stock` into `ui/*` from a pinned shadcn commit, with a re-runnable importer that never overwrites personalised work.
- Bare docs shell rendering every example in light and dark, default and compact.
- Tokens: shadcn names, Compfolio values, brand on `primary` and `ring`.
- System pieces: motion tiers, type scale, default and compact sizes, relative surface ladder with `Elevated`.
- `style.css`: Compfolio's own fill for shadcn's `cn-*` hooks.
- `rules/global.md`, `rules/motion.md`, an `AGENTS.md` per System piece, and a structure test over every folder.
