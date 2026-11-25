import { expect, test } from "@playwright/test";
import { order, pieces } from "../../apps/docs/lib/generated/docs-data";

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
    await expect(trigger).toHaveAttribute("data-ready", "true");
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

test.describe("piece page", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("header, neighbours, install block and agent rules", async ({ page }) => {
    const piece = pieces["button"];
    await page.goto("/c/button");
    await expect(page.getByRole("heading", { level: 1, name: "Button" })).toBeVisible();
    await expect(page.locator('main [data-slot="badge"]', { hasText: /^stock$/ })).toBeVisible();
    await expect(page.locator('main a[href="/c/' + piece.prev + '"]')).toBeVisible();
    await expect(page.locator('main a[href="/c/' + piece.next + '"]')).toBeVisible();
    await expect(page.getByText("npx shadcn@latest add @compfolio/button")).toBeVisible();
    await expect(page.getByText(/registry goes live in Phase 5/i)).toBeVisible();
    const rules = page.locator("#agent-rules");
    await expect(rules.getByRole("heading", { name: "Button", level: 3 })).toBeVisible();
  });

  test("Copy prompt shows Copied and writes the prompt", async ({ page }) => {
    await page.goto("/c/button");
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "Add the Compfolio Button component (@compfolio/button) to this project and follow its agent rules.",
    );
  });

  test("each example has Preview and Code tabs; Code shows only that export", async ({ page }) => {
    const [first, second] = pieces["button"].examples;
    await page.goto("/c/button");
    const sections = page.locator("section[data-example]");
    await expect(sections).toHaveCount(pieces["button"].examples.length);
    for (const s of await sections.all()) {
      await expect(s.getByRole("tab", { name: "Preview" })).toBeVisible();
      await expect(s.getByRole("tab", { name: "Code" })).toBeVisible();
    }
    const sec = page.locator(`section[data-example="${first.name}"]`);
    await sec.getByRole("tab", { name: "Code" }).click();
    const code = sec.locator("pre code");
    await expect(code).toBeVisible();
    const text = (await code.textContent()) ?? "";
    expect(text.startsWith("export function")).toBe(true);
    expect(text).toContain(first.name);
    expect(text).not.toContain(second.name);
  });

  test("examples render in pieces.button.examples order", async ({ page }) => {
    await page.goto("/c/button");
    const names = await page.locator("section[data-example]").evaluateAll((els) => els.map((e) => e.getAttribute("data-example")));
    expect(names).toEqual(pieces["button"].examples.map((e) => e.name));
  });

  test("/c/direction renders without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/c/direction");
    await expect(page.getByRole("heading", { level: 1, name: "Direction" })).toBeVisible();
    await expect(page.locator('section[data-example="Default"]')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
