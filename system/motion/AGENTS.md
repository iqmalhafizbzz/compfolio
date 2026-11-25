# Motion

Status: stock

Three spring tiers so every animation in the library speeds up and slows down together. Use `spring.fast` for small state changes (hover, press), `spring.moderate` for most enter and exit motion, `spring.slow` for large surfaces such as sheets and dialogs. None of them bounce.

API:
- `spring.fast | moderate | slow`: pass as a motion `transition`. Each has `duration`, `bounce: 0` and `exit.duration` (the shorter leave time).
- `exitFallbackMs(tier)`: exit duration in ms plus 100, for a timer that unmounts an element if its exit animation never reports back.
- CSS: `--spring-<tier>-duration`, `--spring-<tier>-ease` (a sampled `linear()` curve) and `--spring-<tier>-exit-duration`, plus `--ease-out` and `--ease-in-out`. For CSS-only transitions use these instead of inventing timings.

Rules:
- Use a tier; do not hardcode durations or easings in components.
- `motion.css` is generated from `springs.ts` by `pnpm build:tokens`; edit the TypeScript and rebuild.
