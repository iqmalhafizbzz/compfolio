import { describe, expect, it } from "vitest";
import { GENERATED_PATHS, steps } from "./check";

describe("check steps", () => {
  it("runs drift, typecheck, lint, lint:css, test in that order", () => {
    expect(steps().map((s) => s.heading)).toEqual([
      "Generated files are up to date",
      "Typecheck",
      "Lint (ESLint)",
      "Lint (Stylelint)",
      "Tests",
    ]);
  });

  it("regenerates everything, then fails on any diff over the generated paths", () => {
    const [drift] = steps();
    expect(drift.commands).toEqual([
      ["pnpm", "build:tokens"],
      ["pnpm", "build:style"],
      ["pnpm", "gen"],
      ["git", "diff", "--exit-code", "--", ...GENERATED_PATHS],
    ]);
  });

  it("maps the other steps to their package scripts", () => {
    expect(steps().slice(1).map((s) => s.commands)).toEqual([
      [["pnpm", "typecheck"]],
      [["pnpm", "lint"]],
      [["pnpm", "lint:css"]],
      [["pnpm", "test"]],
    ]);
  });

  it("does not include e2e (it stays a separate command)", () => {
    expect(JSON.stringify(steps())).not.toContain("e2e");
  });
});
