# Phase 5 — Registry + MCP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user's other projects install Compfolio pieces with the shadcn CLI from a local registry, with layered agent rules (library rules overwritten on update, the consumer's overrides never touched), and give agents an MCP server that returns a piece's merged rules, source, examples and meta.

**Architecture:** `scripts/build-registry.ts` turns the piece folders into a shadcn-compatible registry (`apps/docs/public/r/registry.json`, `r/<name>.json`, `r/<name>.examples.json`) served by the docs app — generated, committed, drift-tested like every other output. Items depend on each other through the `@compfolio` namespace (shadcn's namespaced registries), never bare names (bare names resolve to shadcn's own registry). `packages/mcp` is a TypeScript MCP server (stdio) with two content sources behind one interface: the repo's folders, or a consumer project's installed `.compfolio/library/` + overrides + the registry URL.

**Tech Stack:** shadcn CLI 4.23 (registry schema + consumer installs), `@modelcontextprotocol/sdk` 1.x (server + in-memory client for tests), existing Vitest/tsx tooling.

**Spec:** `docs/superpowers/specs/2026-11-25-compfolio-design.md` §7.1–7.2 (rule layers, distribution), §7.4 (consumer path now), §9 (registry), §10 (MCP).

## Global Constraints

- Phase 5 order was swapped ahead of Phase 4 (ruling T, build log); pieces are still mostly `stock` — the registry ships them as they are.
- Consumers target: the user's own projects, registry served locally (docs dev server on port 3100, or a tiny static server over `apps/docs/public`). No npm publishing, no public hosting (spec §7.4).
- Registry items never ship `*.examples.tsx`; examples go in `r/<name>.examples.json` for the MCP (spec §7.4).
- Rule files: each item installs its `AGENTS.md` as `.compfolio/library/<name>.md`; the `compfolio-rules` item installs `rules/global.md` → `.compfolio/library/rules/global.md` and `rules/motion.md` → `.compfolio/library/rules/motion.md` (so they never collide with the `motion` piece's `.compfolio/library/motion.md`), plus `.compfolio/README.md`. Nothing ever writes `.compfolio/overrides/` or the consumer's own `AGENTS.md`/`CLAUDE.md` (spec §7.2).
- Rule merge order and labels (spec §7.1): global (+ motion) → System deps → component → consumer overrides (global, then component); each layer under a labelled heading so an agent can see where a rule came from.
- Generated registry files are committed; add them to `pnpm gen` and to `scripts/check.ts`'s generated paths.
- No invented names: item names = folder names; namespace `@compfolio`; MCP tool names exactly as spec §10.
- Do not change the user's Claude Code / MCP configuration; document the one command to register the server instead.
- pnpm 12: never add `minimumReleaseAgeExclude`. Clean-room. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't touch/stage `docs/kanban.html` / `docs/build-log.md`. Ignore iCloud `<file> 2.<ext>` copies. The pre-commit hook runs on commits (lint must stay at 0 errors).

## Review Focus

1. **Overrides survive an update:** install → write `.compfolio/overrides/button.md` → re-install with `--overwrite` → the override is byte-identical and the library file is refreshed. Test in Task 2.
2. **Dependency resolution:** installing `@compfolio/button` also brings `@compfolio/utils`, the tokens/style CSS and `compfolio-rules`; nothing resolves to shadcn's official items by accident. Tests in Tasks 1–2.
3. **Merge correctness:** `get_component` returns layers in order with labels; a piece with no overrides, an override-only-global case, and an unknown name (clear error listing close matches) all behave. Tests in Tasks 3–4.
4. **Registry validity:** every generated item parses with shadcn's own registry-item schema. Test in Task 1.
5. **Consumer mode without the registry server running:** the MCP still returns rules from `.compfolio/` and reports that source/examples are unavailable, instead of crashing. Test in Task 4.

---

### Task 1: Build the registry

**Files:** Create `scripts/build-registry.ts` (+ test), generated `apps/docs/public/r/registry.json`, `apps/docs/public/r/<name>.json`, `apps/docs/public/r/<name>.examples.json`; modify `package.json` (`gen:registry`, append to `gen`), `scripts/check.ts` (generated paths).

**Interfaces — Produces:**
- `buildRegistry(root: string): Promise<{ index: Registry; items: Map<string, RegistryItem>; examples: Map<string, { name: string; examples: { name: string; title: string; code: string }[] }> }>` (types from `shadcn/schema` if exported; otherwise a local zod mirror validated against it).
- Item per piece: `name` = folder, `type` from `meta.files[].type` (fallback by layer), `title`/`description` from docs data or meta, `dependencies` = `meta.deps`, `registryDependencies` = `meta.registryDeps` mapped to `@compfolio/<dep>` plus `@compfolio/compfolio-rules` and (for ui/composites) `@compfolio/tokens`; `files` = each `meta.files` entry with `content` and its `target`, plus `{ path: "AGENTS.md", type: "registry:file", target: ".compfolio/library/<name>.md", content }`.
- `tokens` item: the token/style CSS files as `registry:file` with targets under `styles/compfolio/` (primitives, semantic, sizes, typography, motion, surfaces, style), and the token TS files it already lists.
- `compfolio-rules` item: `rules/global.md`, `rules/motion.md` → `.compfolio/library/rules/`, and a generated `.compfolio/README.md` explaining the layers, the overrides folder, and the one line to add to the consumer's `AGENTS.md`/`CLAUDE.md` (and how to import `styles/compfolio/*.css` into their global CSS).
- `registry.json` = shadcn registry index (`name: "compfolio"`, `homepage`, `items` without file contents).

- [ ] **Step 1: Failing tests** — every generated item parses with shadcn's registry-item schema; `button` has `registryDependencies` containing `@compfolio/utils`, `@compfolio/tokens`, `@compfolio/compfolio-rules` and no bare names; `button` files include `.compfolio/library/button.md` and no `*.examples.tsx`; `button.examples.json` lists the same example names as docs data; `compfolio-rules` contains `.compfolio/README.md`; drift test (committed = generated) and a stale-file test for `r/`.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm gen && pnpm check`.
- [ ] **Step 5:** Commit `feat(registry): shadcn-compatible registry from piece folders`.

### Task 2: Consumer fixture and install/override/update test

**Files:** Create `fixtures/consumer/` (minimal project: `package.json`, `components.json` with `registries: { "@compfolio": "http://localhost:<port>/r/{name}.json" }` and aliases matching shadcn conventions, `tsconfig.json` with `@/*`, an `app/globals.css`), `scripts/consumer-test.ts`; root script `test:consumer` (not part of `pnpm test`/`check` — it installs npm deps and needs the network).

- The script: serve `apps/docs/public` on a free port with a tiny Node static server; copy the fixture to a temp dir; `pnpm dlx shadcn@<pinned 4.23.x> add @compfolio/button --yes` (or the CLI's non-interactive equivalent); assert installed files (`components/ui/button.tsx`, `lib/utils.ts`, `styles/compfolio/style.css`, `.compfolio/library/{button,global,motion}.md`, `.compfolio/README.md`); write `.compfolio/overrides/button.md`; change the registry's button rules (temporary copy of the served dir with an edited `button.json`) and re-run add with `--overwrite`; assert the override is byte-identical and `.compfolio/library/button.md` has the new text; clean up the temp dir and server.
- If the CLI can't run fully offline, that's fine for this separate script; record what needed the network.

- [ ] **Step 1:** Write the script with its assertions; run it against the current registry and see a failure that comes from a real gap (or, if Task 1 already satisfies it, temporarily break the expected override path to see the assertion fail, then restore — report which).
- [ ] **Step 2–4:** fix registry/fixture gaps → `pnpm test:consumer` passes; `pnpm check` passes.
- [ ] **Step 5:** Commit `test(registry): consumer install, override and update round trip`.

### Task 3: MCP server — repo mode

**Files:** Create `packages/mcp/{package.json,tsconfig.json,src/index.ts,src/server.ts,src/sources/repo.ts,src/merge.ts}` + tests; root script `mcp` (runs the stdio server from source via tsx) and a `build` producing `dist/index.js`.

**Interfaces — Produces:**
- `interface ContentSource { list(): PieceSummary[]; piece(name): PieceContent | null; globalRules(): RuleLayer[]; overrides(name?): RuleLayer[]; tokens(): TokensDoc }` with `RuleLayer = { label: string; source: string; markdown: string }`.
- `mergeRules(layers: RuleLayer[]): string` — concatenates in the given order, each under `## <label> (from <source>)`.
- `createServer(source: ContentSource): McpServer` registering exactly: `list_components({ layer?, status? })`, `get_component({ name })` → merged rules (global → motion → System deps' AGENTS (from registryDeps) → component AGENTS → overrides) + source files + examples + meta; `get_tokens()` → semantic tokens with their primitive mapping (from `system/tokens/token-values.ts` data or the generated semantic CSS) + the "what to use" tables from `rules/global.md` (borders, focus, sizes); `get_rules()` → merged global rules incl. global overrides.
- Repo source reads folders via `scripts/lib/meta.ts`, `rules/*.md`, and overrides from `<cwd>/.compfolio/overrides/` if present.
- Unknown name → an error result listing up to 5 close names (edit distance or prefix).

- [ ] **Step 1: Failing tests** with the SDK's in-memory client/server transport: tool list equals the four names; `get_component("button")` text contains the headings in order (global, motion, utils/tokens System notes, button, then an override written into a temp `.compfolio/overrides/button.md`); `list_components({ layer: "system" })` returns only system pieces; `get_component("buton")` returns an error mentioning "button"; `get_tokens` includes `--primary` and the border table.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm check`.
- [ ] **Step 5:** Commit `feat(mcp): MCP server with repo content source`.

### Task 4: MCP server — consumer mode, docs

**Files:** Create `packages/mcp/src/sources/consumer.ts` (+ test), `packages/mcp/README.md`; modify `src/index.ts` (mode selection: repo when run inside the Compfolio repo, consumer when `.compfolio/` exists in cwd, or `--source repo|consumer` and `--registry <url>` flags).

- Consumer source: rules from `.compfolio/library/*.md` + `.compfolio/overrides/*.md`; source files and examples fetched from `<registry>/r/<name>.json` and `<name>.examples.json`; `list_components` from `<registry>/r/registry.json`; when the registry is unreachable, rules still return and the result states that source/examples are unavailable (no crash).
- Docs install block (added 2026-11-26): the piece page's install block still says "The registry goes live in Phase 5" and shows a bare `npx shadcn@latest add @compfolio/<name>`. Replace the note with the one-time `components.json` `registries` entry the command needs (pointing at the docs server), keep Copy command / Copy prompt working, and update the e2e/unit tests that assert the old text.
- README: what the server does, the four tools, how to register it with Claude Code (`claude mcp add compfolio -- pnpm --dir <repo> mcp` for repo mode; consumer mode with `--source consumer --registry http://localhost:3100`), and how overrides layer.

- [ ] **Step 1: Failing tests** — consumer source over a temp project (library + overrides files) and a local static server serving `apps/docs/public`: `get_component("button")` merges library global → library button → overrides with labels and includes source from the registry; with the server stopped, the same call returns rules plus an "unavailable" note.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm check`; run `pnpm test:consumer` once more.
- [ ] **Step 5:** Commit `feat(mcp): consumer content source and setup docs`.

### Task 5: Lint config for consumer projects (added 2026-11-26, spec §7.2)

**Files:** modify `packages/lint/index.ts` (+ tests), `scripts/build-registry.ts` (+ tests), `scripts/consumer-test.ts`, `packages/lint/README.md`.

- Spec §7.2: "The lint config ships the same way, and consumers extend it and turn rules down or off in their own config." `compfolioConfig(root)` is built around this repo (layers, `meta.json` status), which a consumer doesn't have.
- Add a consumer entry to the lint package (e.g. `consumerConfig()`): the class rules, the motion rule and accessibility for the consumer's own files, strict, with no layer/status logic; plus the Stylelint config. Name it after what exists in the package; no invented token names.
- Ship it as a registry item named after its package, `lint` (`@compfolio/lint`), installing its files under `.compfolio/library/lint/` (library-owned, overwritten on update) with its npm deps; the `.compfolio/README.md` (compfolio-rules) gains the lines to add to the consumer's `eslint.config.*` / Stylelint config and how to turn a rule down or off there (mirroring overrides).
- Consumer test: install `@compfolio/lint`, wire it into the fixture's ESLint config, plant one violation (e.g. a raw palette colour class) and assert ESLint reports it; turn that rule off in the consumer config and assert it no longer reports; re-install with `--overwrite` and assert the consumer's config file is untouched.

- [ ] **Step 1:** failing tests (lint package unit test for the consumer entry; registry test for the `lint` item; consumer-test assertions).
- [ ] **Step 2–4:** implement → PASS; `pnpm check`; `pnpm test:consumer`.
- [ ] **Step 5:** Commit `feat(lint): ship the lint config to consumer projects`.

---

## Phase 5 done when

- `pnpm check` passes; `pnpm test:consumer` passes (network allowed for npm deps).
- The registry installs pieces with their dependencies and rule files; overrides survive updates.
- The MCP server answers the four tools in repo and consumer modes; setup is documented, not applied to the user's config.
- Consumer projects can install the lint config, extend it and turn rules down without updates overwriting their choices.
- Deferred: `check_component(code)` (spec "later"), HTTP transport, public hosting.
