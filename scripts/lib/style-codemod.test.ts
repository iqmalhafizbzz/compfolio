import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTROL_HOOKS, ROW_HOOKS, buildStyleCss, mapSizeUtilities, unwrapStyle } from "./style-codemod";

const hooks = { ...CONTROL_HOOKS, ...ROW_HOOKS };
const map = (css: string) => mapSizeUtilities(css, hooks);

describe("unwrapStyle", () => {
  it("removes the .style-vega wrapper and style-<name>: variants", () => {
    expect(unwrapStyle(".style-vega { .cn-x { @apply style-lyra:rounded-none h-9; } }")).toBe(".cn-x { @apply h-9; }");
  });

  it("de-indents a multi-line wrapper", () => {
    const out = unwrapStyle(".style-vega {\n  /* MARK */\n  .cn-a {\n    @apply p-1;\n  }\n}\n");
    expect(out).toBe("/* MARK */\n.cn-a {\n  @apply p-1;\n}\n");
  });
});

describe("mapSizeUtilities", () => {
  it("maps control height, gap, px and svg size onto size tokens", () => {
    const src = ".cn-button-size-default { @apply h-9 gap-1.5 px-2.5 [&_svg:not([class*='size-'])]:size-4; }";
    const { css, unmapped } = map(src);
    expect(css).toBe(
      ".cn-button-size-default { @apply h-(--control) gap-(--gap) px-(--px) [&_svg:not([class*='size-'])]:size-(--icon); }",
    );
    expect(unmapped).toEqual([]);
  });

  it("maps a box size-9 to the control token", () => {
    expect(map(".cn-button-size-icon { @apply size-9; }").css).toBe(".cn-button-size-icon { @apply size-(--control); }");
  });

  it("maps row padding and text size", () => {
    const { css, unmapped } = map(".cn-dropdown-menu-item { @apply px-2 py-1.5 text-sm; }");
    expect(css).toBe(
      ".cn-dropdown-menu-item { @apply px-(--item-px) py-[calc((var(--control)-var(--lh-body))/2)] text-(length:--fs-body) leading-(--lh-body); }",
    );
    expect(unmapped).toEqual([]);
  });

  it("keeps variants on mapped utilities", () => {
    expect(map(".cn-input { @apply md:text-sm group-data-horizontal/tabs:h-9; }").css).toBe(
      ".cn-input { @apply md:text-(length:--fs-body) md:leading-(--lh-body) group-data-horizontal/tabs:h-(--control); }",
    );
  });

  it("leaves unlisted hooks untouched and unreported", () => {
    const src = ".cn-card { @apply p-6; }";
    expect(map(src)).toEqual({ css: src, unmapped: [] });
  });

  it("reports sizing utilities it cannot map in a listed hook", () => {
    const { css, unmapped } = map(".cn-input { @apply h-[37px] w-full file:h-7 rounded-md bg-transparent; }");
    expect(unmapped).toEqual([
      { hook: "cn-input", utility: "h-[37px]" },
      { hook: "cn-input", utility: "w-full" },
      { hook: "cn-input", utility: "file:h-7" },
    ]);
    expect(css).toContain("h-[37px] w-full file:h-7 rounded-md bg-transparent");
  });
});

describe("buildStyleCss", () => {
  const vega = readFileSync(new URL("../fixtures/style-vega.css", import.meta.url), "utf8");
  const { css, report } = buildStyleCss(vega);

  it("has no wrapper, no style-<name>: variants", () => {
    expect(css).not.toContain(".style-vega");
    expect(css).not.toMatch(/\bstyle-[a-z]+:/);
  });

  it("introduces no hex or oklch colour literals outside comments", () => {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).not.toMatch(/oklch\(\s*[\d.]/);
  });

  it("maps the control and row hooks onto size tokens", () => {
    expect(css).toMatch(/\.cn-button-size-default \{\s*@apply h-\(--control\)/);
    expect(css).toMatch(/\.cn-dropdown-menu-item \{[^}]*px-\(--item-px\)/);
  });

  it("lists mapped and Phase 4 hooks in the report", () => {
    expect(report).toContain("# style.css report");
    expect(report).toContain("cn-button-size-default");
  });
});

describe("committed style.css", () => {
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
  const generated = buildStyleCss(read("../fixtures/style-vega.css"));

  it("equals what the generator produces from the pinned Vega fixture", () => {
    expect(read("../../system/tokens/style.css")).toBe(generated.css);
    expect(read("../../system/tokens/style-report.md")).toBe(generated.report);
  });
});
