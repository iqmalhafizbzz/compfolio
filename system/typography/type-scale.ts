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
 * Written out in full: Tailwind only generates classes it finds as literal
 * strings in scanned source, so these must never be built from a template.
 */
export const typeClasses: Record<TypeScaleRole, string> = {
  display: "text-(length:--fs-display) leading-(--lh-display)",
  title: "text-(length:--fs-title) leading-(--lh-title)",
  subtitle: "text-(length:--fs-subtitle) leading-(--lh-subtitle)",
  body: "text-(length:--fs-body) leading-(--lh-body)",
  caption: "text-(length:--fs-caption) leading-(--lh-caption)",
  micro: "text-(length:--fs-micro) leading-(--lh-micro)",
}

/**
 * Utility classes for a role. `variant` does not change the result: the step
 * is switched by `data-size="compact"` on an ancestor, via the CSS variables.
 */
export function typeClass(role: TypeScaleRole, _variant: "default" | "compact" = "default"): string {
  return typeClasses[role]
}
