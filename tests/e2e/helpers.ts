import { expect, type Page } from "@playwright/test";

/**
 * Switch the Playground tab to its Variants view (every example block). Retries until the click lands, because a click
 * made before hydration does nothing; ends with the first example visible.
 */
export async function openVariants(page: Page) {
  const variants = page.getByRole("button", { name: "Variants", exact: true });
  await expect(async () => {
    await variants.click();
    await expect(variants).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass();
  await expect(page.locator("[data-example]").first()).toBeVisible();
}

/** Open a piece tab by its trigger (retries across hydration). */
export async function openTab(page: Page, name: "Playground" | "API" | "Rules") {
  const tab = page.getByRole("tab", { name, exact: true });
  await expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true", { timeout: 500 });
  }).toPass();
}
