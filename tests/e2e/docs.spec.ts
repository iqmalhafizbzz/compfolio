import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { order, pieces } from "../../apps/docs/lib/generated/docs-data";
import { openTab, openVariants } from "./helpers";

const sidebar = 'nav[aria-label="Sidebar"]';

test.describe("docs shell", () => {
  test("sidebar lists every piece", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(`${sidebar} a[href^="/c/"]`)).toHaveCount(order.length);
    await expect(page.locator(`${sidebar} a[href="/"]`)).toBeVisible();
    await expect(page.locator(`${sidebar} a[href="/changelog"]`)).toBeVisible();
    await expect(page.locator(`${sidebar} a[href="/rules"]`)).toBeVisible();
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

  test("search offers the Rules page and labels the ui group Components", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: /search/i })).toHaveAttribute("data-ready", "true");
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog");
    await page.keyboard.type("rules");
    await expect(dialog.getByRole("option", { name: "Rules" })).toBeVisible();
    // An exact page name comes first, like an exact component name.
    await expect(dialog.getByRole("option").first()).toHaveText("Rules");
    // ControlOrMeta: on macOS Control+A only moves the caret to the start, so the query was never cleared.
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await expect(dialog.getByRole("group", { name: "Components" })).toBeVisible();
    await expect(dialog.getByRole("group", { name: "UI", exact: true })).toHaveCount(0);
  });

  test.describe("keyword search", () => {
    const openSearch = async (page: import("@playwright/test").Page) => {
      await page.goto("/");
      await expect(page.getByRole("button", { name: /search/i })).toHaveAttribute("data-ready", "true");
      await page.keyboard.press("Control+k");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      return dialog;
    };

    test('"switch": Switch is the first result, Tabs and Toggle Group are Related; arrows and Enter work', async ({ page }) => {
      const dialog = await openSearch(page);
      await page.keyboard.type("switch");
      await expect(dialog.getByRole("option").first()).toHaveText("Switch");
      await expect(dialog.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
      await expect(dialog.getByRole("group", { name: "Matches" }).getByRole("option", { name: "Switch" })).toBeVisible();
      const related = dialog.getByRole("group", { name: "Related" });
      await expect(related.getByRole("option", { name: /^Tabs/ })).toBeVisible();
      await expect(related.getByRole("option", { name: /^Toggle Group/ })).toBeVisible();
      await expect(related.getByRole("option", { name: /^Tabs/ })).toContainText("view switcher");
      await page.keyboard.press("ArrowDown");
      await expect(dialog.getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/c\/switch$/);
    });

    test('"pill" lists Badge under Related', async ({ page }) => {
      const dialog = await openSearch(page);
      await page.keyboard.type("pill");
      await expect(dialog.getByRole("group", { name: "Related" }).getByRole("option", { name: /^Badge/ })).toBeVisible();
      await expect(dialog.getByRole("option").first()).toContainText("Badge");
    });

    test("a query with no match shows the empty state", async ({ page }) => {
      const dialog = await openSearch(page);
      await page.keyboard.type("zzqx");
      await expect(dialog.getByText('No results for "zzqx".')).toBeVisible();
      await expect(dialog.getByRole("option")).toHaveCount(0);
    });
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

test.describe("top bar and collapsible sidebar", () => {
  const header = "header";
  const systemTrigger = (page_: import("@playwright/test").Page) => page_.locator(`${sidebar} button[aria-expanded]`, { hasText: "System" });

  test("top bar has the brand, a System/Light/Dark toggle and search", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(header).getByRole("link", { name: "Compfolio" })).toBeVisible();
    const group = page.locator(header).getByRole("group", { name: "Theme" });
    await expect(group.getByRole("button")).toHaveText(["System", "Light", "Dark"]);
    await expect(page.locator(header).getByRole("button", { name: /search/i })).toBeVisible();
  });

  test("choosing Dark sets html.dark and survives a reload; the Styler has no theme control", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/c/button");
    await page.locator(`${header} [data-theme-option="dark"]`).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator(`${header} [data-theme-option="dark"]`)).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator(`${header} [data-theme-option="dark"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("aside[aria-label='Page controls'] [data-theme-option]")).toHaveCount(0);
    await expect(page.locator("[data-make-it-yours]").getByText("Theme", { exact: true })).toHaveCount(0);
  });

  test("sections: Getting started, System, Components, with counts", async ({ page }) => {
    await page.goto("/");
    const triggers = page.locator(`${sidebar} button[aria-expanded]`);
    await expect(triggers.nth(0)).toContainText("Getting started");
    await expect(triggers.nth(1)).toContainText("System");
    await expect(triggers.nth(2)).toContainText("Components");
    await expect(triggers.nth(1)).toContainText(/\(\d+\)/);
  });

  test("collapsing System hides its links and survives a reload", async ({ page }) => {
    await page.goto("/");
    const link = page.locator(`${sidebar} a[href="/c/motion"]`);
    await expect(link).toBeVisible();
    await systemTrigger(page).click();
    await expect(link).toBeHidden();
    await page.reload();
    await expect(systemTrigger(page)).toHaveAttribute("aria-expanded", "false");
    await expect(link).toBeHidden();
  });

  test("the section holding the current page is open even when saved closed", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("compfolio-sidebar", JSON.stringify({ system: false })));
    await page.goto("/c/motion");
    await expect(systemTrigger(page)).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(`${sidebar} a[href="/c/motion"]`)).toBeVisible();
  });

  test("the current page's section can be collapsed, and reopens on the next navigation into it", async ({ page }) => {
    await page.goto("/c/motion");
    const trigger = systemTrigger(page);
    const motion = page.locator(`${sidebar} a[href="/c/motion"]`);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(motion).toBeHidden();
    await page.goto("/c/tokens");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(motion).toBeVisible();
  });

  test("section triggers work from the keyboard", async ({ page }) => {
    await page.goto("/");
    const trigger = systemTrigger(page);
    for (let i = 0; i < 40 && !(await trigger.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  test("user sections sit after Components in file order, empty ones hidden, then Composites; their state persists", async ({ page }) => {
    // Test-only route: made-up composites and sections, grouped by the generator's buildNav (no composite exists yet).
    await page.goto("/sections-fixture");
    const nav = page.locator(`[data-testid="sections-fixture"] ${sidebar}`);
    const triggers = nav.locator("button[aria-expanded]");
    await expect(triggers).toHaveText(["Getting started (3)", "System (1)", "Components (1)", "Forms (2)", "Composites (1)"]);
    await expect(nav.getByText("Empty section")).toHaveCount(0);
    const forms = triggers.filter({ hasText: "Forms" });
    const signup = nav.locator('a[href="/c/signup-form"]');
    await expect(nav.locator('a[href^="/c/"]')).toHaveText([/Utils/, /Button/, /Login Form/, /Signup Form/, /App Header/]);
    await forms.click();
    await expect(signup).toBeHidden();
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem("compfolio-sidebar"))) ?? "{}")).toMatchObject({ forms: false });
    await page.reload();
    await expect(forms).toHaveAttribute("aria-expanded", "false");
    await expect(signup).toBeHidden();
    await expect(triggers.filter({ hasText: "System" })).toHaveAttribute("aria-expanded", "true");
  });

  test("at 375px the menu sheet has the same sections and search stays reachable", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    const bar = page.locator(header);
    await expect(bar.getByRole("button", { name: /search/i })).toBeVisible();
    await expect(bar.getByRole("button", { name: /menu/i })).toBeVisible();
    await expect(bar.locator("[data-theme-option]")).toHaveCount(3);
    await expect(bar.locator('[data-theme-option="dark"]')).toBeVisible();
    expect(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByRole("button", { name: /menu/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("button[aria-expanded]")).toContainText(["Getting started", "System", "Components"]);
    await expect(dialog.locator('a[href="/rules"]')).toBeVisible();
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
    await expect(page.getByText("npx shadcn@4.23.0 add @compfolio/button")).toBeVisible();
    await expect(page.getByText(/registry goes live/i)).toHaveCount(0);
    const setup = page.locator("main details", { hasText: "One-time setup" });
    await setup.getByText("One-time setup").click();
    await expect(setup.getByText('"@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json"')).toBeVisible();
    await openTab(page, "Rules");
    const rules = page.locator("#agent-rules");
    await expect(rules.getByRole("heading", { name: "Button", level: 3 })).toBeVisible();
  });

  test("Copy prompt shows Copied and writes the prompt", async ({ page }) => {
    await page.goto("/c/button");
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain("Add the Compfolio Button component (@compfolio/button) to this project and follow its agent rules.");
    expect(copied).toContain('"@compfolio": "https://compfolio-docs.compfolio-docs.workers.dev/r/{name}.json"');
  });

  test("each example has Preview and Code tabs; Code shows only that export", async ({ page }) => {
    const [first, second] = pieces["button"].examples;
    await page.goto("/c/button");
    await openVariants(page);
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
    await openVariants(page);
    const names = await page.locator("section[data-example]").evaluateAll((els) => els.map((e) => e.getAttribute("data-example")));
    expect(names).toEqual(pieces["button"].examples.map((e) => e.name));
  });

  test("/c/direction renders without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/c/direction");
    await expect(page.getByRole("heading", { level: 1, name: "Direction" })).toBeVisible();
    await openVariants(page);
    await expect(page.locator('section[data-example="Default"]')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("preview tools", () => {
  const first = pieces["button"].examples[0];
  const section = (page: import("@playwright/test").Page) => page.locator(`section[data-example="${first.name}"]`);

  test("the mobile toggle makes the preview container 375px wide", async ({ page }) => {
    await page.goto("/c/button");
    await openVariants(page);
    const sec = section(page);
    await sec.getByRole("button", { name: "Mobile" }).click();
    await expect.poll(() => sec.locator("[data-preview]").first().evaluate((el) => el.getBoundingClientRect().width)).toBe(375);
    await sec.getByRole("button", { name: "Full width" }).click();
    await expect.poll(() => sec.locator("[data-preview]").first().evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(375);
  });

  test("Light + dark renders two previews with different backgrounds", async ({ page }) => {
    await page.goto("/c/button");
    await openVariants(page);
    const sec = section(page);
    await expect(sec.locator("[data-preview]")).toHaveCount(1);
    await sec.getByRole("button", { name: "Light + dark" }).click();
    const previews = sec.locator("[data-preview]");
    await expect(previews).toHaveCount(2);
    const bg = (i: number) => previews.nth(i).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await bg(0)).not.toBe(await bg(1));
    await expect(sec.locator("[data-preview].light")).toHaveCount(1);
    await expect(sec.locator("[data-preview].dark")).toHaveCount(1);
  });

  test("size matrix shows the first example at 36px and 28px", async ({ page }) => {
    await page.goto("/c/button");
    await openVariants(page);
    const matrix = page.locator("#size-matrix");
    await expect(matrix.getByText("default", { exact: true })).toBeVisible();
    await expect(matrix.getByText("compact", { exact: true })).toBeVisible();
    const h = (size: string) =>
      matrix.locator(`[data-size="${size}"]`).first().locator(".cn-button-size-default").first().evaluate((el) => el.getBoundingClientRect().height);
    expect(await h("default")).toBe(36);
    expect(await h("compact")).toBe(28);
  });

  test("pieces without a size prop render no size matrix", async ({ page }) => {
    await page.goto("/c/badge");
    await expect(page.getByRole("heading", { level: 1, name: "Badge" })).toBeVisible();
    await openVariants(page);
    await expect(page.locator("#size-matrix")).toHaveCount(0);
  });

  test("page title contains the piece title", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page).toHaveTitle(/Button/);
  });

  test("install block sits directly under the header and above the tabs", async ({ page }) => {
    await page.goto("/c/button");
    const top = (loc: import("@playwright/test").Locator) => loc.evaluate((el) => el.getBoundingClientRect().top);
    const header = await top(page.getByRole("heading", { level: 1, name: "Button" }));
    const install = await top(page.getByText("npx shadcn@4.23.0 add @compfolio/button"));
    const tabs = await top(page.getByRole("tab", { name: "Playground" }));
    expect(header).toBeLessThan(install);
    expect(install).toBeLessThan(tabs);
    // Nothing between the header and the install block but the header's own row.
    const between = await page.evaluate(() => {
      const h = document.querySelector("main header")!;
      return h.nextElementSibling?.querySelector("code")?.textContent ?? "";
    });
    expect(between).toContain("add @compfolio/button");
  });

  test("agent rules contain no h2 (headings are demoted)", async ({ page }) => {
    await page.goto("/c/button#rules");
    await expect(page.locator("#agent-rules h2")).toHaveCount(1); // only the section's own heading
    await expect(page.locator("#agent-rules div h2")).toHaveCount(0);
  });

  test("every example shows an a11y badge", async ({ page }) => {
    await page.goto("/c/button");
    await openVariants(page);
    const sections = page.locator("section[data-example]");
    for (const s of await sections.all()) {
      await expect(s.locator("[data-a11y-badge]")).toHaveText(/^a11y (✓|\d+)$/);
    }
  });

  test("a flagged fixture shows a count and lists the rule id", async ({ page }) => {
    await page.goto("/a11y-fixture");
    const badge = page.locator("[data-a11y-badge]").first();
    await expect(badge).toHaveText(/^a11y [1-9]\d*$/);
    await badge.click();
    await expect(page.getByRole("dialog").getByText("image-alt")).toBeVisible();
  });

  test("toggling a render condition re-runs axe and ends with the same count", async ({ page }) => {
    await page.goto("/a11y-fixture");
    const badge = page.locator("[data-a11y-badge]").first();
    await expect(badge).toHaveText("a11y 1");
    await page.locator('section[data-example="Broken"]').getByRole("button", { name: "Light + dark" }).click();
    await expect(badge).toHaveAttribute("data-state", "running");
    await expect(badge).toHaveText("a11y 1");
    await page.locator('[data-theme-option="dark"]').click();
    await expect(badge).toHaveAttribute("data-state", "running");
    await expect(badge).toHaveText("a11y 1");
  });

  test("a rejected axe run shows a11y ? with the error, not a pass", async ({ page }) => {
    await page.addInitScript(() => ((globalThis as { __a11yTest?: object }).__a11yTest = { error: true }));
    await page.goto("/a11y-fixture");
    const badge = page.locator("[data-a11y-badge]").first();
    await expect(badge).toHaveText("a11y ?");
    await badge.click();
    await expect(page.getByRole("dialog").getByText("forced axe failure")).toBeVisible();
  });

  test("changing the viewport width or the shell size re-runs the badge", async ({ page }) => {
    await page.goto("/a11y-fixture");
    const sec = page.locator('section[data-example="Broken"]');
    const badge = sec.locator("[data-a11y-badge]");
    await expect(badge).toHaveText("a11y 1");
    await sec.getByRole("button", { name: "Mobile" }).click();
    await expect(badge).toHaveAttribute("data-state", "running");
    await expect(badge).toHaveText("a11y 1");
    await page.locator('[data-size-option="compact"]').click();
    await expect(badge).toHaveAttribute("data-state", "running");
    await expect(badge).toHaveText("a11y 1");
  });

  test("a timed-out run shows a11y ? and the next badge still completes", async ({ page }) => {
    await page.addInitScript(() => ((globalThis as { __a11yTest?: object }).__a11yTest = { delayMs: 1500, timeoutMs: 300 }));
    await page.goto("/a11y-fixture");
    await expect(page.locator('section[data-example="Broken"] [data-a11y-badge]')).toHaveText("a11y ?");
    await page.locator('section[data-example="Broken"] [data-a11y-badge]').click();
    await expect(page.getByRole("dialog").getByText(/did not finish/)).toBeVisible();
    await expect(page.locator('section[data-example="Clean"] [data-a11y-badge]')).toHaveText("a11y ✓");
  });
});

test.describe("props playground and API table", () => {
  test("picking outline in the Variant select restyles the playground button", async ({ page }) => {
    await page.goto("/c/button");
    const preview = page.locator("#playground-preview [data-slot='button']");
    await expect(preview).toBeVisible();
    await expect(preview).toHaveClass(/cn-button-variant-default/);
    await page.getByRole("combobox", { name: "variant" }).click();
    await page.getByRole("option", { name: "outline" }).click();
    await expect(preview).toHaveClass(/cn-button-variant-outline/);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(preview).toHaveClass(/cn-button-variant-default/);
  });

  test("controls live in the right panel and the API table lists variant", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page.locator('aside[aria-label="Page controls"] [data-playground-controls]')).toBeVisible();
    await openTab(page, "API");
    const api = page.locator("#api-table");
    await expect(api.locator('[data-prop="variant"]')).toBeVisible();
    await expect(api.getByText("+ all Base UI Button props")).toBeVisible();
  });

  test("/c/direction has no Playground and no API table", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/c/direction");
    await expect(page.getByRole("heading", { level: 1, name: "Direction" })).toBeVisible();
    await expect(page.locator("#playground-preview")).toHaveCount(0);
    await expect(page.locator("#api-table")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("loading /c/button#api stays at the top with the tab list visible", async ({ page }) => {
    await page.goto("/c/button#api");
    await expect(page.locator("#api-table")).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Piece" })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("a void-element piece (input) plays without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/c/input#api");
    await expect(page.locator("#api-table")).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("right panel: Styler and Controls", () => {
  const aside = "aside[aria-label='Page controls']";

  test("/c/button shows Styler and Controls tabs with Controls selected, and the controls drive the preview", async ({ page }) => {
    await page.goto("/c/button");
    const tabs = page.locator(aside).getByRole("tab");
    await expect(tabs).toHaveText(["Styler", "Controls"]);
    await expect(page.locator(aside).getByRole("tab", { name: "Controls" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(`${aside} [data-playground-controls]`)).toBeVisible();
    await expect(page.getByRole("combobox", { name: "variant" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "size" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy tokens" })).toBeHidden();

    const preview = page.locator("#playground-preview [data-slot='button']");
    await page.getByRole("combobox", { name: "variant" }).click();
    await page.getByRole("option", { name: "outline" }).click();
    await expect(preview).toHaveClass(/cn-button-variant-outline/);

    await page.locator(aside).getByRole("tab", { name: "Styler" }).click();
    await expect(page.getByRole("textbox", { name: "Brand colour hex" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Radius" })).toBeVisible();
    await expect(page.locator(aside).locator("[data-size-option='compact']")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy tokens" })).toBeVisible();
    await expect(page.locator(`${aside} [data-playground-controls]`)).toBeHidden();
  });

  for (const path of ["/", "/c/use-mobile"]) {
    test(`${path} has no tab list; the Styler shows directly`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator(aside).getByRole("tab")).toHaveCount(0);
      await expect(page.locator(aside).getByRole("tablist")).toHaveCount(0);
      await expect(page.getByRole("textbox", { name: "Brand colour hex" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Copy tokens" })).toBeVisible();
    });
  }

  test("Controls appears and disappears with client navigation, selected each time, with no console errors", async ({ page }) => {
    const bad: string[] = [];
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && bad.push(m.text()));
    page.on("pageerror", (e) => bad.push(e.message));
    await page.goto("/c/use-mobile");
    await expect(page.locator(aside).getByRole("tab")).toHaveCount(0);
    await page.locator('nav[aria-label="Sidebar"] a[href="/c/button"]').click();
    await expect(page.locator(aside).getByRole("tab", { name: "Controls" })).toHaveAttribute("aria-selected", "true");
    await page.locator(aside).getByRole("tab", { name: "Styler" }).click();
    await page.locator('nav[aria-label="Sidebar"] a[href="/c/use-mobile"]').click();
    await expect(page.locator(aside).getByRole("tab")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy tokens" })).toBeVisible();
    await page.locator('nav[aria-label="Sidebar"] a[href="/c/button"]').click();
    await expect(page.locator(aside).getByRole("tab", { name: "Controls" })).toHaveAttribute("aria-selected", "true");
    expect(bad).toEqual([]);
  });

  test("Controls is selected only when it appears; a chosen Styler survives moving between pieces, with no flash", async ({ page }) => {
    // Records every aria-selected state of the Controls tab as it is painted into the DOM.
    await page.addInitScript(() => {
      const w = window as unknown as { __states: string[] };
      w.__states = [];
      new MutationObserver(() => {
        const t = [...document.querySelectorAll("aside [role=tab]")].find((e) => e.textContent === "Styler");
        if (t) w.__states.push(t.getAttribute("aria-selected") ?? "");
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
    });
    const tab = (name: string) => page.locator(aside).getByRole("tab", { name });
    await page.goto("/c/button");
    await expect(tab("Controls")).toHaveAttribute("aria-selected", "true");
    expect(await page.evaluate(() => (window as unknown as { __states: string[] }).__states)).not.toContain("true");
    await tab("Styler").click();
    await page.locator('nav[aria-label="Sidebar"] a[href="/c/card"]').click();
    await expect(page).toHaveURL(/\/c\/card$/);
    await expect(page.locator(`${aside} [data-playground-controls]`)).toHaveCount(1);
    await expect(tab("Styler")).toHaveAttribute("aria-selected", "true");
    await page.locator('nav[aria-label="Sidebar"] a[href="/"]').click();
    await expect(page.locator(aside).getByRole("tab")).toHaveCount(0);
    await page.locator('nav[aria-label="Sidebar"] a[href="/c/button"]').click();
    await expect(tab("Controls")).toHaveAttribute("aria-selected", "true");
    // After arriving back on a controls page the last painted Styler state is unselected.
    expect(await page.evaluate(() => (window as unknown as { __states: string[] }).__states.slice(-1)[0])).toBe("false");
  });

  test("at 375px the panel stacks under the page and the tabs fit", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/c/button");
    const main = await page.locator("main").first().boundingBox();
    const panel = await page.locator(aside).boundingBox();
    expect(panel!.y).toBeGreaterThanOrEqual(main!.y + main!.height - 1);
    const list = await page.locator(aside).getByRole("tablist").boundingBox();
    expect(list!.x + list!.width).toBeLessThanOrEqual(375);
  });
});

test.describe("make it yours", () => {
  // Compared lower-cased: the stylesheet pipeline may normalise the default's case (#6B97FF in source).
  const primary = async (page: import("@playwright/test").Page) =>
    (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--primary").trim())).toLowerCase();
  const setBrand = async (page: import("@playwright/test").Page, hex: string) => {
    // These pages have controls, so the Controls tab is selected on load; the Styler lives behind its tab.
    const styler = page.locator("aside[aria-label='Page controls']").getByRole("tab", { name: "Styler" });
    await styler.click();
    const input = page.getByRole("textbox", { name: "Brand colour hex" });
    await input.fill(hex);
    await input.blur();
  };

  test("a brand colour changes --primary, survives reload and navigation, and Reset restores it", async ({ page }) => {
    await page.goto("/c/button");
    await expect.poll(() => primary(page)).toBe("#6b97ff");
    await setBrand(page, "#1e40af");
    await expect.poll(() => primary(page)).toBe("#1e40af");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--primary-foreground").trim())).toBe("#ffffff");

    await page.reload();
    await expect.poll(() => primary(page)).toBe("#1e40af");

    await page.locator('nav[aria-label="Sidebar"] a[href="/c/card"]').click();
    await expect(page).toHaveURL(/\/c\/card$/);
    await expect.poll(() => primary(page)).toBe("#1e40af");

    const stylerTab = page.locator("aside[aria-label='Page controls']").getByRole("tab", { name: "Styler" });
    await stylerTab.click();
    await page.getByRole("button", { name: "Reset all" }).click();
    await expect.poll(() => primary(page)).toBe("#6b97ff");
    await page.reload();
    await expect.poll(() => primary(page)).toBe("#6b97ff");
  });

  test("saved overrides are applied before hydration (no flash)", async ({ page }) => {
    await page.goto("/c/button");
    await setBrand(page, "#1e40af");
    await page.locator('[data-theme-option="dark"]').click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    // Block the app's JS: only the inline script can have applied the saved state.
    await page.route("**/_next/static/**/*.js", (r) => r.abort());
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveClass(/dark/);
    expect(await primary(page)).toBe("#1e40af");
  });

  test("saved data from another version is ignored", async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("compfolio-overrides", JSON.stringify({ theme: "dark", brand: "#1e40af", radius: "1rem", size: "compact", vars: { "--primary": "#1e40af" } })),
    );
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/c/button");
    await expect.poll(() => primary(page)).toBe("#6b97ff");
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("picking a sans font changes the body font and survives a reload with the variable set before first paint", async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __fontAtDcl: string }).__fontAtDcl = document.documentElement.style.getPropertyValue("--font-sans");
      });
    });
    await page.goto("/c/card");
    const bodyFont = () => page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(await bodyFont()).not.toContain("Inter Variable");
    await page.locator("aside").getByRole("tab", { name: "Styler" }).click();
    await page.getByRole("combobox", { name: "Font", exact: true }).click();
    await page.getByRole("option", { name: "Inter", exact: true }).click();
    await expect.poll(bodyFont).toContain("Inter Variable");
    await page.reload({ waitUntil: "domcontentloaded" });
    expect(await page.evaluate(() => (window as unknown as { __fontAtDcl: string }).__fontAtDcl)).toContain("Inter Variable");
    await expect.poll(bodyFont).toContain("Inter Variable");
  });

  test("heading and mono fonts apply to titles and code, and Copy tokens includes them", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/c/card");
    await page.locator("aside").getByRole("tab", { name: "Styler" }).click();
    await page.getByRole("combobox", { name: "Heading font" }).click();
    await page.getByRole("option", { name: "Space Grotesk" }).click();
    await page.getByRole("combobox", { name: "Code font" }).click();
    await page.getByRole("option", { name: "JetBrains Mono" }).click();
    const fontOf = (sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily);
    await expect.poll(() => fontOf("[data-slot='card-title']")).toContain("Space Grotesk Variable");
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--font-mono"))).toContain("JetBrains Mono Variable");
    await page.locator("aside [data-slot='styler']").getByRole("button", { name: "Copy tokens" }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain('--font-heading: "Space Grotesk Variable"');
    expect(text).toContain('--font-mono: "JetBrains Mono Variable"');
  });

  test("saved v1 preferences are kept after the upgrade and applied before first paint", async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("__seeded")) {
        localStorage.setItem("__seeded", "1");
        localStorage.setItem(
          "compfolio-overrides",
          JSON.stringify({ v: 1, theme: "dark", brand: "#e11d48", radius: "0.5rem", size: "compact", vars: { "--primary": "#e11d48", "--ring": "#e11d48", "--primary-foreground": "#ffffff", "--radius": "0.5rem" } }),
        );
      }
      document.addEventListener("DOMContentLoaded", () => {
        const r = document.documentElement;
        (window as unknown as { __atDcl: unknown }).__atDcl = { primary: r.style.getPropertyValue("--primary"), dark: r.classList.contains("dark") };
      });
    });
    await page.goto("/c/button");
    expect(await page.evaluate(() => (window as unknown as { __atDcl: unknown }).__atDcl)).toEqual({ primary: "#e11d48", dark: true });
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("compfolio-overrides") ?? "null")))
      .toMatchObject({ v: 2, theme: "dark", brand: "#e11d48", radius: "0.5rem", size: "compact", fontSans: null, fontHeading: null, fontMono: null });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.locator("aside").getByRole("tab", { name: "Styler" }).click();
    await expect(page.getByRole("combobox", { name: "Radius" })).toContainText("0.5rem");
    await expect(page.locator('[data-size-option="compact"]')).toHaveAttribute("aria-pressed", "true");
  });

  test("radius 1rem changes a card's border radius", async ({ page }) => {
    await page.goto("/c/card");
    const card = page.locator("[data-slot='card']").first();
    await expect(card).toBeVisible();
    const radius = () => card.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    await expect.poll(radius).toBeGreaterThan(0); // the dev server can paint the card a moment before its stylesheet lands
    const before = await radius();
    const stylerTab = page.locator("aside[aria-label='Page controls']").getByRole("tab", { name: "Styler" });
    await stylerTab.click();
    await page.getByRole("combobox", { name: "Radius" }).click();
    await page.getByRole("option", { name: "1rem" }).click();
    await expect.poll(radius).toBeGreaterThan(before);
    await page.reload();
    await expect(card).toBeVisible();
    await expect.poll(radius).toBeGreaterThan(before);
  });

  test("size lives in the panel, theme in the top bar, and Copy tokens copies the changed tokens", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/c/button");
    const panel = page.locator("aside [data-slot='styler']");
    await page.locator("aside").getByRole("tab", { name: "Styler" }).click();
    await expect(panel.locator('[data-size-option="compact"]')).toBeVisible();
    // The theme control moved to the top bar and is no longer repeated in the panel.
    await expect(panel.locator("[data-theme-option]")).toHaveCount(0);
    await expect(page.locator("header [data-theme-option]")).toHaveCount(3);
    await setBrand(page, "#1e40af");
    await panel.getByRole("button", { name: "Copy tokens" }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toBe(":root {\n  --primary: #1e40af;\n  --ring: #1e40af;\n  --primary-foreground: #ffffff;\n}\n");
  });

  test("Copy install prompt includes the brand override", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/c/button");
    const panel = page.locator("aside [data-slot='styler']");
    await setBrand(page, "#1e40af");
    await panel.getByRole("button", { name: "Copy install prompt" }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain("--primary: #1e40af");
    expect(text).toContain("@compfolio/");
  });
});

test.describe("machine-readable outputs", () => {
  test("GET /c/button.md returns the markdown page", async ({ request }) => {
    const res = await request.get("/c/button.md");
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("# Button");
  });

  test("GET /llms.txt returns 200", async ({ request }) => {
    const res = await request.get("/llms.txt");
    expect(res.status()).toBe(200);
  });

  test("the button page links its markdown version", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page.getByRole("link", { name: "View as Markdown" })).toHaveAttribute("href", "/c/button.md");
  });
});

test.describe("rules page", () => {
  test("renders the layers, global, motion and lint sections, reachable from the sidebar", async ({ page }) => {
    await page.goto("/");
    await page.locator(`${sidebar} a[href="/rules"]`).click();
    await expect(page).toHaveURL(/\/rules$/);
    for (const name of ["How rules layer", "Global rules", "Motion", "Lint rules"]) {
      await expect(page.getByRole("heading", { name, exact: true, level: 2 })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Borders" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "compfolio/motion" }).first()).toBeVisible();
    const intro = page.locator("section[aria-labelledby=lint] p").first();
    await expect(intro.locator("code")).toHaveText("@compfolio/lint");
    await expect(intro).not.toContainText("`");
    await expect(page.getByRole("heading", { level: 1, name: "Rules" })).toHaveClass(/text-2xl/);
  });

  test("GET /rules.md returns the markdown page", async ({ request }) => {
    const res = await request.get("/rules.md");
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("## Lint rules");
  });
});

