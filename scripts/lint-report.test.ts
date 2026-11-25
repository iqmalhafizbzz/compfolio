import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildReport, collectWarnings } from "./lint-report";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("buildReport", () => {
  it("lists each piece with source and example warnings, most first", () => {
    const text = buildReport([
      { piece: "ui/alert", source: { "a/rule": 1 }, examples: {} },
      { piece: "ui/button", source: { "b/rule": 2, "a/rule": 5 }, examples: { "c/rule": 2 } },
    ]);
    expect(text).toContain("| ui/button | 7 | 2 | 9 |");
    expect(text).toContain("| ui/alert | 1 | 0 | 1 |");
    // Pieces sorted by total, rules by total then name.
    expect(text.indexOf("## ui/button")).toBeLessThan(text.indexOf("## ui/alert"));
    const section = text.slice(text.indexOf("## ui/button"), text.indexOf("## ui/alert"));
    expect(section).toContain("| `a/rule` | 5 | 0 |");
    expect(section).toContain("| `c/rule` | 0 | 2 |");
    expect(section.indexOf("`a/rule` | 5")).toBeLessThan(section.indexOf("`b/rule` | 2"));
    expect(section.indexOf("`b/rule` | 2")).toBeLessThan(section.indexOf("`c/rule` | 0"));
  });

  it("lists a piece that only has example warnings", () => {
    const text = buildReport([{ piece: "system/sizes", source: {}, examples: { "x/rule": 3 } }]);
    expect(text).toContain("| system/sizes | 0 | 3 | 3 |");
  });

  it("omits pieces without warnings, and says so when there are none", () => {
    expect(buildReport([{ piece: "ui/a", source: {}, examples: {} }])).toContain("No warnings");
    expect(buildReport([])).toContain("No warnings");
  });
});

describe("collectWarnings", () => {
  it("splits warnings into source and examples", async () => {
    const all = await collectWarnings(root);
    const sizes = all.find((p) => p.piece === "system/sizes");
    expect(sizes).toBeDefined();
    expect(Object.values(sizes!.examples).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect(Object.keys(sizes!.source)).toEqual([]);
  }, 180_000);
});

describe("docs/lint-report.md", () => {
  it("is current (run `pnpm lint:report` to refresh)", async () => {
    const onDisk = readFileSync(resolve(root, "docs/lint-report.md"), "utf8");
    expect(onDisk).toBe(buildReport(await collectWarnings(root)));
  }, 180_000);
});
