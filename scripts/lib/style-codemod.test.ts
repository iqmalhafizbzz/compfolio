import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTROL_HOOKS, ROW_HOOKS, TOUCH_FIELD_HOOKS, buildStyleCss, hookTokens, mapSizeUtilities, unwrapStyle } from "./style-codemod";

const hooks = { ...CONTROL_HOOKS, ...ROW_HOOKS };
const map = (css: string) => mapSizeUtilities(css, hooks);

/** Palette utilities Vega uses that stay literal on purpose. Anything else must fail the guard. */
export const ALLOWED_PALETTE_UTILITIES: Record<string, string> = {
  "bg-black/10": "overlay backdrops must dim in both themes; --overlay/--foreground invert in dark and no shadcn or Fluid token exists for a scrim",
  "bg-white": "slider thumb stays white in both themes; no shadcn or Fluid token exists for it",
};

const PALETTE = "black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const LITERALS: [string, RegExp][] = [
  ["hex", /#[0-9a-fA-F]{3,8}\b/],
  ["colour function with numeric args", /\b(?:rgba?|hsla?|lab|lch|oklab|oklch)\(\s*[-+.\d]/],
  ["color() with numeric args", /\bcolor\(\s*[a-z-]+\s+[-+.\d]/],
  ["palette utility", new RegExp(`(?<![\\w-])(?:bg|text|border|border-[xytblrse]|ring|ring-offset|inset-ring|inset-shadow|drop-shadow|text-shadow|outline|fill|stroke|shadow|from|via|to|divide|decoration|accent|caret|placeholder)-(?:${PALETTE})(?:-\\d+)?(?:/\\d+)?(?![\\w-])`)],
];
/** Colour literals in any form outside comments; relative colours built only from var(...) pass. */
export function colourLiterals(css: string): string[] {
  let code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  // Only a bare utility (no `variant:` prefix) is allowed: `dark:bg-white` or `md:bg-black/10` still count as literals.
  for (const allowed of Object.keys(ALLOWED_PALETTE_UTILITIES))
    code = code.replace(new RegExp(`(?<![\\w:-])${allowed.replace(/[/.]/g, "\\$&")}(?![\\w/-])`, "g"), "");
  const hits: string[] = [];
  for (const line of code.split("\n"))
    for (const [name, re] of LITERALS) if (re.test(line)) hits.push(`${name}: ${line.trim().slice(0, 120)}`);
  return hits;
}

describe("colour literal guard", () => {
  it("catches every literal form", () => {
    for (const bad of [
      "a { color: #fff; }",
      "a { color: rgb(0 0 0 / 10%); }",
      "a { color: rgba(0,0,0,.1); }",
      "a { color: hsl(10 20% 30%); }",
      "a { color: oklch(0.5 0.1 20); }",
      "a { color: lab(50 1 1); }",
      "a { color: color(srgb 1 0 0); }",
      "a { @apply bg-black/30; }",
      "a { @apply text-white; }",
      "a { @apply dark:hover:bg-red-500; }",
      "a { @apply border-neutral-200/50; }",
      "a { @apply bg-black/20; }",
      "a { @apply dark:bg-white/10; }",
      "a { @apply dark:bg-white; }",
      "a { @apply md:bg-black/10; }",
      "a { @apply hover:bg-white; }",
      "a { @apply border-t-white ring-offset-black inset-ring-white drop-shadow-red-500; }",
    ])
      expect(colourLiterals(bad), bad).not.toEqual([]);
  });

  it("allows relative colours built from var() and token utilities", () => {
    for (const ok of [
      "a { @apply bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] bg-foreground/10 text-primary-foreground; }",
      "a { color: color-mix(in oklab, var(--foreground) 12%, transparent); }",
      "a { @apply bg-(--color-neutral-950)/10 border-input ring-ring/50; }",
      "a { @apply bg-black/10 bg-white; }",
      "/* bg-black/10 #fff */ a { color: red; }",
    ])
      expect(colourLiterals(ok), ok).toEqual([]);
  });
});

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

  it("leaves zero values alone and does not report them", () => {
    const src = ".cn-input { @apply px-0 py-0 gap-0; }";
    expect(map(src)).toEqual({ css: src, unmapped: [] });
    const row = ".cn-select-item { @apply px-0 py-0 gap-0; }";
    expect(map(row)).toEqual({ css: row, unmapped: [] });
  });

  it("pins h-8 in a listed hook to unmapped (only h-9 is the control height)", () => {
    const { css, unmapped } = map(".cn-input { @apply h-8; }");
    expect(css).toBe(".cn-input { @apply h-8; }");
    expect(unmapped).toEqual([{ hook: "cn-input", utility: "h-8" }]);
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

  it("maps the kept heading marker onto the font-heading utility", () => {
    expect(css).toMatch(/\.cn-font-heading \{\s*@apply font-heading;\s*\}/);
  });

  it("has no wrapper, no style-<name>: variants", () => {
    expect(css).not.toContain(".style-vega");
    expect(css).not.toMatch(/\bstyle-[a-z]+:/);
  });

  it("introduces no colour literals or palette colour utilities outside comments", () => {
    expect(colourLiterals(css)).toEqual([]);
  });

  it("defines no theme colours: no @theme block, no --color-* declarations", () => {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(code).not.toMatch(/@theme/);
    expect(code).not.toMatch(/--color-[a-z-]+\s*:/);
    expect(code).not.toMatch(/sidebar-(foreground|accent|border|ring|primary)\s*:/);
  });

  it("lets the nearest theme class win for the dark variant", () => {
    expect(css).toContain("@custom-variant dark (&:is(.dark, .dark *):not(.dark .light, .dark .light *));");
  });

  it("maps the control and row hooks onto size tokens", () => {
    expect(css).toMatch(/\.cn-button-size-default \{\s*@apply h-\(--control\)/);
    expect(css).toMatch(/\.cn-dropdown-menu-item \{[^}]*px-\(--item-px\)/);
  });

  it("keeps editable fields at 16px on touch through a variant in each hook's own @apply", () => {
    expect(css).not.toContain("@media (pointer: coarse)");
    const tokens = hookTokens(css);
    for (const hook of TOUCH_FIELD_HOOKS) expect(tokens[hook], hook).toContain("pointer-coarse:text-[16px]");
    expect(TOUCH_FIELD_HOOKS).toEqual(expect.arrayContaining(["cn-input", "cn-textarea", "cn-native-select", "cn-input-group-input", "cn-input-otp-slot"]));
    expect(TOUCH_FIELD_HOOKS).not.toContain("cn-select-trigger");
    expect(report).toContain("pointer-coarse:text-[16px]");
  });

  it("folds the conditional card rule into the hook's @apply", () => {
    expect(css).not.toMatch(/^\.cn-[a-z0-9-]+:has\(/m);
    const tokens = hookTokens(css)["cn-card-content"];
    for (const u of ["flex", "flex-col", "gap-3"]) expect(tokens).toContain(`has-[>[data-slot=questionnaire-choices]]:${u}`);
  });

  it("lists mapped and Phase 4 hooks in the report", () => {
    expect(report).toContain("# style.css report");
    expect(report).toContain("cn-button-size-default");
  });

  it("counts only hooks that carry raw size utilities, and lists the accordion Radix item", () => {
    const m = report.match(/(\d+) hooks still carry raw size\/spacing utilities/);
    expect(m).not.toBeNull();
    const listed = report.split("\n").filter((l) => /^- `cn-[a-z0-9-]+`/.test(l)).length;
    expect(Number(m![1])).toBe(listed);
    expect(report).toMatch(/accordion[^\n]*(Radix|height variable)/i);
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

describe("per-piece hook CSS", () => {
  const vega = readFileSync(new URL("../fixtures/style-vega.css", import.meta.url), "utf8");
  const base = buildStyleCss(vega);
  const badge = (css: string) => css.match(/\.cn-badge \{[^}]*\}/)![0];

  it("with no piece CSS the output is byte-identical", () => {
    expect(buildStyleCss(vega, [])).toEqual(base);
  });

  it("replaces exactly one hook, in place, and leaves every other rule alone", () => {
    const out = buildStyleCss(vega, [{ source: "ui/badge/badge.css", css: "/* mine */\n.cn-badge {\n  @apply h-6 rounded-full;\n}\n" }]).css;
    expect(badge(out)).toBe(".cn-badge {\n  @apply h-6 rounded-full;\n}");
    expect(out.replace(badge(out), badge(base.css))).toBe(base.css);
  });

  it("names an unknown hook and its file", () => {
    expect(() => buildStyleCss(vega, [{ source: "ui/badge/badge.css", css: ".cn-nope { @apply h-6; }" }])).toThrow(/cn-nope.*ui\/badge\/badge\.css|ui\/badge\/badge\.css.*cn-nope/);
  });

  it("rejects anything but a bare single-class @apply rule", () => {
    for (const css of [".cn-badge:hover { @apply h-6; }", ".cn-badge { color: red; }", ".cn-badge { }", ".cn-badge { @apply h-6; & > a { @apply h-1; } }", ".foo { @apply h-6; }", ".cn-badge .x { @apply h-6; }"])
      expect(() => buildStyleCss(vega, [{ source: "ui/badge/badge.css", css }]), css).toThrow(/ui\/badge\/badge\.css/);
  });

  it("rejects a hook set by two sheets", () => {
    const sheet = { source: "a.css", css: ".cn-badge { @apply h-6; }" };
    expect(() => buildStyleCss(vega, [sheet, { ...sheet, source: "b.css" }])).toThrow(/cn-badge/);
  });

  it("splits declarations only outside brackets", () => {
    const out = buildStyleCss(vega, [{ source: "x.css", css: ".cn-badge { @apply bg-[url(a;b)] h-6; }" }]).css;
    expect(badge(out)).toBe(".cn-badge {\n  @apply bg-[url(a;b)] h-6;\n}");
  });

  it("passes a token-written rule on a size-mapped hook through verbatim, then still folds the touch variant", () => {
    const out = buildStyleCss(vega, [{ source: "x.css", css: ".cn-input { @apply h-(--control) px-(--px); }" }]).css;
    expect(out).toMatch(/\.cn-input \{\n {2}@apply h-\(--control\) px-\(--px\) pointer-coarse:text-\[16px\];\n\}/);
  });

  it("rejects raw sizes on a size-mapped hook, telling the author the token", () => {
    expect(() => buildStyleCss(vega, [{ source: "x.css", css: ".cn-input { @apply h-9 px-3; }" }])).toThrow(/h-9.*h-\(--control\)/);
    expect(() => buildStyleCss(vega, [{ source: "x.css", css: ".cn-input { @apply text-sm; }" }])).toThrow(/text-sm/);
  });
});
