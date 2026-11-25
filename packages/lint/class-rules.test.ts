import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compfolioConfig } from "./index";

let root: string;
let eslint: ESLint;

function meta(name: string, status: string) {
  return JSON.stringify({
    name, layer: "ui", status, description: "fixture", deps: [], registryDeps: [],
    upstream: null, files: [], lintExempt: [], figmaUrl: null, codeConnect: null,
  });
}
function write(rel: string, text: string) {
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), text);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "compfolio-classes-"));
  write("ui/mine/meta.json", meta("mine", "personalised"));
  write("ui/stocky/meta.json", meta("stocky", "stock"));
  write("system/utils/meta.json", meta("utils", "personalised"));
  write("composites/y/meta.json", meta("y", "personalised"));
  write("system/surfaces/meta.json", meta("surfaces", "personalised"));
  write("apps/docs/app/globals.css", `@import "tailwindcss";\n`);
  // the plugin resolves `tailwindcss` from the entry stylesheet's folder, so give the fixture the lint package's modules
  symlinkSync(fileURLToPath(new URL("./node_modules", import.meta.url)), join(root, "node_modules"));
  eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: compfolioConfig(root) });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const FILES = {
  ui: "ui/mine/a.tsx",
  stock: "ui/stocky/a.tsx",
  composite: "composites/y/a.tsx",
  system: "system/utils/a.tsx",
  docs: "apps/docs/app/a.tsx",
  surfaces: "system/surfaces/a.tsx",
  uiExample: "ui/mine/a.examples.tsx",
  stockExample: "ui/stocky/a.examples.tsx",
  compositeExample: "composites/y/a.examples.tsx",
  systemExample: "system/utils/a.examples.tsx",
} as const;

async function restricted(kind: keyof typeof FILES, className: string) {
  const code = `export const A = () => <div className="${className}" />;\n`;
  const [res] = await eslint.lintText(code, { filePath: join(root, FILES[kind]) });
  return res.messages.filter((m) => m.ruleId?.endsWith("/no-restricted-classes"));
}

