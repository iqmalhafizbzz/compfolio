import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NON_DEFAULT_TABS, availableTabs, tabFromHash, type PieceTab } from "./piece-tab";

const all: PieceTab[] = ["playground", "api", "rules"];

describe("tabFromHash", () => {
  it("maps a known, available hash to its tab", () => {
    expect(tabFromHash("#api", all)).toBe("api");
    expect(tabFromHash("#rules", all)).toBe("rules");
  });
  it("falls back to the first available tab for unknown hashes", () => {
    expect(tabFromHash("#nope", all)).toBe("playground");
    expect(tabFromHash("", all)).toBe("playground");
  });
  it("falls back when the tab is unavailable", () => {
    expect(tabFromHash("#api", ["playground", "rules"])).toBe("playground");
    expect(tabFromHash("#playground", ["api", "rules"])).toBe("api");
  });
});

describe("availableTabs", () => {
  const full = { hasPlayground: true, hasExamples: true, hasApi: true, hasRules: true };
  it("lists all tabs when everything has content", () => {
    expect(availableTabs(full)).toEqual(all);
  });
  it("shows Playground for a playground or examples", () => {
    expect(availableTabs({ ...full, hasPlayground: false })).toContain("playground");
    expect(availableTabs({ ...full, hasExamples: false })).toContain("playground");
  });
  it("drops tabs with no content", () => {
    expect(availableTabs({ ...full, hasPlayground: false, hasExamples: false })).toEqual(["api", "rules"]);
    expect(availableTabs({ ...full, hasApi: false })).toEqual(["playground", "rules"]);
    expect(availableTabs({ ...full, hasRules: false })).toEqual(["playground", "api"]);
  });
});

describe("pre-paint tab deep links", () => {
  it("globals.css has a rule for each non-default piece tab", () => {
    const css = readFileSync(resolve(__dirname, "../app/globals.css"), "utf8");
    for (const t of NON_DEFAULT_TABS) {
      expect(css, t).toContain(`html[data-tab="${t}"]:has([data-piece-panel="${t}"])`);
      expect(css, t).toContain(`html[data-tab="${t}"] [data-piece-panel="${t}"]`);
    }
  });
});
