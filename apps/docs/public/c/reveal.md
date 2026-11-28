# Reveal

CSS-only entrance motion: scroll-driven reveal for landing pages and the app, a staggered list entrance, and a skeleton-to-content swap with a grace period.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/reveal
```

Prompt: Add the Compfolio Reveal component (@compfolio/reveal) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Landing

```tsx
export function Landing() {
  return (
    <div data-scroller className={scroller}>
      <p className="mb-2 text-xs text-muted-foreground">Scroll down.</p>
      <div className="h-56" />
      <div data-reveal className={`reveal-landing ${card}`}>
        Landing section: fades in and rises 1.5rem as it enters.
      </div>
    </div>
  )
}
```

## Product

```tsx
export function Product() {
  return (
    <div data-scroller className={scroller}>
      <p className="mb-2 text-xs text-muted-foreground">Scroll down.</p>
      <div className="h-56" />
      <div data-reveal className={`reveal-product ${card}`}>
        In-app panel: fades in and rises 0.5rem as it enters.
      </div>
    </div>
  )
}
```

## Items

```tsx
export function Items() {
  const [run, setRun] = React.useState(0)
  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setRun((n) => n + 1)}>
        Replay
      </button>
      <ul key={run} data-items className="reveal-items flex w-56 flex-col gap-1 text-sm">
        {["Inbox", "Drafts", "Sent", "Archive", "Spam", "Trash", "Labels", "Settings"].map((label) => (
          <li key={label} className="rounded-md border px-3 py-1">
            {label}
          </li>
        ))}
      </ul>
    </div>
  )
}
```

## Swap

```tsx
export function Swap() {
  const [loading, setLoading] = React.useState(true)
  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setLoading((v) => !v)}>
        {loading ? "Finish loading" : "Load again"}
      </button>
      <div data-swap className="reveal-swap flex w-56 flex-col gap-2 text-sm">
        {loading ? (
          <>
            <div data-slot="skeleton" className="h-4 w-full animate-pulse rounded-md bg-muted" />
            <div data-slot="skeleton" className="h-4 w-2/3 animate-pulse rounded-md bg-muted" />
          </>
        ) : (
          <p>Loaded: a short summary of the data that replaced the skeleton.</p>
        )}
      </div>
    </div>
  )
}
```

## Agent rules

### Reveal

Status: personalised

CSS-only entrance motion, with no JavaScript. It uses the motion tiers (`--spring-*`), reads `prefers-reduced-motion`, and never leaves content invisible.

When to use:
- `reveal-landing`: a section on a landing page that should fade in and rise as it scrolls into view.
- `reveal-product`: the same inside the app, with a smaller rise. Use it sparingly: panels that appear far below the fold, not things people scan every day.
- `reveal-items`: put it on a container whose direct children should enter one after another (a list, a grid of cards). Steps are 40ms, only the first six children get their own step, and the whole entrance stays under 300ms.
- `reveal-swap`: put it on the container that holds a skeleton and then its content. The skeleton stays invisible for the first 160ms, so a fast load never flashes it, and the content that replaces it fades in on the fast tier.

When not to: anything people trigger by keyboard or do many times a day, content that must be readable the instant the page loads (headings in the first screen), or long lists (only the first six children stagger; for the rest use no motion).

Notes:
- `reveal-landing` and `reveal-product` follow the nearest scrolling ancestor with a view timeline (`animation-timeline: view()`), so the element must have somewhere to scroll from. An element already fully in view at load shows with no motion.
- Where view timelines are unsupported, `@supports not (animation-timeline: view())` shows the content as it is, with no animation.
- Under reduced motion every class keeps the opacity fade and drops the rise.
- `reveal-swap` marks a skeleton as any `[data-slot="skeleton"]` inside it (the stock Skeleton), and fades in its direct children that are not skeletons. It delays the skeleton with a transition on `filter`, so the Skeleton's own pulse keeps working. Where `@starting-style` is unsupported the skeleton simply shows at once.
