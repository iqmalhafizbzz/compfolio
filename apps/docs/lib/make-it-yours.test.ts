import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_OVERRIDES,
  FONTS,
  KNOWN_VARS,
  STORAGE_VERSION,
  installPrompt,
  migrateOverrides,
  overridesToCss,
  overridesToCssVars,
  parseSaved,
  type Overrides,
} from "./make-it-yours";

const base: Overrides = { ...DEFAULT_OVERRIDES };

describe("overridesToCssVars", () => {
  it("returns nothing when nothing is overridden", () => {
    expect(overridesToCssVars(base)).toEqual({});
  });
  it("maps a dark brand to primary, ring and a white foreground", () => {
    expect(overridesToCssVars({ ...base, brand: "#1e40af" })).toEqual({
      "--primary": "#1e40af",
      "--ring": "#1e40af",
      "--primary-foreground": "#ffffff",
    });
  });
  it("picks a black foreground for a light brand", () => {
    expect(overridesToCssVars({ ...base, brand: "#6B97FF" })["--primary-foreground"]).toBe("#000000");
  });
  it("maps radius to --radius", () => {
    expect(overridesToCssVars({ ...base, radius: "1rem" })).toEqual({ "--radius": "1rem" });
  });
  it("ignores an invalid brand", () => {
    expect(overridesToCssVars({ ...base, brand: "nope" })).toEqual({});
  });
});

describe("overridesToCss", () => {
  it("is empty with no changes", () => {
    expect(overridesToCss(base)).toBe("");
    expect(overridesToCss({ ...base, theme: "dark", size: "compact" })).toBe("");
  });
  it("emits only the changed tokens", () => {
    expect(overridesToCss({ ...base, radius: "1rem" })).toBe(":root {\n  --radius: 1rem;\n}\n");
  });
});

describe("parseSaved", () => {
  const ok = { v: STORAGE_VERSION, theme: "dark", brand: "#1e40af", radius: "1rem", size: "compact" };
  it("reads current-version data", () => {
    expect(parseSaved(JSON.stringify(ok))).toEqual({ ...DEFAULT_OVERRIDES, theme: "dark", brand: "#1e40af", radius: "1rem", size: "compact" });
  });
  it("ignores missing or old versions and junk", () => {
    expect(parseSaved(JSON.stringify({ ...ok, v: undefined }))).toBeNull();
    expect(parseSaved(JSON.stringify({ ...ok, v: 0 }))).toBeNull();
    expect(parseSaved("{")).toBeNull();
    expect(parseSaved(null)).toBeNull();
  });
  it("drops a radius outside the offered options", () => {
    expect(parseSaved(JSON.stringify({ ...ok, radius: "99px" }))?.radius).toBeNull();
  });
});

describe("installPrompt", () => {
  it("mentions fluid hover only when it is off", () => {
    expect(installPrompt("", DEFAULT_OVERRIDES)).not.toContain("fluid hover");
    expect(installPrompt("", { ...DEFAULT_OVERRIDES, fluidHover: false })).toContain("fluid hover off");
  });
  it("leaves the token css unchanged by fluidHover", () => {
    expect(overridesToCss({ ...DEFAULT_OVERRIDES, fluidHover: false })).toBe("");
  });
  it("includes the overrides css", () => {
    const css = overridesToCss({ ...DEFAULT_OVERRIDES, brand: "#ff0000" });
    const p = installPrompt(css, DEFAULT_OVERRIDES);
    expect(p).toContain("--primary: #ff0000");
    expect(p).toContain("@compfolio/");
    expect(p).toContain('"registries"');
    expect(p).toContain("https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json");
  });
  it("says defaults are used when nothing is overridden", () => {
    expect(installPrompt("", DEFAULT_OVERRIDES)).toContain("default tokens");
  });
});

