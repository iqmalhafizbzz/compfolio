import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { VEGA_FIXTURE, buildStyle, collectPieceCss } from "./build-style";

const repo = resolve(fileURLToPath(import.meta.url), "../..");
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function tempRoot(pieces: Record<string, Record<string, string>>) {
  const root = mkdtempSync(join(tmpdir(), "cf-style-"));
  dirs.push(root);
  for (const [piece, files] of Object.entries(pieces)) {
    mkdirSync(join(root, piece), { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(root, piece, name), text);
  }
  return root;
}
const template = JSON.parse(readFileSync(resolve(repo, "ui/button/meta.json"), "utf8"));
const meta = (files: string[] = []) => JSON.stringify({ ...template, files: files.map((path) => ({ path, type: "registry:style", target: `styles/${path}` })) });
const vega = readFileSync(VEGA_FIXTURE, "utf8");

describe("collectPieceCss", () => {
  it("finds <name>.css in a piece dir by convention", () => {
    const root = tempRoot({ "ui/badge": { "meta.json": meta(), "badge.css": ".cn-badge { @apply h-6; }" } });
    expect(collectPieceCss(root).map((s) => s.source)).toEqual(["ui/badge/badge.css"]);
  });
  it("skips a css file the piece ships itself (meta files), system pieces, and dirs with no css", () => {
    const root = tempRoot({
      "ui/shipper": { "meta.json": meta(["shipper.css"]), "shipper.css": ".x { color: red; }" },
      "system/surfaces": { "meta.json": meta(), "surfaces.css": ".x { color: red; }" },
      "ui/button": { "meta.json": meta() },
    });
    expect(collectPieceCss(root)).toEqual([]);
  });
  it("returns nothing when no group dir exists", () => {
    expect(collectPieceCss(tempRoot({}))).toEqual([]);
  });
});

describe("buildStyle", () => {
  it("with no piece CSS (the repo today) matches the committed style.css and report byte for byte", () => {
    expect(collectPieceCss(repo)).toEqual([]);
    const out = buildStyle(repo, vega);
    expect(out.css).toBe(readFileSync(resolve(repo, "system/tokens/style.css"), "utf8"));
    expect(out.report).toBe(readFileSync(resolve(repo, "system/tokens/style-report.md"), "utf8"));
  });
  it("a piece override in a temp root changes only that hook", () => {
    const root = tempRoot({ "ui/badge": { "meta.json": meta(), "badge.css": ".cn-badge { @apply h-6; }" } });
    const plain = buildStyle(tempRoot({}), vega).css;
    const out = buildStyle(root, vega).css;
    expect(out).toContain(".cn-badge {\n  @apply h-6;\n}");
    expect(out.split("\n").length).toBeLessThan(plain.split("\n").length + 1);
    expect(out.replace(/\.cn-badge \{[^}]*\}/, "")).toBe(plain.replace(/\.cn-badge \{[^}]*\}/, ""));
  });
  it("lists piece overrides in the report only when sheets exist", () => {
    const root = tempRoot({ "ui/badge": { "meta.json": meta(), "badge.css": ".cn-badge { @apply h-6; }" } });
    expect(buildStyle(root, vega).report).toContain("## Piece overrides\n\n- `cn-badge` \u2190 `ui/badge/badge.css`");
    expect(buildStyle(tempRoot({}), vega).report).not.toContain("Piece overrides");
  });
  it("an unknown hook in a piece CSS fails naming the hook", () => {
    const root = tempRoot({ "ui/badge": { "meta.json": meta(), "badge.css": ".cn-new { @apply h-6; }" } });
    expect(() => buildStyle(root, vega)).toThrow(/cn-new/);
  });
});
