import { pickForeground } from "./contrast"

export type ColorPair = { light: string; dark: string }

export const brand = "#6B97FF"

const same = (v: string): ColorPair => ({ light: v, dark: v })

/**
 * A lightness step of the brand: `l + step`, folded back into [0.2, 0.95]
 * (reflected at each end, not clamped) so a very light or very dark brand still
 * gets five distinct shades. Chroma and hue stay the brand's own.
 */
function chartShade(step: number): string {
  const x = `l ${step < 0 ? "-" : "+"} ${Math.abs(step)}`
  return `oklch(from var(--primary) calc(0.2 + abs(0.95 - abs(0.95 - (${x})) - 0.2)) c h)`
}

const lightSurfaces = ["#fafafa", "#fcfcfc", "#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff"]
const darkSurfaces = ["#171717", "#1e1e1e", "#252525", "#2c2c2c", "#333333", "#3a3a3a", "#414141", "#484848"]

/**
 * Colours that switch with the theme. Tokens listed in `brandColors` are fixed
 * in `:root` only (brand does not change between light and dark).
 */
export const colors: Record<string, ColorPair> = {
  ...Object.fromEntries(lightSurfaces.map((l, i) => [`surface-${i + 1}`, { light: l, dark: darkSurfaces[i] }])),
  background: same("var(--surface-1)"),
  card: same("var(--surface-1)"),
  popover: same("var(--surface-3)"),
  foreground: { light: "var(--color-neutral-950)", dark: "var(--color-neutral-50)" },
  "card-foreground": { light: "var(--color-neutral-950)", dark: "var(--color-neutral-50)" },
  "popover-foreground": { light: "var(--color-neutral-950)", dark: "var(--color-neutral-50)" },
  "secondary-foreground": { light: "var(--color-neutral-950)", dark: "var(--color-neutral-50)" },
  "accent-foreground": { light: "var(--color-neutral-950)", dark: "var(--color-neutral-50)" },
  secondary: { light: "var(--color-neutral-100)", dark: "var(--color-neutral-800)" },
  muted: { light: "var(--color-neutral-100)", dark: "var(--color-neutral-800)" },
  "muted-foreground": { light: "var(--color-neutral-500)", dark: "var(--color-neutral-400)" },
  accent: { light: "#e5e5e5", dark: "#525252" },
  destructive: { light: "var(--color-red-600)", dark: "var(--color-red-500)" },
  border: same("color-mix(in oklab, var(--foreground) 12%, transparent)"),
  input: { light: "#e5e5e5", dark: "#404040" },
  // `--overlay` is the ink colour that hover/selected tints are built from.
  overlay: { light: "rgb(0 0 0)", dark: "rgb(255 255 255)" },
  // shadcn's sidebar tokens. Starting values; Phase 4 tunes them. Brand-derived ones read `--primary`/`--ring`
  // from `:root`, which `.light`/`.dark` islands inherit.
  sidebar: same("var(--surface-2)"),
  "sidebar-foreground": same("var(--foreground)"),
  "sidebar-primary": same("var(--primary)"),
  "sidebar-primary-foreground": same("var(--primary-foreground)"),
  "sidebar-accent": same("var(--accent)"),
  "sidebar-accent-foreground": same("var(--accent-foreground)"),
  "sidebar-border": same("var(--border)"),
  "sidebar-ring": same("var(--ring)"),
  // Interim chart palette, derived from the brand; tune in Phase 4. Hue steps of 72 degrees spread five series
  // around the wheel. They read `--primary` from `:root`, which `.light`/`.dark` islands inherit.
  "chart-1": same("var(--primary)"),
  "chart-2": same(chartShade(0.1)),
  "chart-3": same(chartShade(-0.34)),
  "chart-4": same(chartShade(0.2)),
  "chart-5": same(chartShade(-0.44)),
  hover: { light: "rgb(0 0 0 / 4%)", dark: "rgb(255 255 255 / 6%)" },
  selected: { light: "rgb(0 0 0 / 7%)", dark: "rgb(255 255 255 / 10%)" },
}

/** Brand-derived tokens: one value, `:root` only. */
export function brandColors(brandColor: string): Record<string, string> {
  return {
    primary: brandColor,
    ring: brandColor,
    "primary-foreground": pickForeground(brandColor).color,
  }
}

export const radius = {
  base: "0.625rem",
  scale: { sm: 0.6, md: 0.8, lg: 1, xl: 1.4, "2xl": 1.8, "3xl": 2.2, "4xl": 2.6 } as Record<string, number>,
}

export const zIndex: Record<string, number> = { sticky: 30, overlay: 40, modal: 50, popover: 60, tooltip: 70 }
