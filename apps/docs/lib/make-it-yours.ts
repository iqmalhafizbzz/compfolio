import { pickForeground } from "@/lib/contrast";

export type Overrides = {
  theme: "light" | "dark" | "system";
  brand: string | null;
  radius: string | null;
  size: "default" | "compact";
};

export const DEFAULT_OVERRIDES: Overrides = { theme: "system", brand: null, radius: null, size: "default" };

/** One localStorage key holds `{ …overrides, vars }`; `vars` is `overridesToCssVars` precomputed at save time so the pre-hydration script needs no contrast maths. */
export const STORAGE_KEY = "compfolio-overrides";

/** shadcn's default radius, as shipped in semantic.css. */
export const DEFAULT_RADIUS = "0.625rem";
export const RADIUS_OPTIONS = ["0", "0.25rem", "0.5rem", "0.625rem", "0.75rem", "1rem"] as const;

/** Brand lands on `:root` only (never inside `.light`/`.dark`), so it applies in both themes. */
export function overridesToCssVars(o: Overrides): Record<string, string> {
  const vars: Record<string, string> = {};
  if (o.brand) {
    try {
      const foreground = pickForeground(o.brand).color;
      vars["--primary"] = o.brand;
      vars["--ring"] = o.brand;
      vars["--primary-foreground"] = foreground;
    } catch {
      /* not a hex colour yet (mid-typing): leave brand alone */
    }
  }
  if (o.radius) vars["--radius"] = o.radius;
  return vars;
}

/** `:root { … }` with only the changed tokens, or "" when nothing is overridden. Theme and size are not tokens. */
export function overridesToCss(o: Overrides): string {
  const entries = Object.entries(overridesToCssVars(o));
  if (entries.length === 0) return "";
  return `:root {\n${entries.map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}\n`;
}
