# Utils

cn(): merge class names with clsx and tailwind-merge.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/utils
```

Prompt: Add the Compfolio Utils component (@compfolio/utils) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Merge Classes

```tsx
export function MergeClasses() {
  const active = true
  return (
    <code>
      {cn("px-2 py-1", active && "bg-primary", "px-4")}
    </code>
  )
}
```

## Agent rules

### Utils

Status: stock

`cn(...inputs)` joins class names with clsx and resolves Tailwind conflicts with tailwind-merge (the last class wins). Every `ui/*` component imports it as `@/lib/utils`.

Its tailwind-merge config will be extended so the type-scale classes merge correctly. Keep the `cn` signature unchanged.

Rule: build every `className` with `cn()` so a caller's classes override the defaults predictably instead of fighting them.
