# Changelog

## Phase 4b: System behaviour pieces

- **Fluid hover** (`fluid-hover`): one highlight slides between list items under the mouse; keyboard moves snap; touch and pen get native taps; `nearest` mode sends clicks in the gaps to the nearest item. On/off in the Styler.
- **Reveal** (`reveal`): CSS-only `reveal-landing`, `reveal-product`, `reveal-items` and `reveal-swap`; content is never left hidden.
- **Scrollbars** (`scrollbars`): the ScrollArea scrollbar shows on hover or scroll, native on touch; `scroll-fade` fades only edges with more content.

## Phase 4a: docs layout v2

- Top bar with the theme toggle (System / Light / Dark) and search; collapsible sidebar sections, including a new Rules page.
- Piece pages as Playground · API · Rules tabs, with links straight to a tab (`/c/button#api`); Playground has Single, Variants and Code views and an Inspect overlay that shows each part's style hooks and token classes.
- Right panel split into Styler (brand, radius, size, fonts) and Controls.
- Font picker: 10 body fonts and 2 code fonts, self-hosted.
- Fixed across the library: shadcn's `shadcn/tailwind.css` is now imported, so separators, orientation styles and Command menus look as shadcn intends.

## Phase 5: registry and MCP server

- A shadcn-compatible registry served by the docs site at `/r/`: add `"registries": { "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" }` to a project's `components.json`, then `npx shadcn@4.23.0 add @compfolio/<name>`.
- Installed components arrive with Compfolio's styles baked in, plus the System CSS and agent rules they need.
- Agent rules install into `.compfolio/library/`; your own `.compfolio/overrides/` are never touched by updates.
- `@compfolio/lint`: the lint config for your projects, which you extend and turn down in your own config.
- An MCP server (`pnpm mcp`) with `list_components`, `get_component`, `get_tokens` and `get_rules`, in this repo or in a project that installed Compfolio. Setup: `packages/mcp/README.md`.

## Phase 3: checks

- Shared lint config: strict on personalised work, warnings on stock pieces; class, motion and CSS rules with messages that name the fix.
- `pnpm check`, a pre-commit hook and a CI workflow; `docs/lint-report.md` lists the remaining stock warnings.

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
