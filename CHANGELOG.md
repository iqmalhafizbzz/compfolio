# Changelog

## Phase 2: docs site

- Sidebar and Cmd/Ctrl+K search over every piece.
- Piece pages with Preview/Code for each example, install block and copy-prompt.
- Size matrix (default and compact) for pieces with a `size` prop.
- Accessibility badges on each piece.
- API table and playground generated from the component source.
- Make it yours: theme, brand colour, radius and size, remembered across pages, with copyable tokens and an install prompt.
- Every page also served as Markdown (`/c/<name>.md`), plus `llms.txt` and `llms-full.txt`, generated from the same data.
- Stock look: no Compfolio-specific styling beyond the Phase 1 tokens.

## Phase 1: scaffold, shadcn import, System foundations

- pnpm + Turborepo monorepo; `meta.json` schema; `@/` aliases generated from each folder's `files[].target`.
- 64 shadcn Base UI components imported as `stock` into `ui/*` from a pinned shadcn commit, with a re-runnable importer that never overwrites personalised work.
- Bare docs shell rendering every example in light and dark, default and compact.
- Tokens: shadcn names, Compfolio values, brand on `primary` and `ring`.
- System pieces: motion tiers, type scale, default and compact sizes, relative surface ladder with `Elevated`.
- `style.css`: Compfolio's own fill for shadcn's `cn-*` hooks.
- `rules/global.md`, `rules/motion.md`, an `AGENTS.md` per System piece, and a structure test over every folder.
