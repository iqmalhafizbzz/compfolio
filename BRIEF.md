# Brief: Personal component library (Storybook replacement + agent-ready registry)

> Kickoff for Claude Code. Read this whole file, ask me the open questions at the bottom, then propose a plan before writing code.

## What I want

One repo that is:

1. **A place to store my components**: primitives, components, and composites (header, footer, cards…).
2. **A Storybook replacement**: a docs site with live previews, code, a props playground and toggles.
3. **Agent-ready**: each component has its own agent instructions, plus **global rules** (lint, tokens, a11y) that apply to the whole library. Agents reach it through an MCP server.
4. **Figma → component**: I paste a Figma link (especially for composites like a header) and an agent rebuilds it as a custom component **using my existing components**, not raw divs.

Inspiration: https://www.fluidfunctionalism.com/ (refined components, Base UI primitives, "fluid" hover, customization panel).

## Core principle

**Single source of truth.** Every component is a folder. The docs site, the registry and the MCP server all read from those folders. Nothing is duplicated by hand.

## Folder structure (proposal)

```
rules/
  global.md              ← library-wide agent rules (tokens, a11y, naming, motion)
tokens/                  ← design tokens (CSS variables / Tailwind theme)
components/
  button/
    button.tsx
    button.examples.tsx  ← named exports = examples (replaces *.stories)
    AGENTS.md            ← component-specific agent rules
    meta.json            ← { figmaUrl, status, layer, deps, codeConnect }
composites/
  header/                ← same shape as components
apps/docs/               ← the Storybook-replacement site
packages/mcp/            ← MCP server
scripts/
  import-figma.ts        ← `pnpm import <figma-url>`
  check.ts               ← token lint + structure validation
registry.json            ← generated shadcn-style registry
```

Layers: **primitives** (Base UI wrappers) → **components** → **composites**. A composite may only import from lower layers.

## Feature 1: Docs site (Storybook replacement)

- Sidebar generated from the folders, grouped by layer.
- Component page: every export from `*.examples.tsx` rendered live, with source code beneath it (copy button).
- **Props playground** generated from TS types (e.g. react-docgen-typescript). No hand-written controls.
- Toggles: theme (light/dark), viewport widths, density/size.
- **a11y check** per example (axe-core), shown as a badge or panel.
- Renders `AGENTS.md` and `meta.json` (status, Figma link) on the page.
- Nice to have: a "Make it yours" panel (accent, radius, font) that edits token CSS variables live.

## Feature 2: Agent instructions (two layers)

- `rules/global.md`: applies to everything. Examples: tokens only, no hardcoded colours/spacing; Base UI for interactive primitives; keyboard + focus requirements; naming; motion and hover conventions.
- `AGENTS.md` per component: when to use it, when not to, variants, gotchas.
- **Enforce, don't just document**: ESLint + Stylelint + a token-lint script + structure validation (`scripts/check.ts`) in CI and a pre-commit hook.

## Feature 3: Registry + MCP server

- Generate a **shadcn-compatible `registry.json`** from the folders so components install via the shadcn CLI (and its MCP).
- Custom MCP server (`packages/mcp`, TypeScript MCP SDK), tools:
  - `list_components({ layer?, status? })`
  - `get_component(name)` → **global rules + component AGENTS.md + source + examples + meta**, combined
  - `get_tokens()`
  - `get_rules()`
  - (later) `check_component(code)` → runs the lint/token checks
- Must work locally (stdio) first; HTTP transport later.

## Feature 4: Figma → component

- `pnpm import <figma-url> [--name header] [--layer composite]`
- Flow (via Claude Code headless + Figma MCP + my MCP):
  1. Pull design context, variables and a screenshot for the node.
  2. Use **Code Connect** to find which Figma instances already map to my components, and reuse them.
  3. Map Figma variables to my tokens (flag anything that doesn't map).
  4. Generate the folder: `.tsx`, `.examples.tsx`, `AGENTS.md` draft, `meta.json` with `figmaUrl`.
  5. Run `check`, and show a screenshot diff vs the Figma screenshot if feasible.
- **Resync**: `pnpm import --resync header` re-runs against the stored `figmaUrl`.
- Hover/motion isn't in Figma, so the agent follows `rules/global.md` and the component's `AGENTS.md` for it.
- Prerequisite: Code Connect mappings for primitives/components exist before composites are imported.

## Suggested phases

1. Scaffold the monorepo, tokens, `rules/global.md`, and **one** primitive (Button) end to end.
2. Docs site: sidebar, examples, code, playground, toggles, a11y.
3. Check script + lint + CI.
4. Registry generation + MCP server.
5. Code Connect for existing components + `import-figma` script, tested on a real header.
6. Customization panel and polish.

Stop after each phase so I can review.

## Open questions (ask me first)

1. Stack: Next.js? Vite? Tailwind v4 or CSS variables/modules? (Leaning: Next.js + Tailwind + Base UI.)
2. Package manager / monorepo tool (pnpm workspaces + Turborepo?).
3. Do I have existing Storybook stories or components to migrate into `*.examples.tsx`?
4. Figma file(s) to link, and are components already published as a library?
5. Any design skills/references the agent rules should point to (motion, interaction)?
6. Private only, or will the registry/docs be public later?
