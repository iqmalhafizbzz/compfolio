// Three motion tiers. Pass to motion's `transition`, e.g. `transition={spring.moderate}`.
// `exit` is the shorter duration to use when an element leaves.
export const spring = {
  fast: { type: "spring", duration: 0.08, bounce: 0, exit: { duration: 0.06 } },
  moderate: { type: "spring", duration: 0.16, bounce: 0, exit: { duration: 0.12 } },
  slow: { type: "spring", duration: 0.24, bounce: 0, exit: { duration: 0.16 } },
} as const

export type SpringTier = (typeof spring)[keyof typeof spring]

/** Safety timer for unmounting after an exit animation: exit duration in ms plus 100ms. */
export function exitFallbackMs(tier: { exit: { duration: number } }): number {
  return Math.round(tier.exit.duration * 1000) + 100
}
