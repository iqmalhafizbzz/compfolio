import { expect, test } from "@playwright/test";
import { examples } from "../../apps/docs/lib/examples-index";

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`examples render in ${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const name of Object.keys(examples)) {
      test(name, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
        });

        await page.goto(`/c/${name}`);
        await expect(page.locator("[data-example]").first()).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expect(page.locator("html")).toHaveClass(colorScheme === "dark" ? /dark/ : /^(?!.*dark)/);

        expect(errors).toEqual([]);
      });
    }
  });
}
