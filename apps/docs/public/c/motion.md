# Motion

Three spring tiers (fast, moderate, slow) for motion, with generated CSS duration and linear() easing variables.

Status: personalised

## Install

```bash
npx shadcn@4.23.0 add @compfolio/motion
```

Prompt: Add the Compfolio Motion component (@compfolio/motion) to this project and follow its agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json" first.

## Tiers

```tsx
export function Tiers() {
  const [on, setOn] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className="w-fit rounded-md border px-3 py-1 text-sm"
        onClick={() => setOn((v) => !v)}
      >
        Toggle
      </button>
      {(["fast", "moderate", "slow"] as const).map((name) => (
        <div key={name} className="flex items-center gap-3">
          <code className="w-20 text-xs text-muted-foreground">{name}</code>
          <div className="relative h-8 flex-1 rounded-md bg-surface-2">
            <motion.div
              className="absolute top-1 left-1 size-6 rounded-sm bg-primary"
              animate={{ x: on ? 192 : 0 }}
              transition={spring[name]}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
```

## Agent rules

### Motion

Status: stock

Three spring tiers so every animation in the library speeds up and slows down together. Use `spring.fast` for small state changes (hover, press), `spring.moderate` for most enter and exit motion, `spring.slow` for large surfaces such as sheets and dialogs. None of them bounce.

API:
- `spring.fast | moderate | slow`: pass as a motion `transition`. Each has `duration`, `bounce: 0` and `exit.duration` (the shorter leave time).
- `exitFallbackMs(tier)`: exit duration in ms plus 100, for a timer that unmounts an element if its exit animation never reports back.
- CSS: `--spring-<tier>-duration`, `--spring-<tier>-ease` (a sampled `linear()` curve) and `--spring-<tier>-exit-duration`, plus `--ease-out` and `--ease-in-out`. For CSS-only transitions use these instead of inventing timings.

Rules:
- Use a tier; do not hardcode durations or easings in components.
- `motion.css` is generated from `springs.ts` by `pnpm build:tokens`; edit the TypeScript and rebuild.
