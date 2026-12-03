import { expect, test } from "@playwright/test";
import { openVariants } from "./helpers";

// Review focus: the five chart colours stay distinct and visible whatever brand the user sets.
const MIN_GAP = 0.08;
const LO = 0.3;
const HI = 0.9;
const TOLERANCE = 0.01; // gamut mapping can move a series a hair

type Measure = { series: number[]; background: number };

/** OKLCH lightness of chart-1..5 and of the page background, for a brand in a theme. Runs in the page. */
async function measure(page: import("@playwright/test").Page, brands: string[], theme: "light" | "dark"): Promise<Measure[]> {
  return page.evaluate(
    ([brands, theme]) => {
      const box = document.createElement("div");
      box.className = theme;
      document.body.append(box);
      const ctx = document.createElement("canvas").getContext("2d", { colorSpace: "srgb", willReadFrequently: true })!;
      const lightnessOf = (css: string) => {
        const probe = document.createElement("span");
        probe.style.color = css;
        box.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        ctx.fillStyle = "#000";
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        const [R, G, B] = [lin(r), lin(g), lin(b)];
        const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
        const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
        const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
        return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
      };
      const out = brands.map((brand) => {
        document.documentElement.style.setProperty("--primary", brand);
        return {
          series: [1, 2, 3, 4, 5].map((i) => lightnessOf(`var(--chart-${i})`)),
          background: lightnessOf("var(--background)"),
        };
      });
      box.remove();
      return out;
    },
    [brands, theme] as const,
  );
}

const minGap = (v: number[]) => {
  let m = 9;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) m = Math.min(m, Math.abs(v[i] - v[j]));
  return m;
};

const named = { default: "#6B97FF", "very light": "#f5f5f5", "very dark": "#111827" };
// In-gamut brands from HSL, at the default hue and at red and magenta (the hues that clip hardest in sRGB).
const sweep: Record<string, string[]> = {};
for (const [name, hue] of [["blue", 221], ["red", 0], ["magenta", 315]] as const) {
  sweep[name] = [];
  for (let l = 15; l <= 95; l += 5) sweep[name].push(`hsl(${hue} 100% ${l}%)`);
}

for (const theme of ["light", "dark"] as const) {
  for (const [label, brand] of Object.entries(named)) {
    test(`chart-1..5 differ by at least 0.08 OKLCH lightness: ${label} brand, ${theme} theme`, async ({ page }) => {
      await page.goto("/c/tokens");
      await openVariants(page);
      const [m] = await measure(page, [brand], theme);
      expect(m.series).toHaveLength(5);
      expect(minGap(m.series), m.series.map((v) => v.toFixed(3)).join(", ")).toBeGreaterThanOrEqual(MIN_GAP);
    });
  }

  for (const [hueName, brands] of Object.entries(sweep)) {
    test(`chart colours stay distinct and visible for brand lightness 0.15 to 0.95 (${hueName}), ${theme} theme`, async ({ page }) => {
      await page.goto("/c/tokens");
      await openVariants(page);
      const results = await measure(page, brands, theme);
      results.forEach((m, i) => {
        const why = `${brands[i]}: ${m.series.map((v) => v.toFixed(3)).join(", ")} on background ${m.background.toFixed(3)}`;
        expect(minGap(m.series), why).toBeGreaterThanOrEqual(MIN_GAP);
        for (const v of m.series.slice(1)) {
          expect(v, why).toBeGreaterThanOrEqual(LO - TOLERANCE);
          expect(v, why).toBeLessThanOrEqual(HI + TOLERANCE);
          expect(Math.abs(v - m.background), why).toBeGreaterThanOrEqual(MIN_GAP);
        }
      });
    });
  }
}
