# Fluid Hover

One highlight that follows the mouse across a list's items on the fast spring, snaps for keyboard focus, and leaves touch and pen alone.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/fluid-hover
```

Prompt: Add the Compfolio Fluid Hover component (@compfolio/fluid-hover) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Vertical List

```tsx
export function VerticalList() {
  const hover = useFluidHover()
  const [clicked, setClicked] = React.useState("none")
  const labels = ["Profile", "Billing", "Team", "Settings", "Keyboard shortcuts"]
  return (
    <div className="flex flex-col items-start gap-(--gap)">
      <ul {...hover.containerProps} className="relative isolate flex w-56 flex-col rounded-lg border p-1">
        <FluidHoverHighlight {...hover.highlightProps} />
        {labels.map((label, i) => (
          <li key={label}>
            <button type="button" className={item} {...hover.registerItem(i)} onClick={() => setClicked(label)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
      <Clicked value={clicked} />
    </div>
  )
}
```

## Tab Row

```tsx
export function TabRow() {
  const hover = useFluidHover()
  const [clicked, setClicked] = React.useState("none")
  const labels = ["All", "Unread", "Mentions and replies", "Archived"]
  return (
    <div className="flex flex-col items-start gap-(--gap)">
      <div {...hover.containerProps} className="relative isolate flex flex-wrap gap-(--gap)">
        <FluidHoverHighlight {...hover.highlightProps} />
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={clicked === label}
            className="flex h-(--control) items-center rounded-md px-(--px) aria-pressed:font-medium"
            {...hover.registerItem(i)}
            onClick={() => setClicked(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <Clicked value={clicked} />
    </div>
  )
}
```

## Nearest Grid

```tsx
export function NearestGrid() {
  const hover = useFluidHover({ nearest: true })
  const [clicked, setClicked] = React.useState("none")
  const labels = ["Inbox", "Drafts", "Sent", "Starred", "Spam", "Trash"]
  return (
    <div className="flex flex-col items-start gap-(--gap)">
      <div {...hover.containerProps} className="relative isolate grid w-full max-w-md grid-cols-3 gap-(--gap)">
        <FluidHoverHighlight {...hover.highlightProps} />
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            className={`${item} justify-center border`}
            {...hover.registerItem(i)}
            onClick={() => setClicked(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <Clicked value={clicked} />
    </div>
  )
}
```

## Agent rules

### Fluid hover

Status: personalised

One highlight that follows the mouse across a list's items, instead of each item lighting up on its own. It fades in where the pointer enters, slides between items on the fast spring, and fades out on leave. Keyboard focus moves it with no animation. Touch and pen get native behaviour: no highlight, taps click the item as usual.

When to use: menus, selects, comboboxes, the command menu, tabs, sidebars and lists, where every item is clickable and a slightly wrong click is harmless.

When not to: lists where only some items are clickable, or where a wrong click would hurt (delete, send, pay). Use plain per-item hover styles there.

API (`fluid-hover.tsx`):
- `useFluidHover({ nearest? })` returns `{ containerProps, registerItem, activeIndex, highlightProps }`.
  - Spread `containerProps` on the container and give it `relative isolate`, so the highlight sits behind the items.
  - Spread `registerItem(i)` on each item (its `ref` and `onFocus`), with `i` the item's position.
  - `activeIndex` is the item under the highlight, or `null` when it is hidden.
  - `nearest: true` is for gap-free lists and grids: with the mouse in a gap the highlight goes to the closest item, and a mouse click in a gap clicks that item. Without it, gaps do nothing.
- `<FluidHoverHighlight {...highlightProps} />`: render once, inside the container. `className` restyles it (default `rounded-md bg-accent`).
- `nearestIndex(rects, point)`: the index of the rect closest to a point, by distance to its edges; ties go to the lower index.

Rules:
- Do not also give the items their own `hover:` background; the highlight is the hover.
- Keep a visible focus indicator on the items: the highlight is hidden when fluid hover is off.
- `<html data-fluid-hover="off">` hides every highlight.
- Motion: opacity on the fast tier to appear and the fast exit duration to leave; transform plus the measured width and height on the fast tier to move (the measured-size exception recorded in `rules/motion.md`); keyboard snaps; under reduced motion it fades but never slides. Item rects are measured on pointer events and on resize, never per frame.
