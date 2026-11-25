import { describe, expect, it } from "vitest";
import { DEFAULT_OVERRIDES, overridesToCss, overridesToCssVars, type Overrides } from "./make-it-yours";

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
