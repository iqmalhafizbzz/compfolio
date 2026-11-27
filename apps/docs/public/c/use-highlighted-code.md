# Use Highlighted Code

shadcn hook use-highlighted-code.

Status: stock

## Install

```bash
npx shadcn@4.23.0 add @compfolio/use-highlighted-code
```

Prompt: Add the Compfolio Use Highlighted Code component (@compfolio/use-highlighted-code) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Default

```tsx
export function Default() {
  return <code>{useHighlightedCode.name}</code>
}
```

## Agent rules

### Use Highlighted Code

Status: stock

`useHighlightedCode(value, language)` returns one entry per line of code: plain strings until the language has loaded (or if it is not listed), then highlighted React nodes. While code streams in, only new lines are tokenized. A trailing newline is trimmed so no empty last line appears.

Used by: the `code-block` examples (the component itself takes already-highlighted lines). It comes unchanged from shadcn; change `status` in meta.json if you edit it.

Rule: it needs a client component. Add new languages in `highlighter`, not here.
