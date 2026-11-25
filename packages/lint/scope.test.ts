import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { matchesGlob } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lintScope } from "./scope";

let root: string;

function piece(group: string, name: string, status: string) {
  const dir = join(root, group, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "meta.json"),
    JSON.stringify({
      name,
      layer: group === "composites" ? "composite" : group,
      status,
      description: "fixture",
      deps: [],
      registryDeps: [],
      upstream: null,
      files: [],
      lintExempt: [],
      figmaUrl: null,
      codeConnect: null,
    }),
  );
  writeFileSync(join(dir, `${name}.tsx`), "export {};\n");
}

const hits = (globs: string[], file: string) => globs.some((g) => matchesGlob(file, g));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "compfolio-scope-"));
  piece("ui", "stocky", "stock");
  piece("ui", "mine", "personalised");
  piece("composites", "pricing", "personalised");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("lintScope", () => {
  it("puts files of stock pieces in `stock`", () => {
    const { stock, strict } = lintScope(root);
    expect(hits(stock, "ui/stocky/stocky.tsx")).toBe(true);
    expect(hits(strict, "ui/stocky/stocky.tsx")).toBe(false);
  });

  it("puts personalised pieces, composites and the docs app in `strict`", () => {
    const { stock, strict } = lintScope(root);
    for (const file of ["ui/mine/mine.tsx", "composites/pricing/pricing.tsx", "composites/new/x.tsx", "apps/docs/app/page.tsx"]) {
      expect(hits(strict, file), file).toBe(true);
      expect(hits(stock, file), file).toBe(false);
    }
  });

  it("flipping a piece to personalised moves it from stock to strict", () => {
    piece("ui", "stocky", "personalised");
    const { stock, strict } = lintScope(root);
    expect(hits(stock, "ui/stocky/stocky.tsx")).toBe(false);
    expect(hits(strict, "ui/stocky/stocky.tsx")).toBe(true);
  });

  it("lists generated and vendored paths as `ignored`", () => {
    const { ignored } = lintScope(root);
    for (const file of [
      "apps/docs/lib/generated/x.ts",
      "apps/docs/lib/examples-index.ts",
      "apps/docs/public/a.js",
      "scripts/fixtures/a/b.tsx",
      "system/tokens/tokens.css",
    ]) {
      expect(hits(ignored, file), file).toBe(true);
    }
    expect(hits(ignored, "apps/docs/lib/headings.ts")).toBe(false);
  });
});
