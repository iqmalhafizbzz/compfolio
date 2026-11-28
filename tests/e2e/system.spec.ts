import { expect, test, type Locator, type Page } from "@playwright/test";
import { openVariants } from "./helpers";

// Fluid hover (spec §6.2–6.3): mouse slides, keyboard snaps, touch and pen get native behaviour, `nearest` routes gaps.
test.describe("fluid hover", () => {
  const example = (page: Page, name: string) => page.locator(`[data-example="${name}"]`);
  const highlightOf = (scope: Locator) => scope.locator('[data-slot="fluid-hover-highlight"]');

  async function open(page: Page) {
    await page.goto("/c/fluid-hover");
    await openVariants(page);
  }

  async function center(el: Locator) {
    const b = (await el.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }

  async function expectOver(highlight: Locator, item: Locator) {
    await expect(async () => {
      const [h, i] = [(await highlight.boundingBox())!, (await item.boundingBox())!];
      for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(h[k] - i[k]), k).toBeLessThan(1);
    }).toPass();
  }

  /** Two frames, so React has committed whatever the last event changed (a polling assertion could pass before it). */
  const settle = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

  const style = (el: Locator, prop: "opacity" | "transitionProperty" | "transitionDuration" | "display") =>
    el.evaluate((node, p) => getComputedStyle(node)[p], prop);

  /** Every distinct computed transform of `el` over the next `ms`, sampled once per frame. */
  function recordTransforms(el: Locator, ms: number) {
    return el.evaluate(
      (node, duration) =>
        new Promise<string[]>((resolve) => {
          const seen: string[] = [];
          const start = performance.now();
          const tick = () => {
            const t = getComputedStyle(node).transform;
            if (seen.at(-1) !== t) seen.push(t);
            if (performance.now() - start < duration) requestAnimationFrame(tick);
            else resolve(seen);
          };
          tick();
        }),
      ms,
    );
  }

  test("mouse hover shows the highlight over the hovered item", async ({ page }) => {
    await open(page);
    const list = example(page, "VerticalList");
    const highlight = highlightOf(list);
    await expect(highlight).toHaveAttribute("aria-hidden", "true");
    await expect.poll(() => style(highlight, "opacity")).toBe("0");

    const item2 = list.getByRole("button", { name: "Billing" });
    const p = await center(item2);
    await page.mouse.move(p.x, p.y);
    await expectOver(highlight, item2);
    await expect.poll(() => style(highlight, "opacity")).toBe("1");
  });

  test("moving the mouse to the next item slides the highlight on a transform transition", async ({ page }) => {
    await open(page);
    const list = example(page, "VerticalList");
    const highlight = highlightOf(list);
    const item2 = list.getByRole("button", { name: "Billing" });
    const item3 = list.getByRole("button", { name: "Team" });
    const p2 = await center(item2);
    await page.mouse.move(p2.x, p2.y);
    await expectOver(highlight, item2);

    const p3 = await center(item3);
    const recording = recordTransforms(highlight, 400);
    await page.mouse.move(p3.x, p3.y);
    const seen = await recording;
    expect(await style(highlight, "transitionProperty")).toContain("transform");
    expect(seen.length, `transforms seen: ${seen.join(" | ")}`).toBeGreaterThan(2); // start, in-between frames, end
    await expectOver(highlight, item3);
  });

  test("keyboard focus snaps the highlight with no transition", async ({ page }) => {
    await open(page);
    const list = example(page, "VerticalList");
    const highlight = highlightOf(list);
    await list.getByRole("button", { name: "Profile" }).focus();
    await page.keyboard.press("Tab");
    const item2 = list.getByRole("button", { name: "Billing" });
    await expect(item2).toBeFocused();
    expect(await style(highlight, "transitionDuration")).toBe("0s");
    await expectOver(highlight, item2);
    expect(await style(highlight, "opacity")).toBe("1");

    await page.keyboard.press("Tab");
    expect(await style(highlight, "transitionDuration")).toBe("0s");
    await expectOver(highlight, list.getByRole("button", { name: "Team" }));
  });

  test("reduced motion drops the transform transition and keeps the fade", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const list = example(page, "VerticalList");
    const highlight = highlightOf(list);
    const p2 = await center(list.getByRole("button", { name: "Billing" }));
    await page.mouse.move(p2.x, p2.y);
    const p3 = await center(list.getByRole("button", { name: "Team" }));
    await page.mouse.move(p3.x, p3.y);
    const moving = await style(highlight, "transitionProperty");
    expect(moving).not.toContain("transform");
    expect(moving).toContain("opacity");
  });

  test("hidden entirely when <html> has data-fluid-hover=off", async ({ page }) => {
    await open(page);
    await page.evaluate(() => document.documentElement.setAttribute("data-fluid-hover", "off"));
    const list = example(page, "VerticalList");
    const p = await center(list.getByRole("button", { name: "Billing" }));
    await page.mouse.move(p.x, p.y);
    expect(await style(highlightOf(list), "display")).toBe("none");
  });

  test("nearest: hovering a gap highlights the nearest item, and a click there clicks it", async ({ page }) => {
    await open(page);
    const grid = example(page, "NearestGrid");
    await grid.scrollIntoViewIfNeeded(); // mouse coordinates are viewport coordinates
    const a = grid.getByRole("button", { name: "Inbox" });
    const b = grid.getByRole("button", { name: "Drafts" });
    const [ba, bb] = [(await a.boundingBox())!, (await b.boundingBox())!];
    const gap = bb.x - (ba.x + ba.width);
    expect(gap).toBeGreaterThan(3);
    const y = ba.y + ba.height / 2;

    await page.mouse.move(ba.x + ba.width + gap * 0.75, y); // nearer Drafts
    await expectOver(highlightOf(grid), b);

    await page.mouse.click(ba.x + ba.width + gap * 0.25, y); // nearer Inbox
    await expect(grid.locator("output")).toHaveText("Clicked: Inbox");
  });

  test("without nearest a click in a gap clicks nothing", async ({ page }) => {
    await open(page);
    const row = example(page, "TabRow");
    await row.scrollIntoViewIfNeeded();
    const a = row.getByRole("button", { name: "All" });
    const b = row.getByRole("button", { name: "Unread" });
    const [ba, bb] = [(await a.boundingBox())!, (await b.boundingBox())!];
    const gap = bb.x - (ba.x + ba.width);
    expect(gap).toBeGreaterThan(3);
    const y = ba.y + ba.height / 2;
    await page.mouse.click(ba.x + ba.width / 2, y); // proves the coordinates reach the row
    await expect(row.locator("output")).toHaveText("Clicked: All");
    await page.mouse.click(ba.x + ba.width + gap * 0.25, y); // gap, nearer All
    await page.mouse.click(bb.x - gap * 0.25, y); // gap, nearer Unread
    await settle(page);
    expect(await row.locator("output").textContent()).toBe("Clicked: All");
  });

  test.describe("touch and pen", () => {
    test.use({ hasTouch: true });

    test("a touch tap shows no highlight and activates the item", async ({ page }) => {
      await open(page);
      const list = example(page, "VerticalList");
      const item = list.getByRole("button", { name: "Billing" });
      await item.tap();
      await expect(list.locator("output")).toHaveText("Clicked: Billing");
      // A tap alone sends no pointermove, so also drag a finger across the item.
      await item.dispatchEvent("pointermove", { pointerType: "touch", bubbles: true });
      await settle(page);
      expect(await highlightOf(list).getAttribute("data-state")).toBe("hidden");
      expect(await style(highlightOf(list), "opacity")).toBe("0");
    });

    test("a pen hover shows no highlight", async ({ page }) => {
      await open(page);
      const list = example(page, "VerticalList");
      await list.getByRole("button", { name: "Billing" }).dispatchEvent("pointermove", { pointerType: "pen", bubbles: true });
      await settle(page);
      expect(await highlightOf(list).getAttribute("data-state")).toBe("hidden");
    });
  });
});
