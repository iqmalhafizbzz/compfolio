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
} as const;

async function restricted(kind: keyof typeof FILES, className: string) {
  const code = `export const A = () => <div className="${className}" />;\n`;
  const [res] = await eslint.lintText(code, { filePath: join(root, FILES[kind]) });
  return res.messages.filter((m) => m.ruleId === "better-tailwindcss/no-restricted-classes");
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

  it("the message names the offending class", async () => {
    const [m] = await restricted("ui", "h-9");
    expect(m.message).toContain("`h-9`");
  });
});
