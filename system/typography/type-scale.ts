export type TypeScaleRole = "display" | "title" | "subtitle" | "body" | "caption" | "micro"

/** [font size px, line height px] for each size step. */
export const typeScale: Record<TypeScaleRole, { default: [number, number]; compact: [number, number] }> = {
  display: { default: [28, 34], compact: [24, 30] },
  title: { default: [16, 22], compact: [15, 20] },
  subtitle: { default: [14, 20], compact: [13, 18] },
  body: { default: [13, 20], compact: [12, 18] },
  caption: { default: [12, 16], compact: [11, 14] },
  micro: { default: [11, 14], compact: [10, 12] },
}

export const fontWeights = {
  normal: { wght: 400, opsz: 14 },
  semibold: { wght: 550, opsz: 18 },
  bold: { wght: 700, opsz: 25 },
} as const

/**
 * Utility classes for a role. The size step is carried by CSS variables
 * (`[data-size="compact"]` swaps them), so the class is the same for both
 * variants; `variant` exists so call sites can state intent.
 */
export function typeClass(role: TypeScaleRole, _variant: "default" | "compact" = "default"): string {
  return `text-(length:--fs-${role}) leading-(--lh-${role})`
}
