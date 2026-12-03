import { describe, expect, it } from "vitest";
import { chartFallback, chartFallbackLightness } from "./token-values";

describe("chartFallback", () => {
  it("gives chart-2..5 four distinct absolute lightnesses", () => {
    expect(new Set(chartFallbackLightness).size).toBe(4);
    expect(Object.keys(chartFallback)).toEqual(["chart-2", "chart-3", "chart-4", "chart-5"]);
    const ls = Object.values(chartFallback).map((v) => v.match(/^oklch\(from var\(--primary\) ([\d.]+) min\(c, [\d.]+\) h\)$/)?.[1]);
    expect(ls).toEqual(["0.35", "0.5", "0.65", "0.8"]);
    expect(new Set(ls).size).toBe(4);
  });
});
