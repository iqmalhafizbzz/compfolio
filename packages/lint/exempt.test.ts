import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compfolioConfig, consumerConfig } from "./index";
import { EXEMPTABLE_RULES, TWINS } from "./exempt";

let root: string;
const CARD = `import { Card } from "@/ui/card/card";\nexport const A = () => <Card className="border" />;\n`;
const MOTION = `export const A = () => <m.div transition={{ duration: 0.2 }} />;\n`;

function meta(name: string, status: string, lintExempt: unknown[] = []) {
  return JSON.stringify({
    name, layer: "ui", status, description: "fixture", deps: [], registryDeps: [],
    upstream: null, files: [], lintExempt, figmaUrl: null, codeConnect: null,
  });
}
function write(rel: string, text: string) {
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), text);
}
const eslintFor = () => new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: compfolioConfig(root) });
async function ids(file: string, code: string) {
  const [res] = await eslintFor().lintText(code, { filePath: join(root, file) });
  return res.messages.map((m) => m.ruleId);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "compfolio-exempt-"));
  write("apps/docs/app/globals.css", `@import "tailwindcss";\n`);
  symlinkSync(fileURLToPath(new URL("./node_modules", import.meta.url)), join(root, "node_modules"));
  write("ui/mine/meta.json", meta("mine", "personalised", [{ file: "a.tsx", rule: "compfolio/motion", reason: "third-party motion" }]));
  write("ui/mine/a.tsx", MOTION);
  write("ui/mine/b.tsx", MOTION);
  write("ui/plain/meta.json", meta("plain", "personalised"));
  write("ui/stocky/meta.json", meta("stocky", "stock"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("compfolio/card-border in the shared config", () => {
  it("errors in a personalised piece", async () => {
    const [res] = await eslintFor().lintText(CARD, { filePath: join(root, "ui/plain/c.tsx") });
    const m = res.messages.find((x) => x.ruleId === "compfolio/card-border")!;
    expect(m.severity).toBe(2);
    expect(m.message).toContain("Card already has its edge (§6.6)");
  });
  it("warns in a stock piece", async () => {
    const [res] = await eslintFor().lintText(CARD, { filePath: join(root, "ui/stocky/c.tsx") });
    expect(res.messages.find((x) => x.ruleId === "compfolio/card-border")?.severity).toBe(1);
  });
  it("is part of the consumer config", async () => {
    const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: consumerConfig({ cwd: root, entryPoint: "apps/docs/app/globals.css" }) });
    const [res] = await eslint.lintText(CARD, { filePath: join(root, "src/c.tsx") });
    expect(res.messages.some((x) => x.ruleId === "compfolio/card-border" && x.severity === 2)).toBe(true);
  });
});

describe("lintExempt", () => {
  it("turns exactly that rule off for exactly that file", async () => {
    expect(await ids("ui/mine/a.tsx", MOTION)).not.toContain("compfolio/motion");
    expect(await ids("ui/mine/b.tsx", MOTION)).toContain("compfolio/motion"); // another file of the same piece
    expect(await ids("ui/mine/a.tsx", CARD)).toContain("compfolio/card-border"); // another rule in the same file
  });
  it("names the fix for a rule it does not know", () => {
    write("ui/bad/meta.json", meta("bad", "personalised", [{ file: "a.tsx", rule: "compfolio/nope", reason: "x" }]));
    write("ui/bad/a.tsx", "export {};\n");
    expect(() => compfolioConfig(root)).toThrow(/ui\/bad.*compfolio\/nope.*not a known rule/s);
    rmSync(join(root, "ui/bad"), { recursive: true });
  });
  it("exempts a file with glob characters exactly", async () => {
    write("ui/glob/meta.json", meta("glob", "personalised", [{ file: "[id].tsx", rule: "compfolio/motion", reason: "x" }]));
    write("ui/glob/[id].tsx", MOTION);
    write("ui/glob/i.tsx", MOTION);
    expect(await ids("ui/glob/[id].tsx", MOTION)).not.toContain("compfolio/motion");
    expect(await ids("ui/glob/i.tsx", MOTION)).toContain("compfolio/motion");
  });
  it.each([["/etc/passwd"], ["../mine/a.tsx"], ["sub/../a.tsx"]])("rejects the path %s", (file) => {
    write("ui/bad/meta.json", meta("bad", "personalised", [{ file, rule: "compfolio/motion", reason: "x" }]));
    expect(() => compfolioConfig(root)).toThrow(/ui\/bad.*inside the piece/s);
    rmSync(join(root, "ui/bad"), { recursive: true });
  });
  it("rejects a directory", () => {
    write("ui/bad/meta.json", meta("bad", "personalised", [{ file: "sub", rule: "compfolio/motion", reason: "x" }]));
    write("ui/bad/sub/x.tsx", "export {};\n");
    expect(() => compfolioConfig(root)).toThrow(/is not a file/);
    rmSync(join(root, "ui/bad"), { recursive: true });
  });
  it("names the fix for a file that is not in the piece", () => {
    write("ui/bad/meta.json", meta("bad", "personalised", [{ file: "gone.tsx", rule: "compfolio/motion", reason: "x" }]));
    expect(() => compfolioConfig(root)).toThrow(/ui\/bad.*gone\.tsx.*is not a file/s);
    rmSync(join(root, "ui/bad"), { recursive: true });
  });
});

// Base rules (js, typescript-eslint, jsx-a11y, react-hooks, boundaries) are intentionally not exemptable: they are not Compfolio's own rules.
const NOT_EXEMPTABLE = (id: string) => !/^(?:compfolio|better-tailwindcss(?:-examples)?)\//.test(id);
describe("drift guard", () => {
  it("every Compfolio rule the config sets is exemptable, and every examples twin has a TWINS entry", () => {
    const ids = new Set<string>();
    for (const c of compfolioConfig(root)) for (const id of Object.keys(c.rules ?? {})) ids.add(id);
    const own = [...ids].filter((id) => !NOT_EXEMPTABLE(id));
    const twins = own.filter((id) => id.startsWith("better-tailwindcss-examples/"));
    const direct = own.filter((id) => !twins.includes(id));
    expect(direct.filter((id) => !EXEMPTABLE_RULES.includes(id))).toEqual([]);
    expect(twins.filter((id) => !Object.values(TWINS).includes(id))).toEqual([]);
  });
});