test.describe("piece tabs: Playground, API, Rules", () => {
  const tabs = (page: import("@playwright/test").Page) => page.getByRole("tablist", { name: "Piece" });
  const aside = "aside[aria-label='Page controls']";
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("/c/button shows Playground, API and Rules with Playground selected", async ({ page }) => {
    await page.goto("/c/button");
    await expect(tabs(page).getByRole("tab")).toHaveText(["Playground", "API", "Rules"]);
    await expect(page.getByRole("tab", { name: "Playground" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#playground-preview")).toBeVisible();
    await expect(page.locator("#api-table")).toBeHidden();
    await expect(page.locator("#agent-rules")).toBeHidden();
  });

  test("/c/button#api opens API, survives a reload, and Back/Forward follow the tabs", async ({ page }) => {
    await page.goto("/c/button#api");
    await expect(page.getByRole("tab", { name: "API" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#api-table")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("tab", { name: "API" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#api-table")).toBeVisible();

    await openTab(page, "Rules");
    await expect(page).toHaveURL(/#rules$/);
    await expect(page.locator("#agent-rules")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("tab", { name: "API" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#api-table")).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("tab", { name: "Rules" })).toHaveAttribute("aria-selected", "true");
  });

  test("an unknown hash falls back to Playground; an unavailable tab does too", async ({ page }) => {
    await page.goto("/c/button#nope");
    await expect(page.getByRole("tab", { name: "Playground" })).toHaveAttribute("aria-selected", "true");
    await page.goto("/c/direction#api");
    await expect(page.getByRole("tab", { name: "Playground" })).toHaveAttribute("aria-selected", "true");
  });

  test("every panel is in the server HTML: the API table and the rules text", async ({ request }) => {
    const html = await (await request.get("/c/button")).text();
    expect(html).toContain('data-prop="variant"');
    expect(html.replaceAll("<!-- -->", "")).toContain("+ all Base UI Button props");
    expect(html).toContain('id="agent-rules"');
    expect(html).toContain("Imported from shadcn/ui (Base UI) at");
  });

  test("pieces with less content show no empty tabs", async ({ page }) => {
    await page.goto("/c/use-mobile");
    await expect(tabs(page).getByRole("tab")).toHaveText(["Playground", "Rules"]);
    await page.goto("/c/direction");
    await expect(tabs(page).getByRole("tab")).toHaveText(["Playground", "Rules"]);
    await page.goto("/c/motion");
    await expect(tabs(page).getByRole("tab")).toHaveText(["Playground", "Rules"]);
  });

  test("Single shows the live playground; Variants shows the example blocks and the Controls tab goes away", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page.locator("#playground-preview [data-slot='button']")).toBeVisible();
    await expect(page.locator("section[data-example]").first()).toBeHidden();
    await expect(page.locator(`${aside} [data-playground-controls]`)).toBeVisible();
    await openVariants(page);
    await expect(page.locator("#playground-preview [data-slot='button']")).toBeHidden();
    await expect(page.locator("section[data-example]")).toHaveCount(pieces["button"].examples.length);
    await expect(page.getByRole("button", { name: "Copy tokens" })).toBeVisible();
    await expect(page.locator(aside).getByRole("tab")).toHaveCount(0);
    await page.getByRole("button", { name: "Single", exact: true }).click();
    await expect(page.locator("#playground-preview [data-slot='button']")).toBeVisible();
    await expect(page.locator(aside).getByRole("tab", { name: "Controls" })).toHaveAttribute("aria-selected", "true");
  });

  test("the playground keeps its values across Single, Variants and back", async ({ page }) => {
    await page.goto("/c/button");
    const preview = page.locator("#playground-preview [data-slot='button']");
    await page.getByRole("combobox", { name: "variant" }).click();
    await page.getByRole("option", { name: "outline" }).click();
    await expect(preview).toHaveClass(/cn-button-variant-outline/);
    await openVariants(page);
    await page.getByRole("button", { name: "Single", exact: true }).click();
    await expect(preview).toHaveClass(/cn-button-variant-outline/);
  });

  test("Code shows only the changed props and copies them", async ({ page }) => {
    await page.goto("/c/button");
    await page.getByRole("combobox", { name: "variant" }).click();
    await page.getByRole("option", { name: "outline" }).click();
    const code = page.getByRole("button", { name: "Code", exact: true });
    await expect(async () => {
      await code.click();
      await expect(code).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    }).toPass();
    await expect(page.locator("[data-code-view] pre code")).toHaveText('<Button variant="outline" />');
    await page.locator("[data-code-view]").getByRole("button", { name: "Copy" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('<Button variant="outline" />');
  });

  test("a piece without a playground shows its first example in Single, and Code is that example", async ({ page }) => {
    await page.goto("/c/direction");
    const first = pieces["direction"].examples[0];
    await expect(page.locator("#playground-preview")).toHaveCount(0);
    await expect(page.locator("[data-single]")).toBeVisible();
    const code = page.getByRole("button", { name: "Code", exact: true });
    await expect(async () => {
      await code.click();
      await expect(code).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    }).toPass();
    await expect(page.locator("[data-code-view] pre code")).toHaveText(first.code);
  });

  test("in Variants the first example's ids are unique, and a label activates the visible checkbox", async ({ page }) => {
    await page.goto("/c/checkbox");
    await openVariants(page);
    const dupes = await page.evaluate(() => {
      const seen = new Map<string, number>();
      for (const el of document.querySelectorAll("[id]")) seen.set(el.id, (seen.get(el.id) ?? 0) + 1);
      return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(dupes).toEqual([]);
    const label = page.locator("section[data-example]").first().getByText(/Accept terms/).first();
    const box = page.locator("section[data-example]").first().getByRole("checkbox").first();
    await expect(box).not.toBeChecked();
    await label.click();
    await expect(box).toBeChecked();
  });

  test("a #api deep link never paints the Playground panel or the Controls tab on the way to API", async ({ page }) => {
    // Records, every frame from the first one, which piece panels take up space and whether Controls content exists.
    await page.addInitScript(() => {
      const w = window as unknown as { __frames: string[] };
      w.__frames = [];
      const tick = () => {
        const visible = [...document.querySelectorAll<HTMLElement>("[data-piece-panel]")]
          .filter((el) => el.getClientRects().length > 0)
          .map((el) => el.dataset.piecePanel);
        const controls = document.querySelector("[data-playground-controls]") ? "+controls" : "";
        const frame = visible.join(",") + controls;
        // Frames with no visible panel count too (a blank panel area), once the panels exist in the document.
        if (document.querySelector("[data-piece-panel]") && w.__frames.at(-1) !== frame) w.__frames.push(frame);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto("/c/button#api");
    await expect(page.getByRole("tab", { name: "API" })).toHaveAttribute("aria-selected", "true");
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => (window as unknown as { __frames: string[] }).__frames)).toEqual(["api"]);
    await expect(page.locator("aside[aria-label='Page controls']").getByRole("tab")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset.tab)).toBeUndefined();
    await openTab(page, "Playground");
    await expect(page.locator("#playground-preview")).toBeVisible();
  });

  test("/c/direction#api keeps its Playground (no panel is blanked)", async ({ page }) => {
    await page.goto("/c/direction#api");
    await expect(page.locator("[data-single]")).toBeVisible();
  });

  test("keyboard: arrow keys move between the tabs", async ({ page }) => {
    await page.goto("/c/button");
    const playground = page.getByRole("tab", { name: "Playground" });
    await expect(async () => {
      await playground.focus();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("tab", { name: "API" })).toBeFocused({ timeout: 500 });
    }).toPass();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: "API" })).toHaveAttribute("aria-selected", "true");
  });

  test("View as Markdown sits in the header row", async ({ page }) => {
    await page.goto("/c/button");
    await expect(page.locator("main header").getByRole("link", { name: "View as Markdown" })).toHaveAttribute("href", "/c/button.md");
  });

  test("at 375px the tab list fits the viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/c/button");
    const box = await tabs(page).boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375)).toBe(true);
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`axe passes on /c/button in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/c/button");
      await expect(page.locator("#playground-preview [data-slot='button']")).toBeVisible();
      await page.addScriptTag({ path: createRequire(`${process.cwd()}/apps/docs/`).resolve("axe-core/axe.min.js") });
      const ids = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: (c: Document) => Promise<{ violations: { id: string }[] }> } }).axe;
        return (await axe.run(document)).violations.map((v) => v.id);
      });
      expect(ids).toEqual([]);
    });
  }

  test("no hydration warnings on a hashed deep link", async ({ page }) => {
    const bad: string[] = [];
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && bad.push(m.text()));
    page.on("pageerror", (e) => bad.push(e.message));
    await page.goto("/c/button#rules");
    await expect(page.locator("#agent-rules")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(bad).toEqual([]);
  });
});

test.describe("Inspect overlay", () => {
  const inspect = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Inspect", exact: true });
  const turnOn = async (page: import("@playwright/test").Page, path = "/c/button") => {
    await page.goto(path);
    await expect(async () => {
      await inspect(page).click();
      await expect(inspect(page)).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    }).toPass();
  };

  test("is off by default and on shows a labelled outline per slot", async ({ page }) => {
    await page.goto("/c/button");
    await expect(inspect(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("[data-inspect-slot]")).toHaveCount(0);
    await turnOn(page);
    await expect(page.getByRole("button", { name: "Inspect slot button" })).toBeVisible();
  });

  test("hovering a slot shows its hooks and token classes", async ({ page }) => {
    await turnOn(page);
    const panel = page.getByRole("region", { name: "Inspect details" });
    // Under load the first hover can land before the overlay has laid out; retry the hover.
    await expect(async () => {
      await page.locator("#playground-preview [data-slot='button']").hover();
      await expect(panel).toContainText("cn-button", { timeout: 1000 });
    }).toPass();
    await expect(panel).toContainText("h-(--control)");
  });

  test("Tab moves between slot labels and shows the focused slot", async ({ page }) => {
    await turnOn(page, "/c/tabs");
    const labels = page.locator("[data-inspect-slot]");
    await expect.poll(() => labels.count()).toBeGreaterThan(1);
    await labels.first().focus();
    const first = await labels.first().getAttribute("data-inspect-slot");
    const details = page.getByRole("region", { name: "Inspect details" });
    await expect(details).toContainText(`${first}`);
    await page.keyboard.press("Tab");
    const next = await page.locator("[data-inspect-slot]:focus").getAttribute("data-inspect-slot");
    expect(next).not.toBe(first);
    await expect(details).toContainText(`${next}`);
  });

  test("Tab from the toggle reaches the first slot label; Escape turns Inspect off and refocuses the toggle", async ({ page }) => {
    await turnOn(page, "/c/tabs");
    await expect.poll(() => page.locator("[data-inspect-slot]").count()).toBeGreaterThan(1);
    await inspect(page).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator("[data-inspect-slot]").first()).toBeFocused();
    await expect(page.locator("[data-inspect-live]")).not.toHaveText("");
    await page.keyboard.press("Escape");
    await expect(inspect(page)).toBeFocused();
    await expect(inspect(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("[data-inspect-slot]")).toHaveCount(0);
  });

  test("leaving Single switches Inspect off and the disabled toggle says why", async ({ page }) => {
    await turnOn(page);
    await openVariants(page);
    await expect(inspect(page)).toBeDisabled();
    await expect(inspect(page)).toHaveAttribute("title", "Inspect works in Single view");
    await page.getByRole("button", { name: "Single", exact: true }).click();
    await expect(inspect(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("[data-inspect-slot]")).toHaveCount(0);
  });

  test("turning it off removes every outline", async ({ page }) => {
    await turnOn(page);
    await inspect(page).click();
    await expect(inspect(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("[data-inspect-slot]")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Inspect details" })).toHaveCount(0);
  });

  test("axe passes with Inspect on", async ({ page }) => {
    await turnOn(page);
    await expect(page.getByRole("button", { name: "Inspect slot button" })).toBeVisible();
    await page.addScriptTag({ path: createRequire(`${process.cwd()}/apps/docs/`).resolve("axe-core/axe.min.js") });
    const ids = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run: (c: Document) => Promise<{ violations: { id: string }[] }> } }).axe;
      return (await axe.run(document)).violations.map((v) => v.id);
    });
    expect(ids).toEqual([]);
  });
});

test.describe("Styler: fluid hover switch", () => {
  const highlight = '[data-slot="fluid-hover-highlight"]';

  async function openStyler(page: import("@playwright/test").Page) {
    await page.goto("/c/fluid-hover");
    await openVariants(page);
    return page.getByRole("switch", { name: "Fluid hover" });
  }

  test("off hides the highlight, survives a reload with the attribute pre-paint, and on restores it", async ({ page }) => {
    const sw = await openStyler(page);
    await expect(sw).toBeChecked();
    const list = page.locator('[data-example="VerticalList"]');
    const item = list.getByRole("button", { name: "Billing" });

    await item.hover();
    await expect(list.locator(highlight)).toBeVisible();

    await sw.click();
    await expect(sw).not.toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-fluid-hover", "off");
    await item.hover();
    await expect(list.locator(highlight)).toBeHidden();
    // Items keep a plain hover style of their own when fluid hover is off.
    await expect(item).toHaveCSS("background-color", /^(?!rgba\(0, 0, 0, 0\)|transparent)/);

    // The attribute is present at DOMContentLoaded, before hydration.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __fh: string | null }).__fh = document.documentElement.getAttribute("data-fluid-hover");
      });
    });
    await page.reload();
    expect(await page.evaluate(() => (window as unknown as { __fh: string | null }).__fh)).toBe("off");
    await expect(page.getByRole("switch", { name: "Fluid hover" })).not.toBeChecked();

    await page.getByRole("switch", { name: "Fluid hover" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-fluid-hover", "off");
    await openVariants(page);
    await page.locator('[data-example="VerticalList"]').getByRole("button", { name: "Billing" }).hover();
    await expect(page.locator('[data-example="VerticalList"]').locator(highlight)).toBeVisible();
  });
});
