import { expect, test } from "@playwright/test";
import { examples } from "../../apps/docs/lib/examples-index";
import { openVariants } from "./helpers";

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
        await openVariants(page);
        await page.waitForLoadState("networkidle");
        await expect(page.locator("html")).toHaveClass(colorScheme === "dark" ? /dark/ : /^(?!.*dark)/);

        expect(errors).toEqual([]);
      });
    }
  });
}

test.describe("tokens", () => {
  test.use({ colorScheme: "dark" });

  test("a .light box inside a dark page resolves its own surface and brand", async ({ page }) => {
    await page.goto("/c/tokens");
    await openVariants(page);

    const probe = await page.evaluate(() => {
      const resolve = (el: Element, prop: string) => getComputedStyle(el).getPropertyValue(prop);
      const make = (cls: string) => {
        const box = document.createElement("div");
        box.className = cls;
        box.style.cssText = "background-color: var(--background); color: var(--primary); border-color: var(--ring);";
        document.body.append(box);
        return box;
      };
      const light = make("light");
      const dark = make("dark");
      const out = {
        lightBg: resolve(light, "background-color"),
        lightPrimary: resolve(light, "color"),
        darkBg: resolve(dark, "background-color"),
        darkPrimary: resolve(dark, "color"),
        ring: resolve(light, "border-top-color"),
      };
      const fg = (el: Element, prop: string) => {
        const probe = document.createElement("span");
        probe.style.color = `var(${prop}, rgb(1, 2, 3))`;
        el.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      };
      Object.assign(out, {
        lightForeground: fg(light, "--foreground"),
        lightDestructive: fg(light, "--destructive"),
        darkForeground: fg(dark, "--foreground"),
        darkDestructive: fg(dark, "--destructive"),
        lightChart1: fg(light, "--chart-1"),
        lightChart3: fg(light, "--chart-3"),
        darkChart1: fg(dark, "--chart-1"),
        darkChart3: fg(dark, "--chart-3"),
        missing: fg(light, "--no-such-token"),
      });
      light.remove();
      dark.remove();
      return out as typeof out & Record<string, string>;
    });

    // Sentinel proves the probe can fail: an undefined token yields rgb(1, 2, 3).
    expect(probe.missing).toBe("rgb(1, 2, 3)");
    for (const key of ["lightForeground", "lightDestructive", "darkForeground", "darkDestructive", "lightChart1", "lightChart3", "darkChart1", "darkChart3"]) {
      expect(probe[key], key).not.toBe("rgb(1, 2, 3)");
      expect(probe[key], key).toMatch(/^(rgb|oklch|oklab|lab|lch|color)\(/);
    }
    expect(probe.lightForeground).not.toBe(probe.darkForeground);
    expect(probe.lightChart3).not.toBe(probe.lightChart1); // a lightness step of the brand, not a copy of it
    expect(probe.lightBg).toBe("rgb(250, 250, 250)"); // #fafafa
    expect(probe.lightPrimary).toBe("rgb(107, 151, 255)"); // #6B97FF
    expect(probe.ring).toBe("rgb(107, 151, 255)");
    expect(probe.darkBg).toBe("rgb(23, 23, 23)"); // #171717
    expect(probe.darkPrimary).toBe("rgb(107, 151, 255)");
  });
});

test.describe("charts", () => {
  test("a bar or area on /c/chart paints with a real fill, not black or none", async ({ page }) => {
    await page.goto("/c/chart");
    await openVariants(page);
    const shape = page.locator("[data-slot=chart] .recharts-bar-rectangle path, [data-slot=chart] .recharts-area-area").first();
    await expect(shape).toBeAttached();
    await expect.poll(() => shape.evaluate((el) => getComputedStyle(el).fill)).not.toMatch(/^(none|rgb\(0, 0, 0\))$/);
  });
});

test.describe("typography", () => {
  test("default-size roles resolve their font-size and line-height", async ({ page }) => {
    await page.goto("/c/typography");
    await openVariants(page);
    const size = (role: string) =>
      page
        .locator("[data-example]")
        .getByText(new RegExp(`^${role} \\d+/\\d+ `))
        .first()
        .evaluate((el) => {
          const s = getComputedStyle(el);
          return [s.fontSize, s.lineHeight];
        });
    expect(await size("display")).toEqual(["28px", "34px"]);
    expect(await size("body")).toEqual(["13px", "20px"]);
  });
});

test.describe("sizes", () => {
  test("switching to compact changes --control inside the content without a reload", async ({ page }) => {
    await page.goto("/c/sizes");
    await openVariants(page);
    const content = page.locator("[data-example]").first();
    const control = () => content.evaluate((el) => getComputedStyle(el).getPropertyValue("--control").trim());

    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    expect(await control()).toBe("36px");

    await page.locator('[data-size-option="compact"]').click();
    await expect.poll(control).toBe("28px");
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);

    await page.locator('[data-size-option="default"]').click();
    await expect.poll(control).toBe("36px");
  });
});

