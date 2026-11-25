import { describe, expect, it } from "vitest";
import { pickForeground } from "./contrast";

describe("pickForeground", () => {
  it("picks black on the brand blue", () => {
    const r = pickForeground("#6B97FF");
    expect(r.color).toBe("#000000");
    expect(r.ratio).toBeCloseTo(7.5, 0);
    expect(Math.abs(r.ratio - 7.5)).toBeLessThan(0.1);
    expect(r.passesAA).toBe(true);
  });
  it("picks white on a dark blue", () => {
    expect(pickForeground("#1e40af").color).toBe("#ffffff");
  });
  // The brief asked for passesAA === false on #808080, but the best of black/white
  // always reaches >= ~4.58:1, so AA (4.5) cannot fail. Assert the real behaviour.
  it("mid grey still clears AA with black, below AAA", () => {
    const r = pickForeground("#808080");
    expect(r.color).toBe("#000000");
    expect(r.ratio).toBeGreaterThan(5);
    expect(r.ratio).toBeLessThan(7);
    expect(r.passesAA).toBe(true);
  });
  it("the worst-case background still reaches AA", () => {
    // Luminance where black and white contrast are equal (~0.179).
    expect(pickForeground("#767676").ratio).toBeGreaterThanOrEqual(4.5);
  });
  it("accepts 3-digit hex", () => {
    expect(pickForeground("#fff").color).toBe("#000000");
  });
});