describe("fonts", () => {
  const docsPkg = JSON.parse(readFileSync(resolve(__dirname, "../package.json"), "utf8")) as { dependencies: Record<string, string> };
  it("every listed font is an installed @fontsource-variable package", () => {
    expect(FONTS.length).toBeGreaterThanOrEqual(12);
    for (const f of FONTS) {
      expect(f.package).toMatch(/^@fontsource-variable\//);
      expect(docsPkg.dependencies[f.package], f.package).toMatch(/^\d+\.\d+\.\d+$/);
    }
    expect(new Set(FONTS.map((f) => f.id)).size).toBe(FONTS.length);
    expect(FONTS.filter((f) => f.kind === "mono").length).toBeGreaterThanOrEqual(2);
  });
  it("globals.css imports every listed package", () => {
    const css = readFileSync(resolve(__dirname, "../app/globals.css"), "utf8");
    for (const f of FONTS) expect(css, f.package).toContain(`@import "${f.package}";`);
  });
  it("maps a chosen font to Tailwind's font variables", () => {
    expect(overridesToCssVars({ ...base, fontSans: "inter" })["--font-sans"]).toMatch(/^"Inter Variable", /);
    expect(overridesToCssVars({ ...base, fontHeading: "figtree" })["--font-heading"]).toMatch(/^"Figtree Variable", /);
    expect(overridesToCssVars({ ...base, fontMono: "jetbrains-mono" })["--font-mono"]).toMatch(/^"JetBrains Mono Variable", /);
    expect(overridesToCssVars({ ...base, fontSans: "nope" })).toEqual({});
  });
  it("lists the font variables as known so the restore script applies them", () => {
    expect(KNOWN_VARS).toEqual(expect.arrayContaining(["--font-sans", "--font-heading", "--font-mono"]));
  });
  it("copy tokens includes the font variables", () => {
    expect(overridesToCss({ ...base, fontSans: "inter" })).toContain('--font-sans: "Inter Variable"');
  });
  it("the install prompt adds each chosen package and its CSS import", () => {
    const o = { ...base, fontSans: "inter", fontHeading: "inter", fontMono: "geist-mono" };
    const p = installPrompt(overridesToCss(o), o);
    expect(p).toContain("npm i @fontsource-variable/inter");
    expect(p).toContain("npm i @fontsource-variable/geist-mono");
    expect(p).toContain('@import "@fontsource-variable/inter";');
    expect(p.match(/npm i @fontsource-variable\/inter/g)).toHaveLength(1);
    expect(installPrompt("", base)).not.toContain("fontsource");
  });
});

describe("migrateOverrides", () => {
  it("keeps v1 data and fills the font fields with null", () => {
    expect(migrateOverrides({ v: 1, theme: "dark", brand: "#e11d48", radius: "0.5rem", size: "compact" })).toEqual({
      theme: "dark",
      brand: "#e11d48",
      radius: "0.5rem",
      size: "compact",
      fontSans: null,
      fontHeading: null,
      fontMono: null,
      fluidHover: true,
    });
  });
  it("fills a missing fluidHover with true and keeps an explicit false, for v1 and v2", () => {
    const v2 = { v: 2, theme: "system", brand: null, radius: null, size: "default" };
    expect(migrateOverrides(v2)?.fluidHover).toBe(true);
    expect(migrateOverrides({ v: 1 })?.fluidHover).toBe(true);
    expect(migrateOverrides({ ...v2, fluidHover: false })?.fluidHover).toBe(false);
    expect(migrateOverrides({ ...v2, fluidHover: "no" })?.fluidHover).toBe(true);
  });
  it("reads v2 fonts, dropping unknown ids and wrong-kind ids", () => {
    const v2 = { v: 2, theme: "system", brand: null, radius: null, size: "default" };
    expect(migrateOverrides({ ...v2, fontSans: "inter", fontHeading: "figtree", fontMono: "geist-mono" })).toMatchObject({
      fontSans: "inter",
      fontHeading: "figtree",
      fontMono: "geist-mono",
    });
    expect(migrateOverrides({ ...v2, fontSans: "nope", fontMono: "inter" })).toMatchObject({ fontSans: null, fontMono: null });
  });
  it("rejects other versions and junk", () => {
    expect(migrateOverrides({ v: 3 })).toBeNull();
    expect(migrateOverrides({ v: 0 })).toBeNull();
    expect(migrateOverrides(null)).toBeNull();
    expect(migrateOverrides("x")).toBeNull();
  });
});
