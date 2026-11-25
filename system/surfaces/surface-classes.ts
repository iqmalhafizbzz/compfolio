export const MAX_SURFACE = 8

/** Rounds and clamps a level to 1..MAX_SURFACE; +Infinity is the top level, -Infinity and NaN become 1. */
export function clampLevel(level: number): number {
  if (Number.isNaN(level)) return 1
  return Math.min(Math.max(Math.round(level), 1), MAX_SURFACE)
}

// Literal class names, so Tailwind can find every one of them.
const bg = [
  "bg-surface-1",
  "bg-surface-2",
  "bg-surface-3",
  "bg-surface-4",
  "bg-surface-5",
  "bg-surface-6",
  "bg-surface-7",
  "bg-surface-8",
] as const

const shadow = [
  "shadow-surface-1",
  "shadow-surface-2",
  "shadow-surface-3",
  "shadow-surface-4",
  "shadow-surface-5",
  "shadow-surface-6",
  "shadow-surface-7",
  "shadow-surface-8",
] as const

const index = (level: number) => clampLevel(level) - 1

/** Background and shadow classes for a surface level; both clamp to 1..8. */
export function surfaceClasses(bgLevel: number, shadowLevel = bgLevel): string {
  return `${bg[index(bgLevel)]} ${shadow[index(shadowLevel)]}`
}
