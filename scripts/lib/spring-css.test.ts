import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { spring } from "../../system/motion/springs";
import { buildMotionCss, springToCss } from "./spring-css";

const stops = (css: string, name: string) => {
  const m = css.match(new RegExp(`--spring-${name}-ease: linear\\(([^)]*)\\)`));
  if (!m) throw new Error("no linear() found");
  return m[1].split(",").map((s) => Number(s.trim()));
};

describe("springToCss", () => {
  const css = springToCss("slow", spring.slow);
  it("emits duration and exit duration in seconds", () => {
    expect(css).toContain("--spring-slow-duration: 0.24s");
    expect(css).toContain("--spring-slow-exit-duration: 0.16s");
  });
  it("samples a monotone-safe linear() from 0 to 1 that never overshoots", () => {
    const s = stops(css, "slow");
    expect(s.length).toBeGreaterThanOrEqual(20);
    expect(s[0]).toBe(0);
    expect(s.at(-1)).toBe(1);
    expect(Math.max(...s)).toBeLessThanOrEqual(1);
    expect(s.every((v, i) => i === 0 || v >= s[i - 1])).toBe(true);
  });
  it("overshoots when bounce is above 0", () => {
    const s = stops(springToCss("x", { ...spring.slow, bounce: 0.4 }), "x");
    expect(Math.max(...s)).toBeGreaterThan(1);
    expect(s.at(-1)).toBe(1);
  });
});

describe("buildMotionCss", () => {
  const css = buildMotionCss();
  it("includes every tier and the shared easings", () => {
    for (const n of ["fast", "moderate", "slow"]) expect(css).toContain(`--spring-${n}-duration`);
    expect(css).toContain("--ease-out: cubic-bezier(0.23, 1, 0.32, 1);");
    expect(css).toContain("--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);");
  });
  it("matches the committed motion.css", () => {
    expect(readFileSync(new URL("../../system/motion/motion.css", import.meta.url), "utf8")).toBe(css);
  });
});
