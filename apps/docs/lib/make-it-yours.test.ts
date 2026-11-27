import { describe, expect, it } from "vitest";
import { DEFAULT_OVERRIDES, installPrompt, overridesToCss, parseSaved, overridesToCssVars, type Overrides } from "./make-it-yours";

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
  const ok = { v: 1, theme: "dark", brand: "#1e40af", radius: "1rem", size: "compact" };
  it("reads current-version data", () => {
    expect(parseSaved(JSON.stringify(ok))).toEqual({ theme: "dark", brand: "#1e40af", radius: "1rem", size: "compact" });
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
  it("includes the overrides css", () => {
    const css = overridesToCss({ ...DEFAULT_OVERRIDES, brand: "#ff0000" });
    const p = installPrompt(css);
    expect(p).toContain("--primary: #ff0000");
    expect(p).toContain("@compfolio/");
    expect(p).toContain('"registries"');
    expect(p).toContain("https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json");
  });
  it("says defaults are used when nothing is overridden", () => {
    expect(installPrompt("")).toContain("default tokens");
  });
});
