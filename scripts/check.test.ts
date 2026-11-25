import { describe, expect, it } from "vitest";
import { CI_GUARD, GENERATED_PATHS, steps } from "./check";

describe("check steps", () => {
  it("runs drift, typecheck, lint, lint:css, test in that order", () => {
    expect(steps().map((s) => s.heading)).toEqual([
      "Generated files match their sources",
      "Typecheck",
      "Lint (ESLint)",
      "Lint (Stylelint)",
      "Tests",
    ]);
  });

  it("snapshots the generated paths, regenerates everything, then compares", () => {
    const [drift] = steps({});
    expect(drift.commands).toEqual([
      ["pnpm", "exec", "tsx", "scripts/lib/generated-snapshot.ts", "before"],
      ["pnpm", "build:tokens"],
      ["pnpm", "build:style"],
      ["pnpm", "gen"],
      ["pnpm", "exec", "tsx", "scripts/lib/generated-snapshot.ts", "compare"],
    ]);
  });

  it("never diffs against HEAD or the index locally (correct but uncommitted files must pass)", () => {
    expect(JSON.stringify(steps({}))).not.toContain("diff");
    expect(JSON.stringify(steps({}))).not.toContain("porcelain");
  });

  it("adds a CI-only guard that fails on any uncommitted change in the generated paths", () => {
    const [drift] = steps({ CI: "true" });
    expect(drift.commands.at(-1)).toEqual(["sh", "-c", CI_GUARD]);
    expect(CI_GUARD).toContain("git status --porcelain --untracked-files=all -- ");
    for (const p of GENERATED_PATHS) expect(CI_GUARD).toContain(p);
    expect(CI_GUARD).toContain("exit 1");
    expect(steps({ CI: "" })[0].commands).toHaveLength(5);
  });

  it("maps the other steps to their package scripts", () => {
    expect(steps({}).slice(1).map((s) => s.commands)).toEqual([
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