test.describe("nested sizes", () => {
  test("a default SizeProvider region inside a compact shell resets, a sibling compact region stays compact", async ({ page }) => {
    await page.goto("/c/sizes");
    await openVariants(page);
    await page.locator('[data-size-option="compact"]').click();

    const measure = (region: string) =>
      page.locator(`[data-variants] [data-region="${region}"]`).evaluate((el) => {
        const box = el.lastElementChild as HTMLElement;
        const s = getComputedStyle(box);
        return { control: s.getPropertyValue("--control").trim(), height: box.getBoundingClientRect().height, fontSize: s.fontSize };
      });

    await expect.poll(async () => (await measure("compact")).control).toBe("28px");
    expect(await measure("compact")).toEqual({ control: "28px", height: 28, fontSize: "12px" });
    expect(await measure("default")).toEqual({ control: "36px", height: 36, fontSize: "13px" });
  });
});

test.describe("popups forward size", () => {
  // The popover portals to <body>, outside the size provider's wrapper, so only its own data-size can make it compact.
  test("a popover opened in compact is compact; in default it is unmarked", async ({ page }) => {
    await page.goto("/c/popover");
    await openVariants(page);
    const trigger = page.locator('[data-example="PopoverBasic"]').getByRole("button", { name: "Open Popover" });
    const popup = page.locator('[data-slot="popover-content"]');
    const control = () => popup.evaluate((el) => getComputedStyle(el).getPropertyValue("--control").trim());

    await page.locator('[data-size-option="compact"]').click();
    await trigger.click();
    await expect(popup).toHaveAttribute("data-size", "compact");
    expect(await control()).toBe("28px");
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);

    await page.locator('[data-size-option="default"]').click();
    await trigger.click();
    await expect(popup).toBeVisible();
    await expect(popup).not.toHaveAttribute("data-size");
    expect(await control()).toBe("36px");
  });
});

test.describe("surfaces", () => {
  // Shadows hold both themes' layers via light-dark(), so they follow forced-theme subtrees like colours do.
  const shadowIn = (page: import("@playwright/test").Page, boxClass: string) =>
    page.evaluate((cls) => {
      const box = document.createElement("div");
      box.className = cls;
      box.innerHTML = '<div style="box-shadow: var(--shadow-3)"></div>';
      document.body.append(box);
      const value = getComputedStyle(box.firstElementChild!).boxShadow;
      box.remove();
      return value;
    }, boxClass);

  test("a .dark box on a light page gets the dark inner ring", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/c/surfaces");
    await openVariants(page);
    const dark = await shadowIn(page, "dark");
    expect(dark).toContain("rgba(255, 255, 255, 0.02)");
    expect(dark).toContain("rgba(0, 0, 0, 0.12)");
    expect(dark).not.toContain("rgba(0, 0, 0, 0.06)");
  });

  test("a .light box on a dark page gets the light shadow colour", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/c/surfaces");
    await openVariants(page);
    const light = await shadowIn(page, "light");
    expect(light).toContain("rgba(0, 0, 0, 0.06)");
    expect(light).not.toContain("rgba(255, 255, 255, 0.02)");
  });
});

test("Elevated's shadow-surface class resolves to a box-shadow", async ({ page }) => {
  await page.goto("/c/surfaces");
  await openVariants(page);
  const shadow = await page.locator("[data-example] [class*='shadow-surface-']").first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).not.toBe("none");
  expect(shadow).not.toBe("");
});

test.describe("style.css cascade", () => {
  // Installed projects bake the hook's classes into the component and cn() lets the component's own utilities win. The
  // docs load style.css in @layer components, so a utility beats a hook rule the same way.
  test("the combobox popup takes its max height and min width from the component's own utilities", async ({ page }) => {
    await page.goto("/c/combobox");
    await openVariants(page);
    await page.locator("[data-example] input").first().click();
    const popup = page.locator('[data-slot="combobox-content"]').first();
    await expect(popup).toBeVisible();
    const { maxHeight, available, minWidth, anchor } = await popup.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        maxHeight: s.maxHeight,
        available: s.getPropertyValue("--available-height").trim(),
        minWidth: parseFloat(s.minWidth),
        anchor: parseFloat(s.getPropertyValue("--anchor-width")),
      };
    });
    // The hook's max-h-72 is 288px; the component's max-h-(--available-height) is the space left in the viewport.
    expect(maxHeight).toBe(available);
    // The hook's min-w-36 is 144px; the component's is the anchor's width plus 7 spacing units (28px).
    expect(minWidth).toBeCloseTo(anchor + 28, 0);
  });

  test("the navigation menu's positioner transitions over 0.35s, as its own utility says", async ({ page }) => {
    await page.goto("/c/navigation-menu");
    await openVariants(page);
    await page.locator("[data-example]").getByRole("button", { name: "Getting started" }).first().click();
    const positioner = page.locator(".cn-navigation-menu-positioner").first();
    await expect(positioner).toBeAttached();
    const duration = await positioner.evaluate((el) => getComputedStyle(el).transitionDuration);
    // The hook's duration-300 would give 0.3s.
    expect(duration).toBe("0.35s");
  });
});

