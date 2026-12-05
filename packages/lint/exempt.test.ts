import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compfolioConfig, consumerConfig } from "./index";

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
  it("names the fix for a file that is not in the piece", () => {
    write("ui/bad/meta.json", meta("bad", "personalised", [{ file: "gone.tsx", rule: "compfolio/motion", reason: "x" }]));
    expect(() => compfolioConfig(root)).toThrow(/ui\/bad.*gone\.tsx.*does not exist/s);
    rmSync(join(root, "ui/bad"), { recursive: true });
  });
});
