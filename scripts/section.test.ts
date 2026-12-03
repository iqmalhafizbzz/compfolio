import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addSection, main, moveToSection, removeSection, renameSection } from "./section";
import { checkCategories, checkSections, readSections } from "./lib/sections";
import { listPieceDirs, readMeta } from "./lib/meta";

const REPO = join(import.meta.dirname, "..");

const HERO_META = `{
  "name": "hero",
  "layer": "composite",
  "status": "personalised",
  "description": "A hero block.",
  "deps": [],
  "registryDeps": ["button", "utils"],
  "upstream": null,
  "files": [
    { "path": "hero.tsx", "type": "registry:block", "target": "components/hero.tsx" }
  ],
  "lintExempt": [],
  "figmaUrl": null,
  "codeConnect": null
}
`;
const HERO_SOURCE = `import { Button } from "@/components/ui/button";\nexport const Hero = () => <Button>Hi</Button>;\n`;

/** A temp repo root: sections.json, one composite piece, and the real button (a library piece). */
function fixture(sections = "{ \"sections\": [] }\n", heroMeta = HERO_META) {
  const root = mkdtempSync(join(tmpdir(), "section-"));
  writeFileSync(join(root, "sections.json"), sections);
  mkdirSync(join(root, "composites/hero"), { recursive: true });
  writeFileSync(join(root, "composites/hero/meta.json"), heroMeta);
  writeFileSync(join(root, "composites/hero/hero.tsx"), HERO_SOURCE);
  mkdirSync(join(root, "ui"), { recursive: true });
  cpSync(join(REPO, "ui/button"), join(root, "ui/button"), { recursive: true });
  return root;
}
const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");
const FORMS = `{
  "sections": [
    { "id": "forms", "label": "Forms" }
  ]
}
`;

describe("add", () => {
  it("appends a section in sidebar order and leaves the file valid", () => {
    const root = fixture();
    addSection(root, "forms", "Forms");
    addSection(root, "app-shell", "App shell");
    expect(readSections(root)).toEqual([
      { id: "forms", label: "Forms" },
      { id: "app-shell", label: "App shell" },
    ]);
    expect(checkSections(readSections(root))).toEqual([]);
    expect(read(root, "sections.json")).toBe(
      '{\n  "sections": [\n    { "id": "forms", "label": "Forms" },\n    { "id": "app-shell", "label": "App shell" }\n  ]\n}\n',
    );
  });

  it("refuses what the structure test refuses, with its message, and writes nothing", () => {
    const root = fixture(FORMS);
    expect(() => addSection(root, "App Shell", "App shell")).toThrow(checkSections([{ id: "App Shell", label: "x" }])[0]);
    expect(() => addSection(root, "ui", "UI")).toThrow(/fixed sidebar section/);
    expect(() => addSection(root, "forms", "Again")).toThrow(/used 2 times/);
    expect(() => addSection(root, "layout", "  ")).toThrow(/needs a label/);
    expect(read(root, "sections.json")).toBe(FORMS);
  });
});

describe("rename", () => {
  it("changes only the label", () => {
    const root = fixture(FORMS);
    renameSection(root, "forms", "Form controls");
    expect(readSections(root)).toEqual([{ id: "forms", label: "Form controls" }]);
  });

  it("refuses an unknown id, naming the known ones, and an empty label", () => {
    const root = fixture(FORMS);
    expect(() => renameSection(root, "nope", "X")).toThrow(/no section "nope".*forms/);
    expect(() => renameSection(root, "forms", " ")).toThrow(/needs a label/);
    expect(read(root, "sections.json")).toBe(FORMS);
  });
});

describe("remove", () => {
  it("removes an unused section", () => {
    const root = fixture(FORMS);
    removeSection(root, "forms");
    expect(readSections(root)).toEqual([]);
    expect(read(root, "sections.json")).toBe('{ "sections": [] }\n');
  });

  it("refuses while pieces use it, listing them", () => {
    const root = fixture(FORMS);
    moveToSection(root, "hero", "forms");
    expect(() => removeSection(root, "forms")).toThrow(/still used by: hero/);
    expect(readSections(root)).toHaveLength(1);
  });

  it("refuses an unknown id", () => {
    expect(() => removeSection(fixture(FORMS), "nope")).toThrow(/no section "nope"/);
  });
});

