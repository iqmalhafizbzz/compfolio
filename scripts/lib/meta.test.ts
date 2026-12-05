import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { listPieceDirs, readMeta } from "./meta";

const valid = {
  name: "button",
  layer: "ui",
  status: "stock",
  description: "A button",
  deps: ["@base-ui/react"],
  registryDeps: [],
  upstream: { source: "shadcn", version: "1.0.0", hash: "abc" },
  files: [{ path: "button.tsx", type: "registry:ui", target: "components/ui/button.tsx" }],
  lintExempt: [],
  figmaUrl: null,
  codeConnect: null,
};

function fixture(meta: unknown, rel = "ui/button") {
  const root = mkdtempSync(join(tmpdir(), "meta-"));
  const dir = join(root, rel);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "meta.json"), JSON.stringify(meta));
  return { root, dir };
}

describe("readMeta", () => {
  it("accepts a valid fixture", () => {
    const { dir } = fixture(valid);
    expect(readMeta(dir).name).toBe("button");
  });

  it("accepts lintExempt entries with file, rule and reason", () => {
    const entry = { file: "a.tsx", rule: "compfolio/motion", reason: "third-party motion" };
    const { dir } = fixture({ ...valid, lintExempt: [entry] });
    expect(readMeta(dir).lintExempt).toEqual([entry]);
  });

  it("rejects a lintExempt entry without a reason", () => {
    const { dir } = fixture({ ...valid, lintExempt: [{ file: "a.tsx", rule: "compfolio/motion", reason: " " }] });
    expect(() => readMeta(dir)).toThrow(/reason/);
  });

  it("accepts optional links and null upstream", () => {
    const { dir } = fixture({ ...valid, upstream: null, links: { docs: "https://x.y" } });
    expect(readMeta(dir).links).toEqual({ docs: "https://x.y" });
  });

  it("rejects an invalid status and names the folder", () => {
    const { dir } = fixture({ ...valid, status: "done" });
    expect(() => readMeta(dir)).toThrow(/ui[\\/]button/);
  });

  it("accepts optional categories (shadcn's registry-item field)", () => {
    const { dir } = fixture({ ...valid, layer: "composite", categories: ["forms"] }, "composites/button");
    expect(readMeta(dir).categories).toEqual(["forms"]);
    expect(readMeta(fixture(valid).dir).categories).toBeUndefined();
  });

  it("rejects categories that are not a list of strings", () => {
    const { dir } = fixture({ ...valid, categories: "forms" });
    expect(() => readMeta(dir)).toThrow(/categories/);
  });

  it("accepts shadcn's free-form meta with keywords, and keeps other meta fields", () => {
    const { dir } = fixture({ ...valid, meta: { keywords: ["pill", "tag", "view switcher"], extra: 1 } });
    expect(readMeta(dir).meta).toEqual({ keywords: ["pill", "tag", "view switcher"], extra: 1 });
    expect(readMeta(fixture(valid).dir).meta).toBeUndefined();
  });

  it.each([
    [["Pill"], /lowercase/],
    [[" pill"], /trimmed/],
    [[""], /empty/],
    [["pill", "pill"], /more than once/],
    ["pill", /keywords/],
  ])("rejects bad keywords %j", (keywords, message) => {
    const { dir } = fixture({ ...valid, meta: { keywords } });
    expect(() => readMeta(dir)).toThrow(message);
  });

  it("rejects missing files", () => {
    const { files: _f, ...rest } = valid;
    const { dir } = fixture(rest);
    expect(() => readMeta(dir)).toThrow(/files/);
  });
});

describe("listPieceDirs", () => {
  it("lists dirs under system, ui and composites that have a meta.json", () => {
    const { root } = fixture(valid, "ui/button");
    mkdirSync(join(root, "ui/nometa"), { recursive: true });
    mkdirSync(join(root, "system/motion"), { recursive: true });
    writeFileSync(join(root, "system/motion/meta.json"), "{}");
    expect(listPieceDirs(root).map((d) => d.slice(root.length + 1)).sort()).toEqual([
      "system/motion",
      "ui/button",
    ]);
  });
});
