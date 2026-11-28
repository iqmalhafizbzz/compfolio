import { pickForeground } from "@/lib/contrast";
import { REGISTRY_URL, shadcnCommand } from "./install";

export type Overrides = {
  theme: "light" | "dark" | "system";
  brand: string | null;
  radius: string | null;
  size: "default" | "compact";
  /** Font ids from `FONTS`; null keeps Tailwind's default stack (heading: follows the sans font). */
  fontSans: string | null;
  fontHeading: string | null;
  fontMono: string | null;
  /** Behaviour, not a token: false sets `<html data-fluid-hover="off">`. */
  fluidHover: boolean;
};

export const DEFAULT_OVERRIDES: Overrides = { theme: "system", brand: null, radius: null, size: "default", fontSans: null, fontHeading: null, fontMono: null, fluidHover: true };

export type Font = { id: string; label: string; family: string; package: string; kind: "sans" | "mono" };

const font = (id: string, label: string, pkg: string, kind: Font["kind"]): Font => ({
  id,
  label,
  family: `${label} Variable`,
  package: `@fontsource-variable/${pkg}`,
  kind,
});

/** Curated `@fontsource-variable/*` fonts. `family` is the name the package's @font-face declares; globals.css imports each package. */
export const FONTS: Font[] = [
  font("inter", "Inter", "inter", "sans"),
  font("geist", "Geist", "geist", "sans"),
  font("figtree", "Figtree", "figtree", "sans"),
  font("dm-sans", "DM Sans", "dm-sans", "sans"),
  font("manrope", "Manrope", "manrope", "sans"),
  font("plus-jakarta-sans", "Plus Jakarta Sans", "plus-jakarta-sans", "sans"),
  font("public-sans", "Public Sans", "public-sans", "sans"),
  font("ibm-plex-sans", "IBM Plex Sans", "ibm-plex-sans", "sans"),
  font("source-sans-3", "Source Sans 3", "source-sans-3", "sans"),
  font("space-grotesk", "Space Grotesk", "space-grotesk", "sans"),
  font("geist-mono", "Geist Mono", "geist-mono", "mono"),
  font("jetbrains-mono", "JetBrains Mono", "jetbrains-mono", "mono"),
];

/** Tailwind's default stacks, used as the fallback after a chosen family. */
const FALLBACK = {
  sans: 'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
} as const;

const fontOf = (id: string | null, kind: Font["kind"]) => FONTS.find((f) => f.id === id && f.kind === kind) ?? null;
const stack = (f: Font) => `"${f.family}", ${FALLBACK[f.kind]}`;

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
  const sans = fontOf(o.fontSans, "sans");
  const heading = fontOf(o.fontHeading, "sans");
  const mono = fontOf(o.fontMono, "mono");
  if (sans) vars["--font-sans"] = stack(sans);
  if (heading) vars["--font-heading"] = stack(heading);
  if (mono) vars["--font-mono"] = stack(mono);
  return vars;
}

/** `:root { … }` with only the changed tokens, or "" when nothing is overridden. Theme and size are not tokens; fonts are (`--font-*`). */
export function overridesToCss(o: Overrides): string {
  const entries = Object.entries(overridesToCssVars(o));
  if (entries.length === 0) return "";
  return `:root {\n${entries.map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}\n`;
}

/** Bump when the saved shape or the set of variables changes. Data from `ACCEPTED_VERSIONS` is migrated; any other version is ignored. */
export const STORAGE_VERSION = 2;
/** v1 predates the font fields; its data is still applied (the pre-paint script and `migrateOverrides` both read this list). */
export const ACCEPTED_VERSIONS = [1, 2] as const;
/** Every variable overrides can set; the pre-hydration script applies only these and the panel clears only these. */
export const KNOWN_VARS = ["--primary", "--ring", "--primary-foreground", "--radius", "--font-sans", "--font-heading", "--font-mono"] as const;

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Validates stored data of any accepted version into the current shape; null for anything else. v1 gets null font fields; a missing `fluidHover` is true. */
export function migrateOverrides(raw: unknown): Overrides | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<Record<keyof Overrides, unknown>> & { v?: unknown };
  if (!(ACCEPTED_VERSIONS as readonly unknown[]).includes(s.v)) return null;
  return {
    theme: s.theme === "light" || s.theme === "dark" || s.theme === "system" ? s.theme : "system",
    brand: typeof s.brand === "string" && HEX.test(s.brand) ? s.brand : null,
    radius: (RADIUS_OPTIONS as readonly string[]).includes(s.radius as string) && s.radius !== DEFAULT_RADIUS ? (s.radius as string) : null,
    size: s.size === "compact" ? "compact" : "default",
    fontSans: fontOf(s.fontSans as string, "sans")?.id ?? null,
    fontHeading: fontOf(s.fontHeading as string, "sans")?.id ?? null,
    fontMono: fontOf(s.fontMono as string, "mono")?.id ?? null,
    fluidHover: s.fluidHover !== false,
  };
}

/** Parses the stored JSON; null when absent, malformed or from an unknown version. */
export function parseSaved(raw: string | null): Overrides | null {
  try {
    return migrateOverrides(JSON.parse(raw ?? "null"));
  } catch {
    return null;
  }
}

/** Install line and CSS import for each distinct package the chosen fonts need. */
function fontInstructions(o: Overrides): string {
  const ids = [o.fontSans, o.fontHeading, o.fontMono];
  const chosen = [...new Set(FONTS.filter((f) => ids.includes(f.id)).map((f) => f.package))];
  if (chosen.length === 0) return "";
  const lines = chosen.flatMap((pkg) => [`npm i ${pkg}`, `@import "${pkg}";`]);
  return `\n\nInstall the chosen fonts and import their CSS once in the project's global CSS:\n\n\`\`\`\n${lines.join("\n")}\n\`\`\``;
}

/** Prompt for an agent: add Compfolio components and apply the current token overrides (or say defaults are used). */
export function installPrompt(css: string, o: Overrides = DEFAULT_OVERRIDES): string {
  const tokens = css
    ? `Apply these token overrides in the project's global CSS:\n\n\`\`\`css\n${css.trimEnd()}\n\`\`\``
    : "Use Compfolio's default tokens (no overrides).";
  return `Add the Compfolio components I ask for to this project with \`${shadcnCommand("add @compfolio/<name>")}\` and follow each component's agent rules. If components.json has no "@compfolio" entry under "registries", add "@compfolio": "${REGISTRY_URL}" first.\n\n${tokens}${fontInstructions(o)}${o.fluidHover ? "" : "\n\nTurn fluid hover off: set `data-fluid-hover=\"off\"` on the <html> element."}`;
}