describe("move", () => {
  it("sets categories and changes no other byte of the piece (Review Focus 3)", () => {
    const root = fixture(FORMS);
    const before = read(root, "composites/hero/meta.json");
    const beforeMeta = readMeta(join(root, "composites/hero"));
    moveToSection(root, "hero", "forms");
    const after = read(root, "composites/hero/meta.json");
    const afterMeta = readMeta(join(root, "composites/hero"));

    expect(afterMeta.categories).toEqual(["forms"]);
    // Removing the one added line gives back the original text, byte for byte
    // (the previous last line only gains its comma).
    expect(after.replace(/^ {2}"categories": \["forms"\]\n/m, "").replace(/"codeConnect": null,\n/, '"codeConnect": null\n')).toBe(before);
    // Files, imports and registry install targets are the same data.
    const { categories: _c, ...rest } = afterMeta;
    expect(rest).toEqual(beforeMeta);
    expect(afterMeta.files).toEqual(beforeMeta.files);
    expect(read(root, "composites/hero/hero.tsx")).toBe(HERO_SOURCE);
    expect(read(root, "sections.json")).toBe(FORMS);
    expect(checkCategories(afterMeta, ["forms"])).toEqual([]);
  });

  it("moving again replaces the section; `none` restores the original bytes", () => {
    const root = fixture('{ "sections": [{ "id": "forms", "label": "Forms" }, { "id": "app-shell", "label": "App shell" }] }\n');
    moveToSection(root, "hero", "forms");
    moveToSection(root, "hero", "app-shell");
    expect(readMeta(join(root, "composites/hero")).categories).toEqual(["app-shell"]);
    moveToSection(root, "hero", "none");
    expect(read(root, "composites/hero/meta.json")).toBe(HERO_META);
  });

  it("keeps a file whose last key is followed by no newline, and a piece that already has categories in the middle", () => {
    const noNewline = HERO_META.trimEnd();
    const root = fixture(FORMS, noNewline);
    moveToSection(root, "hero", "forms");
    moveToSection(root, "hero", "none");
    expect(read(root, "composites/hero/meta.json")).toBe(noNewline);

    const mid = HERO_META.replace('  "lintExempt"', '  "categories": [\n    "forms"\n  ],\n  "lintExempt"');
    const root2 = fixture(FORMS, mid);
    moveToSection(root2, "hero", "none");
    expect(read(root2, "composites/hero/meta.json")).toBe(HERO_META);
  });

  it("refuses an unknown section, an unknown piece and a library piece, writing nothing", () => {
    const root = fixture(FORMS);
    expect(() => moveToSection(root, "hero", "nope")).toThrow(/category "nope" is not a section in sections\.json.*forms/);
    expect(() => moveToSection(root, "ghost", "forms")).toThrow(/no piece named "ghost"/);
    expect(() => moveToSection(root, "button", "forms")).toThrow(/library piece/);
    expect(() => moveToSection(root, "button", "none")).toThrow(/library piece/);
    expect(read(root, "composites/hero/meta.json")).toBe(HERO_META);
    expect(listPieceDirs(root).map((d) => readMeta(d).categories)).toEqual([undefined, undefined]);
  });
});

describe("move: formatting and refusals", () => {
  it("edits and removes a compactly formatted categories entry", () => {
    const compact = HERO_META.replace('  "lintExempt"', '  "categories":["forms"],\n  "lintExempt"');
    const root = fixture(FORMS, compact);
    moveToSection(root, "hero", "forms");
    expect(readMeta(join(root, "composites/hero")).categories).toEqual(["forms"]);
    moveToSection(root, "hero", "none");
    expect(read(root, "composites/hero/meta.json")).toBe(HERO_META);
  });

  it("refuses a meta.json holding two categories keys, writing nothing", () => {
    const twice = HERO_META.replace('  "lintExempt"', '  "categories": ["forms"],\n  "categories": ["forms"],\n  "lintExempt"');
    const root = fixture(FORMS, twice);
    expect(() => moveToSection(root, "hero", "forms")).toThrow(/more than one "categories" key; edit it by hand/);
    expect(read(root, "composites/hero/meta.json")).toBe(twice);
  });

  it("says plainly that library pieces can't move to a user section", () => {
    const root = fixture(FORMS);
    expect(() => moveToSection(root, "button", "forms")).toThrow(/System and Components pieces can't move to a user section/);
    expect(() => moveToSection(root, "button", "forms")).not.toThrow(/Remove "categories"/);
  });
});

describe("main: a failed gen after a good edit", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = undefined;
  });

  it("prints one clean line and exits non-zero, with the edit kept", () => {
    const root = fixture();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    main(["add", "forms", "Forms"], root, () => {
      throw new Error("Command failed: pnpm gen\n    at stack");
    });
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("saved; `pnpm gen` failed — fix the error above and re-run `pnpm gen`");
    expect(process.exitCode).toBe(1);
    expect(readSections(root)).toEqual([{ id: "forms", label: "Forms" }]);
  });
});
