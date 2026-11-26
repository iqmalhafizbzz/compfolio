import { describe, expect, it } from "vitest";
import { mergeRules } from "./merge";

describe("mergeRules", () => {
  it("labels each layer with its source and keeps the given order", () => {
    const out = mergeRules([
      { label: "Library global", source: "rules/global.md", markdown: "# Global rules\n\n## Sizes\n\n- a" },
      { label: "Your overrides: button", source: ".compfolio/overrides/button.md", markdown: "## Mine" },
    ]);
    expect(out.indexOf("## Library global (from rules/global.md)")).toBe(0);
    expect(out.indexOf("## Your overrides: button (from .compfolio/overrides/button.md)")).toBeGreaterThan(out.indexOf("- a"));
  });

  it("demotes headings so they nest under the label, and leaves code fences alone", () => {
    const out = mergeRules([{ label: "L", source: "s.md", markdown: "# Title\n\n## Part\n\n```sh\n# comment\n```" }]);
    expect(out).toContain("### Title");
    expect(out).toContain("#### Part");
    expect(out).toContain("# comment");
    expect(out).not.toContain("#### comment");
  });

  it("skips layers with no content", () => {
    expect(mergeRules([{ label: "L", source: "s.md", markdown: "  \n" }])).toBe("");
  });
});
