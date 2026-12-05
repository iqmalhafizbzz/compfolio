import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { optionBatches } from "../../apps/docs/lib/options";

const sidebar = 'nav[aria-label="Sidebar"]';
const batch = optionBatches["1"];
const out = join(process.cwd(), "apps/docs/out");

test.describe("options board for batch 1", () => {
  test("lists 5-8 decisions, each with an id, a question, a source and 2-3 variants", () => {
    expect(batch.decisions.length).toBeGreaterThanOrEqual(5);
    expect(batch.decisions.length).toBeLessThanOrEqual(8);
    for (const d of batch.decisions) {
      expect(d.id).toMatch(/^B1-[a-z-]+$/);
      expect(d.question.length).toBeGreaterThan(0);
      expect(d.source.length).toBeGreaterThan(0);
      expect(d.variants.length).toBeGreaterThanOrEqual(2);
      expect(d.variants.length).toBeLessThanOrEqual(3);
      expect(d.variants.map((v) => v.id)).toEqual(["a", "b", "c"].slice(0, d.variants.length));
    }
    expect(new Set(batch.decisions.map((d) => d.id)).size).toBe(batch.decisions.length);
  });

  test("renders every decision with every variant in light and dark at default and compact", async ({ page }) => {
    await page.goto("/options/1");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Batch 1");
    // The reply format, with real ids.
    await expect(page.getByTestId("options-instructions")).toContainText("B1-");
    await expect(page.getByTestId("options-instructions")).toContainText(/stays? (as )?stock/);
    for (const d of batch.decisions) {
      const section = page.locator(`section[data-decision="${d.id}"]`);
      await expect(section).toBeVisible();
      await expect(section.getByRole("heading", { level: 2 })).toContainText(d.id);
      await expect(section).toContainText(d.question);
      await expect(section).toContainText(d.source);
      for (const v of d.variants) {
        const cells = section.locator(`[data-option="${d.id}"][data-variant="${v.id}"]`);
        await expect(cells).toHaveCount(4);
        for (const theme of ["light", "dark"]) {
          for (const size of ["default", "compact"]) {
            const cell = section.locator(
              `[data-option="${d.id}"][data-variant="${v.id}"][data-theme="${theme}"][data-cell-size="${size}"]`,
            );
            await expect(cell).toHaveCount(1);
            await expect(cell).toHaveClass(new RegExp(`\\b${theme}\\b`));
            await expect(cell.locator(`[data-size="${size}"]`).first()).toBeAttached();
            // Real components, not drawings of them.
            await expect(cell.locator("[data-slot]").first()).toBeVisible();
          }
        }
      }
    }
  });

  test("each variant's preview CSS changes what its probe measures", async ({ page }) => {
    await page.goto("/options/1");
    for (const d of batch.decisions) {
      const values: string[] = [];
      for (const v of d.variants) {
        const probe = page
          .locator(`[data-option="${d.id}"][data-variant="${v.id}"][data-theme="light"][data-cell-size="compact"]`)
          .locator(d.probe.selector)
          .first();
        await expect(probe).toBeAttached();
        values.push(
          await probe.evaluate(
            (el, props) => props.map((p) => getComputedStyle(el).getPropertyValue(p)).join(" | "),
            d.probe.properties,
          ),
        );
      }
      expect(new Set(values).size, `${d.id}: ${values.join(" // ")}`).toBe(d.variants.length);
    }
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`axe passes on /options/1 in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/options/1");
      await expect(page.locator("section[data-decision]").first()).toBeVisible();
      await page.addScriptTag({ path: createRequire(`${process.cwd()}/apps/docs/`).resolve("axe-core/axe.min.js") });
      // Stock Kbd text (muted-foreground on muted, 4.34:1) is a known stock gap, fixed in the roadmap's Final batch
      // ("Kbd contrast"); the board shows Kbd as it is today, so only Kbd is left out of the scan.
      const ids = await page.evaluate(async () => {
        type Axe = { run: (c: { exclude: string[][] }) => Promise<{ violations: { id: string }[] }> };
        const axe = (window as unknown as { axe: Axe }).axe;
        return (await axe.run({ exclude: [["[data-slot='kbd']"]] })).violations.map((v) => v.id);
      });
      expect(ids).toEqual([]);
    });
  }

  test("is not in the sidebar, search or llms.txt", async ({ page }) => {
    await page.goto("/options/1");
    await expect(page.locator(`${sidebar} a[href="/"]`)).toBeVisible();
    await expect(page.locator(`${sidebar} a[href^="/options"]`)).toHaveCount(0);
    const trigger = page.getByRole("button", { name: /search/i });
    await expect(trigger).toHaveAttribute("data-ready", "true");
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.type("options board");
    await expect(dialog.getByRole("option", { name: /options|batch/i })).toHaveCount(0);
    expect(readFileSync(join(process.cwd(), "apps/docs/public/llms.txt"), "utf8")).not.toContain("/options");
  });

  test("an unknown batch is a 404", async ({ page }) => {
    const res = await page.goto("/options/99");
    expect(res?.status()).toBe(404);
  });

  test("the static export has /options/1", () => {
    test.skip(!existsSync(join(out, "index.html")), "no static build: run pnpm --filter @compfolio/docs build:static");
    expect(existsSync(join(out, "options/1.html"))).toBe(true);
  });
});
