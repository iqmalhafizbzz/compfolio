import { pickForeground } from "@/lib/contrast";
import { REGISTRY_URL, shadcnCommand } from "./install";

export type Overrides = {
  theme: "light" | "dark" | "system";
  brand: string | null;
  radius: string | null;
  size: "default" | "compact";
};

export const DEFAULT_OVERRIDES: Overrides = { theme: "system", brand: null, radius: null, size: "default" };

/** One localStorage key holds `{ …overrides, vars }`; `vars` is `overridesToCssVars` precomputed at save time so the pre-hydration script needs no contrast maths. */
export const STORAGE_KEY = "compfolio-overrides";

/** Fired on `window` with the new theme (`detail`) by the top-bar toggle and by Reset, so the toggle and the Styler's saved state stay in step. */
export const THEME_EVENT = "compfolio:theme";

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

/** Bump when the saved shape or the set of variables changes; data with any other version is ignored. */
export const STORAGE_VERSION = 1;
/** Every variable overrides can set; the pre-hydration script applies only these and the panel clears only these. */
export const KNOWN_VARS = ["--primary", "--ring", "--primary-foreground", "--radius"] as const;

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Parses the stored JSON; null when absent, malformed or from another version. */
export function parseSaved(raw: string | null): Overrides | null {
  try {
    const s = JSON.parse(raw ?? "null") as (Partial<Overrides> & { v?: number }) | null;
    if (!s || s.v !== STORAGE_VERSION) return null;
    return {
      theme: s.theme === "light" || s.theme === "dark" || s.theme === "system" ? s.theme : "system",
      brand: typeof s.brand === "string" && HEX.test(s.brand) ? s.brand : null,
      radius: (RADIUS_OPTIONS as readonly string[]).includes(s.radius as string) && s.radius !== DEFAULT_RADIUS ? (s.radius as string) : null,
      size: s.size === "compact" ? "compact" : "default",
    };
  } catch {
    return null;
  }
}

/** Prompt for an agent: add Compfolio components and apply the current token overrides (or say defaults are used). */
export function installPrompt(css: string): string {
  const tokens = css
    ? `Apply these token overrides in the project's global CSS:\n\n\`\`\`css\n${css.trimEnd()}\n\`\`\``
    : "Use Compfolio's default tokens (no overrides).";
  return `Add the Compfolio components I ask for to this project with \`${shadcnCommand("add @compfolio/<name>")}\` and follow each component's agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "${REGISTRY_URL}" first.\n\n${tokens}`;
}
