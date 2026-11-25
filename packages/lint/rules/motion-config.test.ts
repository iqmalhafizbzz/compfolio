import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, expect, it } from "vitest";
import { compfolioConfig } from "../index";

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
  root = mkdtempSync(join(tmpdir(), "compfolio-motion-"));
  write("ui/mine/meta.json", meta("mine", "personalised"));
  write("ui/stocky/meta.json", meta("stocky", "stock"));
  write("apps/docs/app/globals.css", `@import "tailwindcss";\n`);
  symlinkSync(fileURLToPath(new URL("../node_modules", import.meta.url)), join(root, "node_modules"));
  eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: compfolioConfig(root) });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function motionMessages(file: string) {
  const code = `export const A = () => <m.div transition={{ duration: 0.2 }} />;\n`;
  const [res] = await eslint.lintText(code, { filePath: join(root, file) });
  return res.messages.filter((m) => m.ruleId === "compfolio/motion");
}

it("errors on a hand-written transition in a personalised piece", async () => {
  const [m] = await motionMessages("ui/mine/a.tsx");
  expect(m.severity).toBe(2);
  expect(m.message).toContain("spring.fast");
});
it("errors in the docs app", async () => {
  expect((await motionMessages("apps/docs/app/a.tsx"))[0].severity).toBe(2);
});
it("only warns in a stock piece", async () => {
  expect((await motionMessages("ui/stocky/a.tsx"))[0].severity).toBe(1);
});
