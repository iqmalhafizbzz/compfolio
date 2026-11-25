import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLES_INDEX_PATH, examplePieces, genExamplesIndex } from "./gen-examples-index";
import type { Meta } from "./lib/meta";

function piece(dir: string, layer: Meta["layer"], status: Meta["status"]) {
  const meta: Meta = {
    name: dir.split("/")[1],
    layer,
    status,
    description: "",
    deps: [],
    registryDeps: [],
    upstream: null,
    files: [],
    lintExempt: [],
    figmaUrl: null,
    codeConnect: null,
  };
  return { dir, meta };
}

describe("genExamplesIndex", () => {
  const out = genExamplesIndex([piece("ui/button", "ui", "stock"), piece("system/utils", "system", "personalised")]);

  it("emits one lazy entry per piece with layer and status", () => {
    expect(out).toContain(
      '"button": { layer: "ui", status: "stock", load: () => import("../../../ui/button/button.examples") }',
    );
    expect(out).toContain(
      '"utils": { layer: "system", status: "personalised", load: () => import("../../../system/utils/utils.examples") }',
    );
  });

  it("exports a typed record", () => {
    expect(out).toContain("export const examples: Record<string, ExampleEntry>");
  });

  it("is deterministic regardless of input order", () => {
    const a = genExamplesIndex([piece("ui/b", "ui", "stock"), piece("ui/a", "ui", "stock")]);
    const b = genExamplesIndex([piece("ui/a", "ui", "stock"), piece("ui/b", "ui", "stock")]);
    expect(a).toBe(b);
  });
});

describe("committed examples index", () => {
  it("equals genExamplesIndex over the pieces", () => {
    const root = resolve(fileURLToPath(import.meta.url), "../..");
    expect(readFileSync(resolve(root, EXAMPLES_INDEX_PATH), "utf8")).toBe(genExamplesIndex(examplePieces(root)));
  });
});
