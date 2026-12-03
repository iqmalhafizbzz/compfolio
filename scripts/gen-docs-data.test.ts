import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DOCS_DATA_PATH, buildDocsData, genDocsData, kebabTitle } from "./gen-docs-data";

let root: string;

function piece(group: string, name: string, layer: string, agents: string, examples?: string, categories?: string[], base = root) {
  const dir = join(base, group, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "meta.json"),
    JSON.stringify({
      name,
      layer,
      status: "stock",
      description: `${name} desc`,
      deps: [],
      registryDeps: ["utils"],
      upstream: null,
      files: [],
      lintExempt: [],
      figmaUrl: null,
      codeConnect: null,
      ...(name === "dropdown-menu" ? { links: { docs: "https://example.com" } } : {}),
      ...(categories ? { categories } : {}),
      ...(name === "badge" ? { meta: { keywords: ["pill", "tag"] } } : {}),
    }),
  );
  writeFileSync(join(dir, "AGENTS.md"), agents);
  if (examples) writeFileSync(join(dir, `${name}.examples.tsx`), examples);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "docs-data-"));
  piece("system", "utils", "system", "# Utils\n\nHelpers.");
  piece("ui", "dropdown-menu", "ui", "# Dropdown\n", "export function ButtonIconLeft() {\n  return null\n}\n");
  piece("ui", "badge", "ui", "no heading here");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("buildDocsData", () => {
  it("orders system first, then alphabetical ui", () => {
    expect(buildDocsData(root).order).toEqual(["utils", "badge", "dropdown-menu"]);
  });

  it("chains prev/next across the layer boundary", () => {
    const { pieces } = buildDocsData(root);
    expect(pieces["utils"].prev).toBeNull();
    expect(pieces["utils"].next).toBe("badge");
    expect(pieces["badge"].prev).toBe("utils");
    expect(pieces["dropdown-menu"].next).toBeNull();
  });

  it("title-cases kebab names with acronyms", () => {
    expect(kebabTitle("input-otp")).toBe("Input OTP");
    expect(kebabTitle("dropdown-menu")).toBe("Dropdown Menu");
  });

  it("converts titles", () => {
    const { pieces } = buildDocsData(root);
    expect(pieces["dropdown-menu"].title).toBe("Dropdown Menu");
    expect(pieces["dropdown-menu"].examples).toEqual([
      {
        name: "ButtonIconLeft",
        title: "Button Icon Left",
        code: "export function ButtonIconLeft() {\n  return null\n}",
      },
    ]);
  });

  it("renders AGENTS.md to html and keeps the raw markdown", () => {
    const { pieces } = buildDocsData(root);
    expect(pieces["utils"].agentsHtml).toContain("<h1");
    expect(pieces["utils"].agentsMd).toBe("# Utils\n\nHelpers.");
  });

  it("handles pieces without links or examples", () => {
    const { pieces } = buildDocsData(root);
    expect(pieces["badge"].links).toEqual({});
    expect(pieces["badge"].examples).toEqual([]);
    expect(pieces["dropdown-menu"].links).toEqual({ docs: "https://example.com" });
  });

  it("carries search keywords from meta.json's meta field, empty when a piece has none", () => {
    const { pieces } = buildDocsData(root);
    expect(pieces["badge"].keywords).toEqual(["pill", "tag"]);
    expect(pieces["utils"].keywords).toEqual([]);
  });

  it("groups nav by layer", () => {
    const { nav } = buildDocsData(root);
    expect(nav.map((g) => g.label)).toEqual(["System", "UI"]);
    expect(nav[1].items.map((i) => i.name)).toEqual(["badge", "dropdown-menu"]);
  });
});

describe("user sections", () => {
  let withSections: string;
  beforeAll(() => {
    withSections = mkdtempSync(join(tmpdir(), "docs-data-sections-"));
    piece("system", "utils", "system", "# Utils\n", undefined, undefined, withSections);
    piece("ui", "badge", "ui", "# Badge\n", undefined, undefined, withSections);
    piece("composites", "signup-form", "composite", "# Signup\n", undefined, ["forms"], withSections);
    piece("composites", "app-header", "composite", "# Header\n", undefined, undefined, withSections);
    writeFileSync(
      join(withSections, "sections.json"),
      JSON.stringify({ sections: [{ id: "empty", label: "Empty" }, { id: "forms", label: "Forms" }] }),
    );
  });
  afterAll(() => rmSync(withSections, { recursive: true, force: true }));

  it("groups composites by section, between UI and the Composites fallback, and hides empty sections", () => {
    const { nav } = buildDocsData(withSections);
    expect(nav.map((g) => [g.id, g.label, g.items.map((i) => i.name)])).toEqual([
      ["system", "System", ["utils"]],
      ["ui", "UI", ["badge"]],
      ["forms", "Forms", ["signup-form"]],
      ["composite", "Composites", ["app-header"]],
    ]);
  });

  it("follows the sidebar order for prev/next", () => {
    const { order, pieces } = buildDocsData(withSections);
    expect(order).toEqual(["utils", "badge", "signup-form", "app-header"]);
    expect(pieces["badge"].next).toBe("signup-form");
  });

  it("carries the sections list in file order", () => {
    expect(buildDocsData(withSections).sections).toEqual([
      { id: "empty", label: "Empty" },
      { id: "forms", label: "Forms" },
    ]);
    expect(buildDocsData(root).sections).toEqual([]);
  });
});

describe("committed docs data", () => {
  it("equals genDocsData over the repo", () => {
    const repo = resolve(fileURLToPath(import.meta.url), "../..");
    expect(readFileSync(resolve(repo, DOCS_DATA_PATH), "utf8")).toBe(genDocsData(buildDocsData(repo)));
  });
});
