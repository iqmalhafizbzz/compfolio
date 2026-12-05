import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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

  /** Bounding boxes of the grid's first two tiles (Inbox, Drafts), which have a gap between them. */
  async function gridPair(grid: Locator) {
    const boxes = [(await grid.getByRole("button", { name: "Inbox" }).boundingBox())!, (await grid.getByRole("button", { name: "Drafts" }).boundingBox())!];
    expect(boxes[1].x - (boxes[0].x + boxes[0].width)).toBeGreaterThan(3);
    return boxes;
  }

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
    await list.scrollIntoViewIfNeeded(); // the third item must be inside the viewport for the mouse to reach it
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
    expect(await style(highlight, "transitionProperty")).toBe("none");
    await expectOver(highlight, item2);
    expect(await style(highlight, "opacity")).toBe("1");

    await page.keyboard.press("Tab");
    expect(await style(highlight, "transitionDuration")).toBe("0s");
    await expectOver(highlight, list.getByRole("button", { name: "Team" }));
  });

  test("an item finishing an animation refreshes the highlight's box", async ({ page }) => {
    await open(page);
    const list = example(page, "VerticalList");
    const highlight = highlightOf(list);
    const item2 = list.getByRole("button", { name: "Billing" });
    const p = await center(item2);
    await page.mouse.move(p.x, p.y);
    await expectOver(highlight, item2);
    const before = (await item2.boundingBox())!.y;
    // A CSS animation that leaves the item 4px lower (a transform: no resize, so only animationend can tell).
    await item2.evaluate((el) => {
      const style = document.createElement("style");
      style.textContent = "@keyframes fh-nudge { to { transform: translateY(4px) } } .fh-nudge { animation: fh-nudge 1ms forwards }";
      document.head.append(style);
      el.classList.add("fh-nudge");
    });
    await expect.poll(async () => (await item2.boundingBox())!.y - before).toBeCloseTo(4, 0); // it really moved
    await expectOver(highlight, item2);
  });

  test("reduced motion drops the transform transition and keeps the fade", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const list = example(page, "VerticalList");
    await list.scrollIntoViewIfNeeded(); // the third item must be inside the viewport for the mouse to reach it
    const highlight = highlightOf(list);
    const p2 = await center(list.getByRole("button", { name: "Billing" }));
    await page.mouse.move(p2.x, p2.y);
    const p3 = await center(list.getByRole("button", { name: "Team" }));
    await page.mouse.move(p3.x, p3.y);
    await expect(highlight).toHaveAttribute("data-motion", "slide"); // the move really is a slide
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
    await settle(page);
    expect(await style(highlightOf(list), "display")).toBe("none");
    expect(await highlightOf(list).getAttribute("data-state")).toBe("hidden");
  });

  test("with data-fluid-hover=off a click in a nearest gap clicks nothing", async ({ page }) => {
    await open(page);
    await page.evaluate(() => document.documentElement.setAttribute("data-fluid-hover", "off"));
    const grid = example(page, "NearestGrid");
    await grid.scrollIntoViewIfNeeded();
    const [ba, bb] = await gridPair(grid);
    await page.mouse.click(ba.x + ba.width + (bb.x - ba.x - ba.width) * 0.25, ba.y + ba.height / 2);
    await settle(page);
    expect(await grid.locator("output").textContent()).toBe("Clicked: none");
  });

  test("nearest: a press on one item released on another clicks nothing", async ({ page }) => {
    await open(page);
    const grid = example(page, "NearestGrid");
    await grid.scrollIntoViewIfNeeded();
    const [ba, bb] = await gridPair(grid);
    const y = ba.y + ba.height / 2;
    await page.mouse.move(ba.x + ba.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(bb.x + bb.width / 2, y, { steps: 4 });
    await page.mouse.up();
    // and a press on Inbox dragged into the gap
    await page.mouse.move(ba.x + ba.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(ba.x + ba.width + 2, y, { steps: 4 });
    await page.mouse.up();
    await settle(page);
    expect(await grid.locator("output").textContent()).toBe("Clicked: none");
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

  test("inside a Scroll Area viewport, a wheel scroll under a still mouse keeps the highlight on the item under it", async ({ page }) => {
    await open(page);
    const ex = example(page, "InScrollArea");
    await ex.scrollIntoViewIfNeeded();
    const highlight = highlightOf(ex);
    const viewport = ex.locator('[data-slot="scroll-area-viewport"]');
    const start = ex.getByRole("button", { name: "Project 2", exact: true });
    const p = await center(start);
    await page.mouse.move(p.x, p.y);
    await expectOver(highlight, start);

    await page.mouse.wheel(0, 120); // the mouse stays at p
    await expect.poll(() => viewport.evaluate((n) => n.scrollTop)).toBeGreaterThan(60);
    // Whatever item is now under the pointer, the highlight is over it (not riding away on Project 2).
    await expect(async () => {
      const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("button")?.textContent ?? null, p);
      expect(under).not.toBeNull();
      expect(under).not.toBe("Project 2");
      await expectOver(highlight, ex.getByRole("button", { name: under!, exact: true }));
    }).toPass();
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

    test("a touch tap in a nearest gap is never routed by the hook", async ({ page }) => {
      await open(page);
      const grid = example(page, "NearestGrid");
      await grid.scrollIntoViewIfNeeded();
      const [ba, bb] = await gridPair(grid);
      const y = ba.y + ba.height / 2;
      const gapX = bb.x - (bb.x - ba.x - ba.width) * 0.25; // gap, nearer Drafts
      // The hook routes with item.click(), an untrusted click on a tile; count those.
      await grid.evaluate((el) => {
        (window as unknown as { routed: number }).routed = 0;
        el.addEventListener("click", (e) => { if (!e.isTrusted && (e.target as Element).closest("button")) (window as unknown as { routed: number }).routed++; }, true);
      });
      const routed = () => page.evaluate(() => (window as unknown as { routed: number }).routed);

      // A real tap. Chromium's own touch adjustment may retarget it onto the adjacent tile: that is native, not the hook.
      await page.touchscreen.tap(gapX, y);
      await settle(page);
      expect(await routed()).toBe(0);

      // The same tap as events whose target is the gap itself, so only the hook could route it.
      const container = highlightOf(grid).locator(".."); // the element carrying containerProps
      await container.dispatchEvent("pointerdown", { pointerType: "touch", clientX: gapX, clientY: y, bubbles: true });
      await container.dispatchEvent("click", { clientX: gapX, clientY: y, detail: 1, bubbles: true });
      await settle(page);
      expect(await routed()).toBe(0);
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

// Reveal (spec §6.2): CSS-only entrance motion. Scroll reveals follow a view timeline, so each example sits in its own scroller.
test.describe("reveal", () => {
  const example = (page: Page, name: string) => page.locator(`[data-example="${name}"]`);

  async function open(page: Page) {
    await page.goto("/c/reveal");
    await openVariants(page);
  }

  const opacity = (el: Locator) => el.evaluate((n) => Number(getComputedStyle(n).opacity));
  const scrollTo = (scroller: Locator, top: number) => scroller.evaluate((n, t) => { n.scrollTop = t; }, top);

  for (const name of ["Product", "Landing"]) {
    test(`${name}: starts hidden below the fold and is fully visible once scrolled in`, async ({ page }) => {
      await open(page);
      const scroller = example(page, name).locator("[data-scroller]");
      const el = example(page, name).locator("[data-reveal]");
      await scrollTo(scroller, 0);
      await expect.poll(() => opacity(el)).toBeLessThan(1);
      await scrollTo(scroller, 10_000);
      await expect.poll(() => opacity(el)).toBe(1);
      // While an animation applies, "no movement" computes as the identity matrix rather than "none".
      expect(await el.evaluate((n) => getComputedStyle(n).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    });
  }

  test("landing travels further than product", async ({ page }) => {
    await open(page);
    const travel = async (name: string) => {
      const scroller = example(page, name).locator("[data-scroller]");
      const el = example(page, name).locator("[data-reveal]");
      // Read the starting offset from the first keyframe, which is where the element sits before it enters.
      await scrollTo(scroller, 0);
      return el.evaluate((n) => {
        const kf = n.getAnimations()[0].effect!.getKeyframes()[0].transform as string;
        return Number(/translateY\(([\d.-]+)px\)/.exec(kf)![1]);
      });
    };
    expect(await travel("Landing")).toBeGreaterThan(await travel("Product"));
  });

  test("an element already in view at load is fully visible", async ({ page }) => {
    await open(page);
    const fits = example(page, "Product").locator("[data-scroller]");
    await fits.evaluate((n) => { n.insertAdjacentHTML("afterbegin", '<div data-early class="reveal-product p-2">early</div>'); n.scrollTop = 0; });
    await expect.poll(() => opacity(fits.locator("[data-early]"))).toBe(1);
  });

  test("a child's own animate-* utility wins over the reveal", async ({ page }) => {
    await open(page);
    const names = await page.evaluate(() => {
      const add = (parent: Element, cls: string, slot?: string) => {
        const el = document.createElement("div");
        el.className = cls;
        if (slot) el.dataset.slot = slot;
        parent.append(el);
        return getComputedStyle(el).animationName;
      };
      const items = document.createElement("div");
      items.className = "reveal-items";
      const swap = document.createElement("div");
      swap.className = "reveal-swap";
      document.body.append(items, swap);
      const out = {
        itemsSkeleton: add(items, "h-4 animate-pulse", "skeleton"),
        swapSkeleton: add(swap, "h-4 animate-pulse", "skeleton"),
        swapSpinner: add(swap, "size-4 animate-spin"),
      };
      items.remove();
      swap.remove();
      return out;
    });
    expect(names).toEqual({ itemsSkeleton: "pulse", swapSkeleton: "pulse", swapSpinner: "spin" });
  });

  test("reduced motion fades without moving", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const scroller = example(page, "Product").locator("[data-scroller]");
    const el = example(page, "Product").locator("[data-reveal]");
    await scrollTo(scroller, 0);
    await expect.poll(() => opacity(el)).toBeLessThan(1);
    expect(await el.evaluate((n) => getComputedStyle(n).transform)).toBe("none");
    await scrollTo(scroller, 10_000);
    await expect.poll(() => opacity(el)).toBe(1);
  });

  test("items stagger in rising steps and the whole entrance stays under 300ms", async ({ page }) => {
    await open(page);
    const timing = await example(page, "Items").locator("[data-items] > li").evaluateAll((nodes) =>
      nodes.map((n) => {
        const s = getComputedStyle(n);
        return { delay: parseFloat(s.animationDelay) * 1000, duration: parseFloat(s.animationDuration) * 1000 };
      }),
    );
    const delays = timing.map((t) => t.delay);
    expect(delays[0]).toBe(0);
    expect(delays[1]).toBeGreaterThanOrEqual(30);
    expect(delays[1]).toBeLessThanOrEqual(80);
    for (let i = 1; i < 6; i++) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
    expect(delays.at(-1)).toBe(delays[delays.length - 2]); // later children share the last delay
    for (const t of timing) expect(t.delay + t.duration).toBeLessThan(300);
  });

  test("a fluid-hover highlight inside reveal-items neither animates nor takes a step", async ({ page }) => {
    await open(page);
    const result = await example(page, "Items").locator("[data-items]").evaluate((list) => {
      const h = document.createElement("div");
      h.dataset.slot = "fluid-hover-highlight";
      list.prepend(h);
      const out = {
        highlight: getComputedStyle(h).animationName,
        first: parseFloat(getComputedStyle(list.children[1]).animationDelay),
        second: parseFloat(getComputedStyle(list.children[2]).animationDelay),
      };
      h.remove();
      return out;
    });
    expect(result.highlight).toBe("none");
    expect(result.first).toBe(0); // the first real item still starts at once
    expect(result.second).toBeGreaterThan(0);
  });

  test("a skeleton shown for under the grace period never appears; a longer one does", async ({ page }) => {
    await open(page);
    const swap = example(page, "Swap").locator("[data-swap]");
    // The skeleton is invisible through its filter, which the pulse (an opacity animation) does not touch.
    const result = await swap.evaluate(async (box) => {
      const make = () => {
        const s = document.createElement("div");
        s.dataset.slot = "skeleton";
        s.className = "h-4 w-10 animate-pulse bg-muted";
        box.append(s);
        return s;
      };
      const seen = (el: Element) => getComputedStyle(el).filter;
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const quick = make();
      const quickSamples = [seen(quick)];
      await wait(60);
      quickSamples.push(seen(quick));
      quick.remove();
      const slow = make();
      const slowStart = seen(slow);
      await wait(450);
      const slowEnd = seen(slow);
      slow.remove();
      return { quickSamples, slowStart, slowEnd };
    });
    for (const f of result.quickSamples) expect(f).toBe("opacity(0)");
    expect(result.slowStart).toBe("opacity(0)");
    expect(result.slowEnd).toBe("opacity(1)");
  });

  test("content that replaces the skeleton fades in on the fast tier", async ({ page }) => {
    await open(page);
    const swap = example(page, "Swap");
    await swap.getByRole("button", { name: "Finish loading" }).click();
    const content = swap.locator("[data-swap] > p");
    expect(await content.evaluate((n) => getComputedStyle(n).animationName)).toBe("reveal-fade");
    expect(await content.evaluate((n) => getComputedStyle(n).animationDuration)).toBe("0.08s");
    await expect.poll(() => opacity(content)).toBe(1);
  });

  test("the stylesheet falls back to visible content where view timelines are unsupported", () => {
    const text = readFileSync(join(process.cwd(), "system/reveal/reveal.css"), "utf8");
    const block = /@supports not \(animation-timeline: view\(\)\)\s*\{([\s\S]*?)\n\}/.exec(text)?.[1] ?? "";
    for (const cls of [".reveal-landing", ".reveal-product"]) expect(block).toContain(cls);
    expect(block).toMatch(/animation:\s*none/);
      });
});

// Scrollbars (spec §6.10): thin custom scrollbars that show on hover or scroll, native scrolling on touch, and scroll-fade edge masks.
test.describe("scrollbars", () => {
  const example = (page: Page, name: string) => page.locator(`[data-example="${name}"]`);

  async function open(page: Page) {
    await page.goto("/c/scrollbars");
    await openVariants(page);
  }

  const opacity = (el: Locator) => el.evaluate((n) => Number(getComputedStyle(n).opacity));

  test("the scrollbar is hidden at rest and visible while hovering", async ({ page }) => {
    await open(page);
    const area = example(page, "Scrollbar").locator('[data-slot="scroll-area"]');
    const bar = area.locator('[data-slot="scroll-area-scrollbar"]');
    await page.mouse.move(0, 0);
    await expect.poll(() => opacity(bar)).toBe(0);
    await area.hover();
    await expect(bar).toHaveAttribute("data-hovering", "");
    await expect.poll(() => opacity(bar)).toBe(1);
    await page.mouse.move(0, 0);
    await expect.poll(() => opacity(bar)).toBe(0);
  });

  test("the scrollbar enters on the fast tier and leaves on the fast exit duration", async ({ page }) => {
    await open(page);
    const area = example(page, "Scrollbar").locator('[data-slot="scroll-area"]');
    const bar = area.locator('[data-slot="scroll-area-scrollbar"]');
    const timing = () => bar.evaluate((n) => { const s = getComputedStyle(n); return [s.transitionDuration, s.transitionTimingFunction]; });
    const fastEase = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--spring-fast-ease").trim());
    await page.mouse.move(0, 0);
    await expect.poll(() => opacity(bar)).toBe(0);
    expect((await timing())[0]).toBe("0.06s");
    await area.hover();
    await expect(bar).toHaveAttribute("data-hovering", "");
    const [duration, ease] = await timing();
    expect(duration).toBe("0.08s");
    expect(ease.startsWith("linear(")).toBe(true);
    expect(fastEase.startsWith("linear(")).toBe(true);
  });

  test("under reduced motion the scrollbar still fades in and out", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const area = example(page, "Scrollbar").locator('[data-slot="scroll-area"]');
    const bar = area.locator('[data-slot="scroll-area-scrollbar"]');
    await page.mouse.move(0, 0);
    await expect.poll(() => opacity(bar)).toBe(0);
    await area.hover();
    await expect.poll(() => opacity(bar)).toBe(1);
    expect(await bar.evaluate((n) => getComputedStyle(n).transitionProperty)).toBe("opacity");
  });

  test("the scrollbar shows while scrolling and keeps the stock thickness", async ({ page }) => {
    await open(page);
    const area = example(page, "Scrollbar").locator('[data-slot="scroll-area"]');
    const bar = area.locator('[data-slot="scroll-area-scrollbar"]');
    // The pointer stays outside the area, so data-hovering cannot be what shows it.
    await page.mouse.move(0, 0);
    await area.locator('[data-slot="scroll-area-viewport"]').focus();
    await page.keyboard.press("ArrowDown");
    await expect(bar).not.toHaveAttribute("data-hovering", "");
    await expect(bar).toHaveAttribute("data-scrolling", "");
    await expect.poll(() => opacity(bar)).toBe(1);
    expect((await bar.boundingBox())!.width).toBe(10);
  });

  test("on touch the custom scrollbar is not displayed and the viewport scrolls natively", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, baseURL });
    const page = await context.newPage();
    await open(page);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    const area = example(page, "Scrollbar").locator('[data-slot="scroll-area"]');
    expect(await area.locator('[data-slot="scroll-area-scrollbar"]').evaluate((n) => getComputedStyle(n).display)).toBe("none");
    const viewport = area.locator('[data-slot="scroll-area-viewport"]');
    expect(await viewport.evaluate((n) => getComputedStyle(n).scrollbarWidth)).toBe("auto");
    await viewport.evaluate((n) => n.scrollBy(0, 60));
    expect(await viewport.evaluate((n) => n.scrollTop)).toBeGreaterThan(0);
    await context.close();
  });

  // The fade lengths are registered custom properties, so their computed values are the animated ones. The fixtures set
  // --scroll-fade-size to 40px, so "no fade" is exactly 0px.
  const size = (el: Locator) => el.evaluate((n) => n.style.setProperty("--scroll-fade-size", "40px"));
  const fades = (el: Locator) =>
    el.evaluate((n) => {
      const s = getComputedStyle(n);
      const on = (name: string) => s.getPropertyValue(name).trim() !== "0px";
      return { top: on("--scroll-fade-t"), bottom: on("--scroll-fade-b"), start: on("--scroll-fade-s"), end: on("--scroll-fade-e"), mask: s.maskImage };
    });

  // Scroll and read inside one poll, and check both edges together, so late layout (fonts, growing content) can't leave
  // the list off its target position between the scroll and the read.
  const fadesAt = (el: Locator, axis: "y" | "x", where: "start" | "end" | number) =>
    el.evaluate(
      (n, [axis, where]) => {
        const max = axis === "y" ? n.scrollHeight : n.scrollWidth;
        const pos = where === "start" ? 0 : where === "end" ? max : Number(where);
        if (axis === "y") n.scrollTop = pos;
        else n.scrollLeft = pos;
        const s = getComputedStyle(n);
        const on = (name: string) => s.getPropertyValue(name).trim() !== "0px";
        return axis === "y" ? [on("--scroll-fade-t"), on("--scroll-fade-b")] : [on("--scroll-fade-s"), on("--scroll-fade-e")];
      },
      [axis, where] as const,
    );

  test("scroll-fade (vertical): no top mask at the top, no bottom mask at the bottom", async ({ page }) => {
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    const list = example(page, "FadeVertical").locator("[data-fade]");
    await size(list);
    await expect.poll(() => fadesAt(list, "y", "start")).toEqual([false, true]);
    expect((await fades(list)).mask).toContain("linear-gradient");
    await expect.poll(() => fadesAt(list, "y", "end")).toEqual([true, false]);
    await expect.poll(() => fadesAt(list, "y", 60)).toEqual([true, true]);
  });

  test("scroll-fade (horizontal): the same on the inline axis", async ({ page }) => {
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    const list = example(page, "FadeHorizontal").locator("[data-fade]");
    await size(list);
    await expect.poll(() => fadesAt(list, "x", "start")).toEqual([false, true]);
    await expect.poll(() => fadesAt(list, "x", "end")).toEqual([true, false]);
  });

  test("scroll-fade pixels: the top row is unmasked at the top and the bottom row is faded", async ({ page }) => {
    await open(page);
    const list = example(page, "FadeVertical").locator("[data-fade]");
    await size(list);
    await list.evaluate((n) => { n.scrollTop = 0; });
    await expect.poll(async () => (await fades(list)).bottom).toBe(true);
    await list.scrollIntoViewIfNeeded();
    const box = (await list.boundingBox())!;
    const strip = (top: boolean) =>
      page.screenshot({ clip: { x: box.x + 12, y: top ? box.y + 1 : box.y + box.height - 25, width: 120, height: 24 } });
    const [maskedTop, maskedBottom] = [await strip(true), await strip(false)];
    await list.evaluate((n) => { n.style.maskImage = "none"; });
    const [plainTop, plainBottom] = [await strip(true), await strip(false)];
    expect(Buffer.compare(maskedTop, plainTop)).toBe(0);
    expect(Buffer.compare(maskedBottom, plainBottom)).not.toBe(0);
  });

  test("scroll-fade-none switches the fade off", async ({ page }) => {
    await open(page);
    const mask = await page.evaluate(() => {
      const el = document.createElement("div");
      el.className = "scroll-fade scroll-fade-none h-40 overflow-auto";
      document.body.append(el);
      const out = getComputedStyle(el).maskImage;
      el.remove();
      return out;
    });
    expect(mask).toBe("none");
  });

  test("without scroll timelines the whole scroll-fade family gets no mask", async ({ page }) => {
    await open(page);
    const found = await page.evaluate(() => {
      const walk = (rules: CSSRuleList): string[] =>
        [...rules].flatMap((r) => {
          if (r instanceof CSSSupportsRule && /not/.test(r.conditionText) && /animation-timeline/.test(r.conditionText)) return [r.cssText];
          return "cssRules" in r ? walk((r as CSSGroupingRule).cssRules) : [];
        });
      const all = [...document.styleSheets].flatMap((sheet) => { try { return walk(sheet.cssRules); } catch { return []; } });
      return all.filter((t) => t.includes("--scroll-fade-mask: none"));
    });
    expect(found.length).toBeGreaterThan(0);
    for (const name of ["", "-x", "-y", "-t", "-b", "-l", "-r", "-s", "-e"]) expect(found.join("")).toContain(`.scroll-fade${name}`);
  });

  test("a faded ScrollArea viewport shows its focus ring on the unmasked root", async ({ page }) => {
    await open(page);
    const area = example(page, "ScrollAreaFade").locator('[data-slot="scroll-area"]');
    await page.keyboard.press("Shift"); // the next programmatic focus counts as keyboard focus
    await area.locator('[data-slot="scroll-area-viewport"]').focus();
    await expect.poll(() => area.evaluate((n) => getComputedStyle(n).boxShadow)).not.toBe("none");
    expect(await area.evaluate((n) => getComputedStyle(n).outlineStyle)).toBe("solid");
  });

  test("a container that does not overflow gets no fade", async ({ page }) => {
    await open(page);
    const f = await page.evaluate(() => {
      const el = document.createElement("div");
      el.className = "scroll-fade h-40 overflow-auto";
      el.textContent = "short";
      document.body.append(el);
      const s = getComputedStyle(el);
      const out = { top: s.getPropertyValue("--scroll-fade-t"), bottom: s.getPropertyValue("--scroll-fade-b") };
      el.remove();
      return out;
    });
    expect(f).toEqual({ top: "0px", bottom: "0px" });
  });

  test("ui/scroll-area installs the scrollbars piece", async ({ request }) => {
    const item = await (await request.get("/r/scroll-area.json")).json();
    expect(item.registryDependencies).toContain("@compfolio/scrollbars");
  });
});

test.describe("shadcn base border colour", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`a plain border uses --border, not currentColor, in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      // After hydration, so React doesn't throw the probes away.
      await expect(page.getByRole("button", { name: /search/i })).toHaveAttribute("data-ready", "true");
      const [border, token, text] = await page.evaluate(() => {
        const plain = document.createElement("div");
        plain.className = "border";
        const ref = document.createElement("div");
        ref.style.color = "var(--border)";
        document.body.append(plain, ref);
        return [getComputedStyle(plain).borderTopColor, getComputedStyle(ref).color, getComputedStyle(plain).color];
      });
      expect(border).toBe(token);
      expect(border).not.toBe(text);
      // The site header's plain border-b follows it too.
      expect(await page.locator("header").first().evaluate((el) => getComputedStyle(el).borderBottomColor)).toBe(token);
    });
  }
});