// [className, file kind, expected severity (0 = clean), text the message must mention]
const table: [string, keyof typeof FILES, 0 | 1 | 2, string?][] = [
  ["h-9", "ui", 2, "h-(--control)"],
  ["h-9", "composite", 2, "h-(--control)"],
  ["h-9", "stock", 1, "h-(--control)"],
  ["h-9", "docs", 0],
  ["hover:h-10", "ui", 2, "h-(--control)"],
  ["size-4", "ui", 2, "size-(--icon)"],
  ["px-3", "ui", 2, "px-(--px)"],
  ["py-2", "ui", 2, "h-(--control)"],
  ["gap-1.5", "ui", 2, "gap-(--gap)"],
  ["h-(--control)", "ui", 0],
  ["px-(--px) gap-(--gap) size-(--icon)", "ui", 0],
  ["py-[calc((var(--control)-var(--lh-body))/2)]", "ui", 0],
  ["cn-button-size-default", "ui", 0],
  ["px-0 gap-0 h-0", "ui", 0],
  ["text-(length:--fs-body) leading-(--lh-body)", "ui", 0],
  ["text-sm", "ui", 2, "typeClass()"],
  ["text-2xl", "ui", 2, "text-(length:--fs-<role>)"],
  ["text-foreground/60", "ui", 2, "muted-foreground"],
  ["text-muted-foreground/70", "composite", 2, "muted-foreground"],
  ["text-muted-foreground bg-primary ring-ring border-border border-input", "ui", 0],
  ["bg-surface-3", "ui", 2, "Elevated"],
  ["bg-surface-3", "composite", 0],
  ["bg-blue-500", "ui", 2, "semantic token"],
  ["text-white", "composite", 2, "semantic token"],
  ["border-red-500/50", "system", 2, "semantic token"],
  ["text-[13px]", "ui", 2, "named token"],
  ["w-[--x] w-[var(--x)] data-[state=open]:bg-primary has-[>svg]:px-(--px)", "ui", 0],
  ["data-[disabled]:opacity-50 aria-invalid:border-destructive group-hover:text-foreground", "ui", 0],
  ["focus-visible:ring-2", "ui", 2, "ring"],
  ["focus-visible:ring-[3px]", "ui", 2, "ring"],
  ["ring-1 ring-border", "ui", 0],
  ["text-sm/6", "ui", 2, "typeClass()"],
  ["text-xl/[1.2]", "ui", 2, "typeClass()"],
  ["h-9!", "ui", 2, "h-(--control)"],
  ["text-sm!", "ui", 2, "typeClass()"],
  ["hover:px-3!", "ui", 2, "px-(--px)"],
  ["text-foreground/[0.6]", "ui", 2, "muted-foreground"],
  ["bg-mauve-500", "ui", 2, "semantic token"],
  ["border-t-red-500", "ui", 2, "semantic token"],
  ["divide-gray-200", "ui", 2, "semantic token"],
  ["bg-blue-500!", "ui", 2, "semantic token"],
  ["text-(length:--fs-body)/6", "ui", 0],
  // side/axis variants of the size tokens
  ["pl-3", "ui", 2, "px-(--px)"],
  ["pr-2!", "ui", 2, "px-(--px)"],
  ["ps-4 pe-4", "ui", 2, "px-(--px)"],
  ["gap-x-2", "ui", 2, "gap-(--gap)"],
  ["gap-y-1.5", "composite", 2, "gap-(--gap)"],
  ["min-h-9", "ui", 2, "h-(--control)"],
  ["min-w-8", "ui", 2, "size-(--control)"],
  ["w-10", "ui", 2, "size-(--control)"],
  ["w-7", "stock", 1, "size-(--control)"],
  ["w-64 min-w-32 min-h-0 p-4 m-2 space-y-2 pl-0 gap-x-0 w-full w-(--control)", "ui", 0],
  // borders (spec §6.6, §7.3)
  ["border-primary", "ui", 2, "border-border"],
  ["border-b-muted-foreground", "ui", 2, "border-input"],
  ["hover:border-foreground/20", "composite", 2, "border-border"],
  ["border-destructive", "ui", 2, "border-border"],
  ["border-ring", "ui", 2, "border-border"],
  ["border border-border border-input border-transparent border-2 border-t border-b-0", "ui", 0],
  ["aria-invalid:border-destructive", "ui", 0],
  ["focus-visible:border-ring focus:border-ring focus-visible:border-foreground/40", "ui", 0],
  ["focus-visible:border-foreground/20", "ui", 2, "border-border"],
  ["border-primary", "stock", 1, "border-border"],
  // drop shadows
  ["shadow-md", "ui", 2, "<Elevated offset={"],
  ["hover:shadow-xs", "composite", 2, "<Elevated offset={"],
  ["shadow-2xl", "composite", 2, "<Elevated offset={"],
  ["shadow-md", "surfaces", 0],
  ["shadow-md", "stock", 1, "<Elevated"],
  // raw durations
  ["duration-150", "ui", 2, "duration-(--spring-fast-duration) ease-(--spring-fast-ease)"],
  ["transition-colors duration-300!", "composite", 2, "--spring-slow-*"],
  ["duration-0 duration-(--spring-fast-duration) ease-(--spring-fast-ease)", "ui", 0],
  // examples: scale rules warn, colour/surface/focus rules stay errors
  ["h-9 px-3 gap-2 size-4 text-sm shadow-md border-primary duration-150 text-[13px] pl-2 min-h-9", "uiExample", 1, "h-(--control)"],
  ["bg-blue-500", "uiExample", 2, "semantic token"],
  ["text-foreground/60", "uiExample", 2, "muted-foreground"],
  ["bg-surface-3", "uiExample", 2, "Elevated"],
  ["focus-visible:ring-2", "uiExample", 2, "ring"],
  ["bg-blue-500", "compositeExample", 2, "semantic token"],
  ["h-9", "compositeExample", 1, "h-(--control)"],
  ["h-9", "systemExample", 1, "h-(--control)"],
  ["h-9", "stockExample", 1, "h-(--control)"],
  ["bg-blue-500", "stockExample", 1, "semantic token"],
];

describe("classRules", () => {
  for (const [className, kind, severity, mention] of table) {
    it(`${className} in ${kind} -> ${severity === 0 ? "clean" : severity === 2 ? "error" : "warning"}`, async () => {
      const m = await restricted(kind, className);
      if (severity === 0) return expect(m).toEqual([]);
      expect(m.length).toBeGreaterThan(0);
      for (const x of m) expect(x.severity).toBe(severity);
      expect(m.map((x) => x.message).join("\n")).toContain(mention!);
    });
  }

  it("cn-* hook classes are not reported as unknown, and unknown classes warn", async () => {
    const [res] = await eslint.lintText(`export const A = () => <div className="cn-button-size-default not-a-real-class-xyz" />;\n`, {
      filePath: join(root, FILES.ui),
    });
    const unknown = res.messages.filter((m) => m.ruleId === "better-tailwindcss/no-unknown-classes");
    expect(unknown.map((m) => m.severity)).toEqual([1]);
    expect(unknown[0].message).toContain("not-a-real-class-xyz");
  });

  it("an example file reports each class once, at the right severity", async () => {
    const m = await restricted("uiExample", "h-9 bg-blue-500");
    expect(m.map((x) => x.severity).sort()).toEqual([1, 2]);
  });

  it("the message names the offending class", async () => {
    const [m] = await restricted("ui", "h-9");
    expect(m.message).toContain("`h-9`");
  });
});
