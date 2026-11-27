# Use Mobile

shadcn hook use-mobile.

Status: stock

## Install

```bash
npx shadcn@4.23.0 add @compfolio/use-mobile
```

Prompt: Add the Compfolio Use Mobile component (@compfolio/use-mobile) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Default

```tsx
export function Default() {
  const value = useIsMobile()
  return <p>{String(value)}</p>
}
```

## Agent rules

### Use Mobile

Status: stock

`useIsMobile()` returns true when the viewport is narrower than 768px and updates when the window is resized across that line. It starts as false on the server and first render, so layout that depends on it can shift after mount.

Used by: `sidebar` (switches to a sheet on small screens). It comes unchanged from shadcn; change `status` in meta.json if you edit it.

Rule: use it for behaviour that must change by viewport (mount a different component). For appearance only, use Tailwind breakpoints instead, which need no JavaScript.
