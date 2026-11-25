import { describe, expect, it } from "vitest";
import { routeStaged } from "./pre-commit";

describe("routeStaged", () => {
  it("runs nothing for docs-only commits", () => {
    expect(routeStaged(["docs/x.md", "docs/kanban.html", "docs/build-log.md"])).toEqual({ eslint: [], stylelint: [], structure: false });
  });

  it("lints a staged piece .tsx with ESLint and runs the structure test", () => {
    expect(routeStaged(["ui/button/button.tsx"])).toEqual({ eslint: ["ui/button/button.tsx"], stylelint: [], structure: true });
  });

  it("lints staged css with Stylelint", () => {
    const r = routeStaged(["system/sizes/sizes.css"]);
    expect(r.stylelint).toEqual(["system/sizes/sizes.css"]);
    expect(r.eslint).toEqual([]);
  });

  it("runs the structure test when a meta.json is staged, without linting it", () => {
    expect(routeStaged(["ui/button/meta.json"])).toEqual({ eslint: [], stylelint: [], structure: true });
  });

  it("lints .ts/.tsx anywhere but not the structure test for non-piece files", () => {
    expect(routeStaged(["scripts/check.ts", "apps/docs/app/page.tsx"])).toEqual({
      eslint: ["scripts/check.ts", "apps/docs/app/page.tsx"],
      stylelint: [],
      structure: false,
    });
  });

  it("does not lint generated files", () => {
    expect(routeStaged(["apps/docs/lib/generated/props.ts", "apps/docs/public/c/button.json"]).eslint).toEqual([]);
  });
});
