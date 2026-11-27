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

test.describe("tokens", () => {
  test.use({ colorScheme: "dark" });

  test("a .light box inside a dark page resolves its own surface and brand", async ({ page }) => {
    await page.goto("/c/tokens");
    await expect(page.locator("[data-example]").first()).toBeVisible();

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
    expect(probe.lightChart3).not.toBe(probe.lightChart1); // hue-rotated from the brand, not a copy of it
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
    await expect(page.locator("[data-example]").first()).toBeVisible();
    const shape = page.locator("[data-slot=chart] .recharts-bar-rectangle path, [data-slot=chart] .recharts-area-area").first();
    await expect(shape).toBeAttached();
    await expect.poll(() => shape.evaluate((el) => getComputedStyle(el).fill)).not.toMatch(/^(none|rgb\(0, 0, 0\))$/);
  });
});

test.describe("typography", () => {
  test("default-size roles resolve their font-size and line-height", async ({ page }) => {
    await page.goto("/c/typography");
    await expect(page.locator("[data-example]").first()).toBeVisible();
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
    const content = page.locator("[data-example]").first();
    await expect(content).toBeVisible();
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
    await expect(page.locator("[data-example]").first()).toBeVisible();
    await page.locator('[data-size-option="compact"]').click();

    const measure = (region: string) =>
      page.locator(`[data-region="${region}"]`).evaluate((el) => {
        const box = el.lastElementChild as HTMLElement;
        const s = getComputedStyle(box);
        return { control: s.getPropertyValue("--control").trim(), height: box.getBoundingClientRect().height, fontSize: s.fontSize };
      });

    await expect.poll(async () => (await measure("compact")).control).toBe("28px");
    expect(await measure("compact")).toEqual({ control: "28px", height: 28, fontSize: "12px" });
    expect(await measure("default")).toEqual({ control: "36px", height: 36, fontSize: "13px" });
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
    await expect(page.locator("[data-example]").first()).toBeVisible();
    const dark = await shadowIn(page, "dark");
    expect(dark).toContain("rgba(255, 255, 255, 0.02)");
    expect(dark).toContain("rgba(0, 0, 0, 0.12)");
    expect(dark).not.toContain("rgba(0, 0, 0, 0.06)");
  });

  test("a .light box on a dark page gets the light shadow colour", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/c/surfaces");
    await expect(page.locator("[data-example]").first()).toBeVisible();
    const light = await shadowIn(page, "light");
    expect(light).toContain("rgba(0, 0, 0, 0.06)");
    expect(light).not.toContain("rgba(255, 255, 255, 0.02)");
  });
});

test("Elevated's shadow-surface class resolves to a box-shadow", async ({ page }) => {
  await page.goto("/c/surfaces");
  const shadow = await page.locator("[data-example] [class*='shadow-surface-']").first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).not.toBe("none");
  expect(shadow).not.toBe("");
});

test.describe("style.css", () => {
  test("a default-size button is 36px tall and 28px in compact, without a reload", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page.locator("[data-example]").first()).toBeVisible();
    const button = page.locator("[data-example] .cn-button-size-default").first();
    const height = () => button.evaluate((el) => el.getBoundingClientRect().height);

    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    expect(await height()).toBe(36);

    // The size control lives in the Styler tab; Controls is selected on /c/button.
    await page.locator("aside").getByRole("tab", { name: "Styler" }).click();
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
      await expect(page.locator("[data-example]").first()).toBeVisible();
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
      const input = page.locator("[data-example] .cn-input").first();
      await expect(input).toBeVisible();
      expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
    });
  });

  test("an input's text is the 13px body size with a fine pointer", async ({ page }) => {
    await page.goto("/c/input");
    const input = page.locator("[data-example] .cn-input").first();
    await expect(input).toBeVisible();
    expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe("13px");
  });

  test("dark: utilities do not apply inside a .light island on a dark page", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/c/input");
    await expect(page.locator("[data-example]").first()).toBeVisible();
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
    await expect(page.locator("[data-example]").first()).toBeVisible();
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
