/** Radius for a child inset inside a rounded parent, so the curves stay concentric. */
export function nestedRadius(outer: number, inset: number, border = 0): number {
  return Math.max(0, outer - inset - border)
}
