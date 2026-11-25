import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTypographyCss } from "../../scripts/lib/typography-css";
import { fontWeights, typeClass, typeClasses, typeScale } from "./type-scale";

const css = buildTypographyCss();
const compactIdx = css.indexOf("@media not (pointer: coarse)");

describe("type scale", () => {
  it("builds utility classes from the role", () => {
    expect(typeClass("caption")).toBe("text-(length:--fs-caption) leading-(--lh-caption)");
    expect(typeClass("body", "compact")).toBe("text-(length:--fs-body) leading-(--lh-body)");
  });
  it("writes every role's classes as literals matching the role", () => {
    for (const role of Object.keys(typeScale) as (keyof typeof typeScale)[]) {
      expect(typeClasses[role]).toBe(`text-(length:--fs-${role}) leading-(--lh-${role})`);
      expect(typeClass(role)).toBe(typeClasses[role]);
    }
  });
  it("has the six roles with default and compact steps", () => {
    expect(Object.keys(typeScale)).toEqual(["display", "title", "subtitle", "body", "caption", "micro"]);
    expect(typeScale.body).toEqual({ default: [13, 20], compact: [12, 18] });
    expect(typeScale.display).toEqual({ default: [28, 34], compact: [24, 30] });
  });
  it("exposes the weights", () => {
    expect(fontWeights.semibold).toEqual({ wght: 550, opsz: 18 });
  });
  it("emits defaults on :root and compact values inside the fine-pointer media block", () => {
    const root = css.slice(0, compactIdx);
    const compact = css.slice(compactIdx);
    expect(root).toMatch(/:root,\s*\[data-size="default"\]:not\(\[data-slot\]\) \{[^}]*--fs-body: 13px;[^}]*--lh-body: 20px;/);
    expect(compactIdx).toBeGreaterThan(-1);
    expect(compact).toMatch(/\[data-size="compact"\] \{[^}]*--fs-body: 12px;[^}]*--lh-body: 18px;/);
    expect(root).not.toContain("--fs-body: 12px");
  });
  it("matches the committed typography.css", () => {
    expect(readFileSync(new URL("./typography.css", import.meta.url), "utf8")).toBe(css);
  });
});
