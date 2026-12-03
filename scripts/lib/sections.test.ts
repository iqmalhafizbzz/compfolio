import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkCategories, checkSections, readSections } from "./sections";

function root(contents?: string) {
  const dir = mkdtempSync(join(tmpdir(), "sections-"));
  if (contents !== undefined) writeFileSync(join(dir, "sections.json"), contents);
  return dir;
}

describe("readSections", () => {
  it("is empty when there is no sections.json", () => {
    expect(readSections(root())).toEqual([]);
  });

  it("reads sections in file order", () => {
    const sections = [
      { id: "forms", label: "Forms" },
      { id: "app-shell", label: "App shell" },
    ];
    expect(readSections(root(JSON.stringify({ sections })))).toEqual(sections);
  });

  it("rejects a malformed file and says where", () => {
    expect(() => readSections(root('{"sections":[{"id":"forms"}]}'))).toThrow(/sections\.json/);
    expect(() => readSections(root("{nope"))).toThrow(/sections\.json/);
  });
});

describe("checkSections", () => {
  it("accepts kebab-case, unique ids with labels", () => {
    expect(checkSections([{ id: "forms", label: "Forms" }, { id: "app-shell-2", label: "App shell" }])).toEqual([]);
  });

  it("rejects ids that are not kebab-case, naming the fix", () => {
    expect(checkSections([{ id: "App Shell", label: "App shell" }])).toEqual([
      'sections.json: section id "App Shell" must be kebab-case (lowercase words joined by "-", e.g. "app-shell")',
    ]);
  });

  it("rejects duplicate ids, naming the fix", () => {
    expect(checkSections([{ id: "forms", label: "Forms" }, { id: "forms", label: "More forms" }])).toEqual([
      'sections.json: section id "forms" is used 2 times; give each section its own id',
    ]);
  });

  it("rejects the fixed sections' ids", () => {
    expect(checkSections([{ id: "ui", label: "Mine" }])).toEqual([
      'sections.json: section id "ui" belongs to a fixed sidebar section (getting-started, system, ui, composite); pick another id',
    ]);
  });

  it("rejects empty labels", () => {
    expect(checkSections([{ id: "forms", label: " " }])).toEqual(['sections.json: section "forms" needs a label']);
  });
});

describe("checkCategories", () => {
  const ids = ["forms", "app-shell"];

  it("accepts a composite with no category or one known section", () => {
    expect(checkCategories({ name: "x", layer: "composite" }, ids)).toEqual([]);
    expect(checkCategories({ name: "x", layer: "composite", categories: ["forms"] }, ids)).toEqual([]);
  });

  it("rejects categories on a library piece, naming the fix", () => {
    expect(checkCategories({ name: "button", layer: "ui", categories: ["forms"] }, ids)).toEqual([
      'button: "categories" is only for pieces you made (layer "composite"); button is a library piece and stays in its fixed section. Remove "categories" from its meta.json',
    ]);
    expect(checkCategories({ name: "utils", layer: "system", categories: [] }, ids)).toEqual([
      'utils: "categories" is only for pieces you made (layer "composite"); utils is a library piece and stays in its fixed section. Remove "categories" from its meta.json',
    ]);
  });

  it("rejects a category that is not in sections.json, naming the fix", () => {
    expect(checkCategories({ name: "x", layer: "composite", categories: ["charts"] }, ids)).toEqual([
      'x: category "charts" is not a section in sections.json. Add { "id": "charts", "label": "…" } to sections.json, or use one of: forms, app-shell',
    ]);
    expect(checkCategories({ name: "x", layer: "composite", categories: ["charts"] }, [])).toEqual([
      'x: category "charts" is not a section in sections.json. Add { "id": "charts", "label": "…" } to sections.json',
    ]);
  });

  it("rejects more than one category", () => {
    expect(checkCategories({ name: "x", layer: "composite", categories: ["forms", "app-shell"] }, ids)).toEqual([
      'x: a piece shows in one section for now, but "categories" lists 2 (forms, app-shell). Keep one',
    ]);
  });

  it("treats an empty list as no section", () => {
    expect(checkCategories({ name: "x", layer: "composite", categories: [] }, ids)).toEqual([]);
  });
});
