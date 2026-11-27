# Highlighter

shadcn helper highlighter.

Status: stock

## Install

```bash
npx shadcn@4.23.0 add @compfolio/highlighter
```

Prompt: Add the Compfolio Highlighter component (@compfolio/highlighter) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Default

```tsx
export function Default() {
  return <code>@/lib/highlighter</code>
}
```

## Agent rules

### Highlighter

Status: stock

`loadHighlighter(language)` lazily creates a shared Shiki highlighter and loads the requested language on first use, with short aliases such as `js`, `sh`, `py`. Add a language by adding one dynamic import to its `languages` table; it resolves to `null` for a language that is not listed.

Used by: `use-highlighted-code`. It comes unchanged from shadcn; change `status` in meta.json if you edit it.

Rule: keep the language list short, since every entry is a lazy chunk a consumer may ship.
