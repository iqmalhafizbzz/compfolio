import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classRules, motion } from "../packages/lint";
import { LAYERS_TEXT } from "./build-registry";
import { RULES_PAGE_PATH, buildRulesPage, genRulesPage } from "./gen-rules-page";

const repo = resolve(fileURLToPath(import.meta.url), "../..");

describe("buildRulesPage", () => {
  const page = buildRulesPage(repo);
  it("renders the global rules from rules/global.md", () => {
    expect(page.globalHtml).toContain("Borders");
    expect(page.globalHtml).not.toContain("<h1");
  });
  it("renders the motion rules", () => {
    expect(page.motionHtml).toContain("<h");
  });
  it("shows the README layer order", () => {
    expect(page.layersHtml).toContain("library/rules/global.md");
    expect(LAYERS_TEXT).toContain("An agent reads the layers in this order");
  });
  it("sources lint rows from the lint package", () => {
    expect(page.lint).toContainEqual({ rule: "better-tailwindcss/no-restricted-classes", message: classRules[0].message });
    for (const message of Object.values(motion.meta?.messages ?? {})) expect(page.lint).toContainEqual({ rule: "compfolio/motion", message });
    expect(page.lint.some((r) => r.rule.startsWith("jsx-a11y/"))).toBe(true);
    expect(page.lint.some((r) => r.rule.startsWith("react-hooks/"))).toBe(true);
    expect(page.lint.some((r) => r.rule === "boundaries/dependencies")).toBe(true);
  });
});

describe("committed rules page", () => {
  it("equals genRulesPage over the repo", () => {
    expect(readFileSync(resolve(repo, RULES_PAGE_PATH), "utf8")).toBe(genRulesPage(buildRulesPage(repo)));
  });
});
