import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { deriveLayer, layerReason } from "../scripts/lib/layer";
import { listPieceDirs, readMeta } from "../scripts/lib/meta";
import { checkCategories, checkSections, readSections } from "../scripts/lib/sections";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dirs = listPieceDirs(root);
const sections = readSections(root);
const sectionIds = sections.map((s) => s.id);

/**
 * Library pieces whose meta.layer differs from the layer `deriveLayer` reads off their imports, with the derived layer.
 * Recorded, not changed (their layer awaits the user's decision): System pieces that import other System pieces derive
 * as ui; shadcn's ui pieces that import other ui pieces derive as composite; ui pieces with no local imports derive as
 * system. An entry that no longer matches fails, so the list only shrinks; new pieces get no entry.
 */
const LAYER_EXCEPTIONS: Record<string, "system" | "ui" | "composite"> = {
  "alert-dialog": "composite",
  "attachment": "composite",
  "button-group": "composite",
  "calendar": "composite",
  "carousel": "composite",
  "code-block": "composite",
  "collapsible": "system",
  "combobox": "composite",
  "command": "composite",
  "dialog": "composite",
  "direction": "system",
  "field": "composite",
  "fluid-hover": "ui",
  "input-group": "composite",
  "item": "composite",
  "menubar": "composite",
  "message-scroller": "composite",
  "pagination": "composite",
  "questionnaire": "composite",
  "sheet": "composite",
  "sidebar": "composite",
  "sizes": "ui",
  "sonner": "system",
  "surfaces": "ui",
  "toast": "composite",
  "toggle-group": "composite",
  "trace": "composite",
  "use-highlighted-code": "ui",
};

const IMPORT = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;
const importsOf = (src: string) => [...src.matchAll(IMPORT)].map((m) => m[1]);
const isExample = (file: string) => file.endsWith(".examples.tsx");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    // Skip dependencies, dotfiles and iCloud conflict copies ("button 2.tsx").
    if (entry === "node_modules" || entry.startsWith(".") || / \d+(\.[^.]+)?$/.test(entry)) return [];
    const p = join(dir, entry);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// Which piece folder provides each `@/lib/*` or `@/hooks/*` module.
const providers = new Map<string, string>();
for (const dir of dirs) {
  for (const f of readMeta(dir).files) {
    const m = /^(lib|hooks)\/(.+?)\.[tj]sx?$/.exec(f.target);
    if (m) providers.set(`${m[1]}/${m[2]}`, basename(dir));
  }
}

describe("structure", () => {
  it("finds pieces", () => {
    expect(dirs.length).toBeGreaterThan(60);
  });

  it("has unique piece folder names across system/, ui/ and composites/", () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const dir of dirs) {
      const name = basename(dir);
      const prev = seen.get(name);
      if (prev) dupes.push(`${name}: ${prev} and ${dir}`);
      else seen.set(name, dir);
    }
    expect(dupes).toEqual([]);
  });

  for (const dir of dirs) {
    const name = basename(dir);
    const layerFolder = basename(dirname(dir));

    describe(`${layerFolder}/${name}`, () => {
      const meta = readMeta(dir);

      it("meta.json is consistent with its folder", () => {
        expect(meta.name).toBe(name);
        const expected = layerFolder === "composites" ? "composite" : layerFolder;
        expect(meta.layer).toBe(expected);
      });

      it("has a section only if it is a piece you made, and only one that sections.json lists", () => {
        expect(checkCategories(meta, sectionIds)).toEqual([]);
      });

      it("has the layer its imports give it", () => {
        const own = new Set(meta.files.map((f) => `@/${f.target.replace(/\.[tj]sx?$/, "")}`));
        const imports = meta.files
          .filter((f) => /\.[tj]sx?$/.test(f.path) && !isExample(f.path))
          .flatMap((f) => importsOf(readFileSync(join(dir, f.path), "utf8")))
          .filter((spec) => !own.has(spec));
        const derived = deriveLayer(imports);
        if (name in LAYER_EXCEPTIONS) {
          expect(derived, `${name} is in LAYER_EXCEPTIONS but now derives "${meta.layer}"; remove it from the list`).toBe(LAYER_EXCEPTIONS[name]);
          return;
        }
        expect(
          derived,
          `${layerFolder}/${name}: ${layerReason(imports)}, but meta.json says "${meta.layer}". Move the piece to the folder for its layer and set "layer" to match, or change what it imports`,
        ).toBe(meta.layer);
      });

      it("lists files that exist", () => {
        for (const f of meta.files) expect(existsSync(join(dir, f.path)), f.path).toBe(true);
      });

      it("has an examples file with at least one exported component", () => {
        const file = readdirSync(dir).find(isExample);
        expect(file, "no *.examples.tsx").toBeDefined();
        expect(readFileSync(join(dir, file!), "utf8")).toMatch(/export function [A-Z]/);
      });

      it("has finished AGENTS.md", () => {
        const file = join(dir, "AGENTS.md");
        expect(existsSync(file)).toBe(true);
        expect(readFileSync(file, "utf8")).not.toMatch(/^.*TODO: agent rules.*$/m);
      });

      if (meta.layer === "ui") {
        it("imports only allowed modules", () => {
          for (const file of walk(dir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))) {
            for (const spec of importsOf(readFileSync(file, "utf8"))) {
              if (spec.startsWith(".")) continue;
              if (spec.startsWith("@/")) {
                const ok =
                  /^@\/(components\/ui|lib|hooks)\//.test(spec) ||
                  (isExample(file) && spec === "@/components/example");
                expect(ok, `${file}: ${spec}`).toBe(true);
              }
              // anything else is a bare package
            }
          }
        });
      }

      it("declares registryDeps for every local import", () => {
        const declared = new Set(meta.registryDeps);
        const own = new Set(meta.files.map((f) => f.target.replace(/\.[tj]sx?$/, "")));
        for (const f of meta.files) {
          if (isExample(f.path)) continue;
          for (const spec of importsOf(readFileSync(join(dir, f.path), "utf8"))) {
            let dep: string | undefined;
            const ui = /^@\/components\/ui\/([^/]+)$/.exec(spec);
            const sys = /^@\/(lib|hooks)\/(.+)$/.exec(spec);
            if (ui) dep = ui[1];
            else if (sys) {
              if (own.has(`${sys[1]}/${sys[2]}`)) continue;
              dep = providers.get(`${sys[1]}/${sys[2]}`);
              expect(dep, `no piece provides ${spec}`).toBeDefined();
            }
            if (!dep || dep === name) continue;
            expect(declared.has(dep), `${spec} needs "${dep}" in registryDeps`).toBe(true);
          }
        }
      });
    });
  }

  it("contains no references to the inspiration project's repo or site (clean room)", () => {
    const banned = /fluid-?functionalism/i;
    const hits: string[] = [];
    for (const top of ["system", "ui"]) {
      for (const file of walk(join(root, top))) {
        if (/\.(png|jpe?g|woff2?|ico)$/.test(file)) continue;
        if (banned.test(readFileSync(file, "utf8"))) hits.push(file);
      }
    }
    expect(hits).toEqual([]);
  });

  it("has a valid sections.json (kebab-case, unique ids that are not the fixed sections')", () => {
    expect(existsSync(join(root, "sections.json")), "sections.json is missing at the repo root").toBe(true);
    expect(checkSections(sections)).toEqual([]);
  });

  it("has the two rules files", () => {
    for (const f of ["global.md", "motion.md"]) expect(existsSync(join(root, "rules", f))).toBe(true);
  });
});
