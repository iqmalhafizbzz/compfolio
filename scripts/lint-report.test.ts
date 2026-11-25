import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildReport, collectWarnings } from "./lint-report";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("buildReport", () => {
  it("lists each stock piece with its warnings by rule, most first", () => {
    const text = buildReport([
      { piece: "ui/alert", counts: { "a/rule": 1 } },
      { piece: "ui/button", counts: { "b/rule": 2, "a/rule": 5, "c/rule": 2 } },
    ]);
    expect(text).toContain("| ui/button | 9 |");
    expect(text).toContain("| ui/alert | 1 |");
    // Pieces sorted by total, rules by count then name.
    expect(text.indexOf("## ui/button")).toBeLessThan(text.indexOf("## ui/alert"));
    const section = text.slice(text.indexOf("## ui/button"), text.indexOf("## ui/alert"));
    expect(section.indexOf("`a/rule` | 5")).toBeLessThan(section.indexOf("`b/rule` | 2"));
    expect(section.indexOf("`b/rule` | 2")).toBeLessThan(section.indexOf("`c/rule` | 2"));
  });

  it("states when there are no warnings", () => {
    expect(buildReport([])).toContain("No stock warnings");
  });
});

describe("docs/lint-report.md", () => {
  it("is current (run `pnpm lint:report` to refresh)", async () => {
    const onDisk = readFileSync(resolve(root, "docs/lint-report.md"), "utf8");
    expect(onDisk).toBe(buildReport(await collectWarnings(root)));
  }, 180_000);
});