test.describe("style.css", () => {
  test("a default-size button is 36px tall and 28px in compact, without a reload", async ({ page }) => {
    await page.goto("/c/button");
    await openVariants(page);
    const button = page.locator("[data-example] .cn-button-size-default").first();
    const height = () => button.evaluate((el) => el.getBoundingClientRect().height);

    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    expect(await height()).toBe(36);

    // Variants has no Controls tab, so the Styler (and its size control) shows directly.
    await page.locator('[data-size-option="compact"]').click();
    await expect.poll(height).toBe(28);
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);

    await page.locator('[data-size-option="default"]').click();
    await expect.poll(height).toBe(36);
  });

  test.describe("on touch", () => {
    test.use({ hasTouch: true });

    test("an input's text is 16px so iOS does not zoom on focus", async ({ page }) => {
      await page.goto("/c/input");
      await openVariants(page);
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
      const input = page.locator("[data-example] .cn-input").first();
      await expect(input).toBeVisible();
      expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
    });
  });

  test("an input's text is the 13px body size with a fine pointer", async ({ page }) => {
    await page.goto("/c/input");
    await openVariants(page);
    const input = page.locator("[data-example] .cn-input").first();
    await expect(input).toBeVisible();
    expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe("13px");
  });

  test("dark: utilities do not apply inside a .light island on a dark page", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/c/input");
    await openVariants(page);
    await expect(page.locator("html")).toHaveClass(/dark/); // the docs shell applies .dark in an effect after hydration
    // .cn-input carries `dark:bg-input/30`; the same element is measured on the dark page and in a .light box.
    const bg = await page.evaluate(() => {
      const make = (parent: Element) => {
        const el = document.createElement("input");
        el.className = "cn-input";
        parent.append(el);
        return el;
      };
      const island = document.createElement("div");
      island.className = "light";
      document.body.append(island);
      const outside = make(document.body);
      const inside = make(island);
      const out = { dark: getComputedStyle(outside).backgroundColor, light: getComputedStyle(inside).backgroundColor };
      outside.remove();
      island.remove();
      return out;
    });
    expect(bg.dark).not.toBe("rgba(0, 0, 0, 0)"); // dark:bg-input/30 applies on the dark page
    expect(bg.light).toBe("rgba(0, 0, 0, 0)"); // bg-transparent in the .light island
  });

  test("dark: utilities apply inside a .dark box on a light page", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/c/input");
    await openVariants(page);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    const bg = await page.evaluate(() => {
      document.documentElement.classList.add("light"); // an explicitly light page, as apps that set .light have
      const make = (parent: Element) => {
        const el = document.createElement("input");
        el.className = "cn-input";
        parent.append(el);
        return el;
      };
      const island = document.createElement("div");
      island.className = "dark";
      document.body.append(island);
      const outside = make(document.body);
      const inside = make(island);
      const out = { light: getComputedStyle(outside).backgroundColor, dark: getComputedStyle(inside).backgroundColor };
      outside.remove();
      island.remove();
      document.documentElement.classList.remove("light");
      return out;
    });
    expect(bg.light).toBe("rgba(0, 0, 0, 0)");
    expect(bg.dark).not.toBe("rgba(0, 0, 0, 0)"); // dark:bg-input/30 applies in the .dark box
  });
});

test.describe("shadcn data-* variants (shadcn/tailwind.css)", () => {
  test("a horizontal Separator is a 1px line", async ({ page }) => {
    await page.goto("/c/separator");
    await openVariants(page);
    const sep = page.locator("[data-example] [data-slot=separator][data-orientation=horizontal]").first();
    await expect(sep).toBeAttached();
    expect(await sep.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(0);
  });

  test("a cmdk item with data-selected=false does not get the selected background", async ({ page }) => {
    await page.goto("/c/command");
    await openVariants(page);
    const items = page.locator("[data-example] [data-slot=command-item]");
    await expect(items.first()).toBeVisible();
    const bgs = await items.evaluateAll((els) =>
      els.map((el) => [el.getAttribute("data-selected"), getComputedStyle(el).backgroundColor] as const),
    );
    const selected = bgs.filter(([s]) => s === "true");
    const unselected = bgs.filter(([s]) => s === "false");
    expect(unselected.length).toBeGreaterThan(0);
    expect(selected.length).toBeGreaterThan(0);
    for (const [, bg] of unselected) expect(bg).not.toBe(selected[0][1]);
  });

  test("a Tabs root lays out as a column", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page.locator("[data-slot=tabs]").first()).toBeVisible();
    expect(await page.locator("[data-slot=tabs]").first().evaluate((el) => getComputedStyle(el).flexDirection)).toBe("column");
  });

  test("calendar: a single selected day is filled with the brand colour; an unselected cell is transparent", async ({ page }) => {
    await page.goto("/c/calendar");
    await openVariants(page);
    const root = page.locator("[data-example] [data-slot=calendar]");
    const selected = root.locator("button[data-selected-single=true]").first();
    await expect(selected).toBeVisible();
    const primary = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--primary)";
      document.body.append(probe);
      const bg = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return bg;
    });
    expect(await selected.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(primary);
    const plain = root.locator("[role=gridcell]:not([data-selected])").first();
    expect(await plain.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  });
});
