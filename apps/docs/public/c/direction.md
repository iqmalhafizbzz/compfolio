# Direction

Direction from shadcn/ui (Base UI).

Status: stock

## Install

```bash
npx shadcn@4.23.0 add @compfolio/direction
```

Prompt: Add the Compfolio Direction component (@compfolio/direction) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Default

```tsx
export function Default() {
  return (
    <div className="flex flex-col gap-4">
      <DirectionProvider direction="ltr">
        <CurrentDirection />
      </DirectionProvider>
      <DirectionProvider direction="rtl">
        <div dir="rtl">
          <CurrentDirection />
        </div>
      </DirectionProvider>
    </div>
  )
}
```

## Agent rules

### Direction

Status: stock

Imported from shadcn/ui (Base UI) at 055aa6b. Change `status` in meta.json when you edit it.

#### Links

- docs: https://ui.shadcn.com/docs/components/base/direction
- api: https://base-ui.com/react/utils/direction-provider.md
