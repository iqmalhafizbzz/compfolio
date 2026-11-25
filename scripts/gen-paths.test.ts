import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPathsFile, genPaths } from "./gen-paths";
import type { Meta } from "./lib/meta";

function piece(dir: string, files: { path: string; target: string }[]) {
  const meta: Meta = {
    name: dir.split("/")[1],
    layer: "ui",
    status: "stock",
    description: "",
    deps: [],
    registryDeps: [],
    upstream: null,
    files: files.map((f) => ({ ...f, type: "registry:ui" })),
    lintExempt: [],
    figmaUrl: null,
    codeConnect: null,
  };
  return { dir, meta };
}

describe("genPaths", () => {
  it("maps a ui target to its folder", () => {
    const out = genPaths([piece("ui/button", [{ path: "button.tsx", target: "components/ui/button.tsx" }])]);
    expect(out).toEqual({ "@/components/ui/button": ["./ui/button/button.tsx"] });
  });

  it("maps lib targets", () => {
    const out = genPaths([piece("system/motion", [{ path: "springs.ts", target: "lib/springs.ts" }])]);
    expect(out["@/lib/springs"]).toEqual(["./system/motion/springs.ts"]);
  });

  it("throws on a duplicate alias", () => {
    expect(() =>
      genPaths([
        piece("ui/a", [{ path: "utils.ts", target: "lib/utils.ts" }]),
        piece("system/b", [{ path: "utils.ts", target: "lib/utils.ts" }]),
      ]),
    ).toThrow(/duplicate alias @\/lib\/utils/);
  });

  it("merges extra aliases", () => {
    const out = genPaths([piece("ui/button", [{ path: "button.tsx", target: "components/ui/button.tsx" }])], {
      "@/components/example": ["./apps/docs/components/example.tsx"],
    });
    expect(out["@/components/example"]).toEqual(["./apps/docs/components/example.tsx"]);
    expect(out["@/components/ui/button"]).toBeDefined();
  });

  it("throws when an extra alias duplicates a piece alias", () => {
    expect(() =>
      genPaths([piece("ui/a", [{ path: "utils.ts", target: "lib/utils.ts" }])], { "@/lib/utils": ["./x.ts"] }),
    ).toThrow(/duplicate alias @\/lib\/utils/);
  });
});

describe("committed tsconfig.paths.json", () => {
  it("equals genPaths over the pieces plus paths.extra.json", () => {
    const root = resolve(fileURLToPath(import.meta.url), "../..");
    expect(readFileSync(resolve(root, "tsconfig.paths.json"), "utf8")).toBe(buildPathsFile(root).text);
  });
});
