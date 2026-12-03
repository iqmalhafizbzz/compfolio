import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

// The script is plain .mjs so `node` can run it from the docs build with no loader.
const script = "./strip-test-pages.mjs";
const { stripTestPages } = (await import(/* @vite-ignore */ script)) as { stripTestPages: (outDir: string) => string[] };

it("removes test-only pages, their folders and .txt files, and keeps the rest", () => {
  const out = mkdtempSync(join(tmpdir(), "out-"));
  for (const f of ["index.html", "a11y-fixture.html", "a11y-fixture.txt", "sections-fixture.html", "sections-fixture.txt", "a11y-fixtures-not.html", "components.html"]) writeFileSync(join(out, f), "x");
  mkdirSync(join(out, "a11y-fixture"));
  mkdirSync(join(out, "sections-fixture"));
  mkdirSync(join(out, "components"));
  stripTestPages(out);
  expect(readdirSync(out).sort()).toEqual(["a11y-fixtures-not.html", "components", "components.html", "index.html"]);
  expect(existsSync(join(out, "a11y-fixture"))).toBe(false);
});
