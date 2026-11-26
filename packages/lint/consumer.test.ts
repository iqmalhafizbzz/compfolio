import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ESLint, type Linter } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { consumerConfig } from "./index";

const here = fileURLToPath(new URL(".", import.meta.url));
const ruleLevel = (entry: unknown) => (Array.isArray(entry) ? entry[0] : entry);
const allRules = (configs: Linter.Config[]) => Object.assign({}, ...configs.map((c) => c.rules ?? {})) as Linter.RulesRecord;
const settings = (configs: Linter.Config[]) => configs.find((c) => c.settings?.["better-tailwindcss"])!.settings!["better-tailwindcss"] as { cwd: string; entryPoint: string };

describe("consumerConfig", () => {
  const configs = consumerConfig({ cwd: "/app" });
  const rules = allRules(configs);

  it("carries the class rules, the motion rule and accessibility, all as errors", () => {
    expect(ruleLevel(rules["better-tailwindcss/no-restricted-classes"])).toBe("error");
    expect(ruleLevel(rules["better-tailwindcss/no-conflicting-classes"])).toBe("error");
    expect(ruleLevel(rules["compfolio/motion"])).toBe("error");
    expect(ruleLevel(rules["jsx-a11y/alt-text"])).toBe("error");
  });

  it("sets no rule below error (a rule is an error or switched off)", () => {
    expect(Object.entries(rules).filter(([, v]) => !["error", "off", 2, 0].includes(ruleLevel(v)))).toEqual([]);
  });

  it("has no layer rules and no piece status logic", () => {
    expect(Object.keys(rules).filter((r) => r.startsWith("boundaries/"))).toEqual([]);
    expect(configs.some((c) => c.plugins && "boundaries" in c.plugins)).toBe(false);
    expect(configs.some((c) => c.settings && Object.keys(c.settings).some((k) => k.startsWith("boundaries/")))).toBe(false);
    expect(configs.some((c) => c.ignores)).toBe(false);
  });

  it("reads shadcn's usual global CSS by default, relative to the project", () => {
    expect(settings(configs)).toEqual({ cwd: "/app", entryPoint: "/app/app/globals.css" });
  });

  it("takes the entry CSS as an option, relative or absolute", () => {
    expect(settings(consumerConfig({ cwd: "/app", entryPoint: "src/styles/global.css" })).entryPoint).toBe("/app/src/styles/global.css");
    expect(settings(consumerConfig({ cwd: "/app", entryPoint: "/elsewhere/g.css" })).entryPoint).toBe("/elsewhere/g.css");
  });

  it("applies to source files unless told otherwise", () => {
    expect(configs.every((c) => c.files?.toString().includes("tsx"))).toBe(true);
    expect(consumerConfig({ files: ["src/**"] }).every((c) => c.files?.toString() === "src/**")).toBe(true);
  });
});

describe("consumerConfig lints a project", () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(here, ".tmp-consumer-lint-")) // inside the package so `tailwindcss` resolves from its node_modules;
    writeFileSync(join(dir, "globals.css"), "@import \"tailwindcss\";\n");
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const run = async (extra: Linter.Config[], code: string) => {
    const eslint = new ESLint({ cwd: dir, overrideConfigFile: true, overrideConfig: [...consumerConfig({ cwd: dir, entryPoint: "globals.css" }), ...extra] });
    const [res] = await eslint.lintText(code, { filePath: join(dir, "card.tsx") });
    return res.messages;
  };
  const bad = `export const A = () => <div className="bg-red-500" />;\n`;

  it("reports a palette colour as an error, and a later entry turns it off", async () => {
    const m = await run([], bad);
    expect(m.filter((x) => x.ruleId === "better-tailwindcss/no-restricted-classes" && x.severity === 2)).toHaveLength(1);
    const off = await run([{ rules: { "better-tailwindcss/no-restricted-classes": "off" } }], bad);
    expect(off.filter((x) => x.ruleId === "better-tailwindcss/no-restricted-classes")).toHaveLength(0);
  });

  it("reports the motion rule and accessibility", async () => {
    const m = await run([], `export const A = () => <img src="a.png" className="transition-all" />;\n`);
    expect(m.map((x) => x.ruleId)).toEqual(expect.arrayContaining(["compfolio/motion", "jsx-a11y/alt-text"]));
  });
});
