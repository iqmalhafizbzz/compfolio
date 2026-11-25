import { expect, test } from "@playwright/test";
import { order } from "../../apps/docs/lib/generated/docs-data";

const sidebar = 'nav[aria-label="Sidebar"]';

test.describe("docs shell", () => {
  test("sidebar lists every piece", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(`${sidebar} a[href^="/c/"]`)).toHaveCount(order.length);
    await expect(page.locator(`${sidebar} a[href="/"]`)).toBeVisible();
    await expect(page.locator(`${sidebar} a[href="/changelog"]`)).toBeVisible();
  });

  test("clicking Button opens /c/button and marks it current", async ({ page }) => {
    await page.goto("/");
    await page.locator(`${sidebar} a[href="/c/button"]`).click();
    await expect(page).toHaveURL(/\/c\/button$/);
    await expect(page.locator(`${sidebar} a[href="/c/button"]`)).toHaveAttribute("aria-current", "page");
  });

  test("search: Ctrl+K, type, Enter navigates, Escape returns focus to the trigger", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: /search/i });
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.type("dropd");
    await expect(dialog.getByRole("option", { name: /Dropdown Menu/ })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/c\/dropdown-menu$/);
    await expect(dialog).toBeHidden();

    await page.keyboard.press("Control+k");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("changelog renders", async ({ page }) => {
    await page.goto("/changelog");
    await expect(page.getByRole("heading", { name: /Phase 1/ })).toBeVisible();
  });

  test("at 375px the sidebar is hidden and opens from the menu button", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await expect(page.locator(sidebar)).toBeHidden();
    await page.getByRole("button", { name: /menu/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator('a[href="/c/button"]')).toBeVisible();
    await dialog.locator('a[href="/c/button"]').click();
    await expect(page).toHaveURL(/\/c\/button$/);
    await expect(dialog).toBeHidden();
  });
});
