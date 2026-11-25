import { describe, expect, it } from "vitest";
import { GENERATED_PATHS, UNTRACKED_GUARD, steps } from "./check";

describe("check steps", () => {
  it("runs drift, typecheck, lint, lint:css, test in that order", () => {
    expect(steps().map((s) => s.heading)).toEqual([
      "Generated files are up to date (working tree vs HEAD + index)",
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
      ["sh", "-c", UNTRACKED_GUARD],
    ]);
  });

  it("fails on untracked generated files, iCloud \" 2.\" copies included", () => {
    expect(UNTRACKED_GUARD).toContain("git status --porcelain --untracked-files=all -- ");
    for (const p of GENERATED_PATHS) expect(UNTRACKED_GUARD).toContain(p);
    expect(UNTRACKED_GUARD).toContain("exit 1");
    expect(UNTRACKED_GUARD).not.toMatch(/ 2\./);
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
