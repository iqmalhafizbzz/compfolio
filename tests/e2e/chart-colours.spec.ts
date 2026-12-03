import { expect, test } from "@playwright/test";
import { openVariants } from "./helpers";

// Review focus: the five chart colours stay distinct whatever brand the user sets.
const brands = { default: "#6B97FF", light: "#f5f5f5", dark: "#111827" } as const;

for (const [label, brand] of Object.entries(brands)) {
  for (const theme of ["light", "dark"] as const) {
    test(`chart-1..5 differ by at least 0.08 OKLCH lightness: ${label} brand, ${theme} theme`, async ({ page }) => {
      await page.goto("/c/tokens");
      await openVariants(page);
      const lightness = await page.evaluate(
        ([brand, theme]) => {
          document.documentElement.style.setProperty("--primary", brand);
          const box = document.createElement("div");
          box.className = theme;
          document.body.append(box);
          // Draw each computed colour on a canvas-free path: ask the browser for oklab via color-mix.
          const out: number[] = [];
          for (let i = 1; i <= 5; i++) {
            const probe = document.createElement("span");
            probe.style.color = `var(--chart-${i})`;
            box.append(probe);
            const c = getComputedStyle(probe).color; // srgb/oklch string, whatever Chrome resolves to
            const cv = document.createElement("canvas").getContext("2d")!;
            cv.fillStyle = "#000";
            cv.fillStyle = c;
            cv.fillRect(0, 0, 1, 1);
            const [r, g, b] = cv.getImageData(0, 0, 1, 1).data;
            const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            const [R, G, B] = [lin(r), lin(g), lin(b)];
            const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
            const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
            const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
            out.push(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s);
            probe.remove();
          }
          box.remove();
          return out;
        },
        [brand, theme] as const,
      );
      expect(lightness).toHaveLength(5);
      for (let i = 0; i < 5; i++)
        for (let j = i + 1; j < 5; j++)
          expect(Math.abs(lightness[i] - lightness[j]), `chart-${i + 1} vs chart-${j + 1}: ${lightness.map((v) => v.toFixed(3)).join(", ")}`).toBeGreaterThanOrEqual(0.08);
    });
  }
}
