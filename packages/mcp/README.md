# @compfolio/mcp

An MCP server that gives an agent what it needs to use Compfolio components correctly: the rules, the source, the examples and the tokens, merged in the order that decides who wins. It talks stdio, has no build step (`tsx` runs the TypeScript), and is private to this repo.

## Tools

| Tool | Returns |
| --- | --- |
| `list_components` | Every component with layer, status and description. Optional `layer` and `status` filters. |
| `get_component` | One component by `name`: the merged rules (labelled), then meta, source files and examples. A wrong name returns the closest names. |
| `get_tokens` | Semantic colour tokens (light, dark, what each maps to), radius and z-index, plus the rules on which to use when. |
| `get_rules` | The library-wide rules (global and motion) merged with your global overrides. |
| `search_components` | Pieces matching a `query`, ranked: name hits under **Matches**, then keyword, description and typo hits under **Related**, each row with name, title, layer and why it matched (`exact name`, `keyword: pill`, `close to: dialog`). The fifth tool, added by spec §8.2. |

`search_components` uses the same ranking as the docs site's ⌘K menu (`src/search.ts`, pure and shared by both): exact name or title, name prefix, a later word of the name, exact keyword, keyword prefix, description words, then (only when nothing else matched) a small typo tolerance. Keywords are the alternative names in each piece's `meta.json` under shadcn's free-form `meta` field (`"meta": { "keywords": ["pill", "tag"] }`). Repo mode reads them from `meta.json`; consumer mode reads them from each registry item's `meta.keywords`. With the registry unreachable, consumer mode searches the names in `.compfolio/library/` only.

`get_component` merges rules in this order, each under a heading that names its source file. Later layers win:

1. Library global
2. Library motion
3. System notes (the `AGENTS.md` of each System piece the component builds on, dependencies first; `tokens` is included for every ui and composite piece)
4. Component rules (the component's own `AGENTS.md`)
5. Your overrides: global
6. Your overrides: the component

## Two content sources

**Repo mode** reads the Compfolio repo's own folders (`rules/`, `system/`, `ui/`, `composites/`). Use it when working on Compfolio itself. It returns the raw sources, which still carry the `cn-*` style hooks (styled through `style.css`); consumer mode returns the registry's baked copy, with those hooks already resolved to utility classes. It caches the piece list and each piece's examples for the lifetime of the server process, so restart the server after editing a piece.

**Consumer mode** is for a project that installed Compfolio pieces with `npx shadcn@4.23.0 add @compfolio/<name>` (4.23.0 is the shadcn CLI version Compfolio's install flow is tested with). It reads rules from the project's `.compfolio/library/` (`rules/global.md`, `rules/motion.md` and one `<name>.md` note per piece) and your overrides from `.compfolio/overrides/`, and fetches the piece list, source files and examples from the registry (`<registry>/r/registry.json`, `r/<name>.json`, `r/<name>.examples.json`). Registry responses are cached per server run; a failed request is retried on the next call.

If the registry is not reachable (it times out after 3 seconds), the rules still come back. `get_component` then says `Source and examples unavailable: registry at <url> not reachable`, `list_components` lists the pieces found in `.compfolio/library/` with a notice, and `get_tokens` falls back to the project's installed `styles/semantic.css` when there is one.

Picking the source: `--source repo|consumer` wins. Without it, the server uses repo mode when the working directory is inside the Compfolio repo, and consumer mode when the working directory has a `.compfolio/` folder. Otherwise it exits with a message saying how to choose. A consumer project nested inside the Compfolio checkout (for example `fixtures/consumer`) counts as inside the repo, so it needs `--source consumer` explicitly.

| Option | Meaning | Default |
| --- | --- | --- |
| `--source repo\|consumer` | Which content source to use. | Detected, see above. |
| `--registry <url>` | Where the registry is served (consumer mode): a base URL. The `components.json` form `http://localhost:3000/r/{name}.json` is accepted and cut back to the base; anything that is not an http(s) URL is an error. | `https://compfolio-docs.compfolio-docs.workers.dev` (the hosted docs site; use `http://localhost:3000` for a local docs server: `pnpm --dir apps/docs dev`) |
| `--cwd <dir>` | The project whose `.compfolio/` is read. | The process working directory. |

## Register with Claude Code

`pnpm --dir <path>` runs the script with that folder as the working directory, so the project you registered from is not the process's working directory. Consumer mode therefore takes the project explicitly with `--cwd`. Flags after `mcp` pass through to the server untouched (checked with pnpm 12).

Repo mode:

```sh
claude mcp add compfolio -- pnpm --silent --dir "<path to Compfolio>" mcp
```

Consumer mode, with the docs server running (`pnpm --dir "<path to Compfolio>/apps/docs" dev`):

```sh
claude mcp add compfolio -- pnpm --silent --dir "<path to Compfolio>" mcp --source consumer --cwd "<path to your project>" --registry https://compfolio-docs.compfolio-docs.workers.dev
```

`--silent` keeps pnpm's own banner off stdout, where the protocol runs.

## How overrides layer

Your overrides live in `.compfolio/overrides/` in your project: `global.md` applies to every component, `<name>.md` to that one. The registry never writes there, so `npx shadcn@4.23.0 add @compfolio/<name> --overwrite` updates the library rules in `.compfolio/library/` and leaves your overrides alone. The server shows them last, so they win over everything the library says.
