import { mkdirSync, mkdtempSync, readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/fetch-pinned", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/fetch-pinned")>()),
  fetchShadcn: vi.fn(),
}));

import { FetchError, SHADCN_BASE, SHADCN_SHA, fetchShadcn } from "./lib/fetch-pinned";
import { NO_UPSTREAM_EXAMPLE, importShadcn, writeDirsAtomically } from "./import-shadcn";

const item = (name: string, extra = "") => `  {
    name: "${name}",
    type: "registry:ui",${extra}
    files: [{ path: "ui/${name}.tsx", type: "registry:ui" }],
    meta: { links: { docs: "https://ui.shadcn.com/docs/components/base/${name}" } },
  },`;

const registry = (...items: string[]) =>
  `import { type Registry } from "shadcn/schema"\n\nexport const ui: Registry["items"] = [\n${items.join("\n")}\n]\n`;

const BUTTON_SRC = `import { cn } from "cn"\nexport function Button() { return <button className={cn("a")} /> }\n`;
const CARD_SRC = `import { cn } from "cn"\nimport { Button } from "@/registry/bases/base/ui/button"\nexport function Card() { return <div className={cn("a")}><Button /></div> }\n`;
const EXAMPLE = (n: string) =>
  `import { Example } from "@/registry/bases/base/components/example"\n\nexport default function ${n}Example() {\n  return <A />\n}\n\nfunction A() {\n  return <Example title="A" />\n}\n`;

let files: Record<string, string>;
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "import-shadcn-"));
  files = {
    "ui/_registry.ts": registry(item("button"), item("card", '\n    registryDependencies: ["button"],')),
    "ui/button.tsx": BUTTON_SRC,
    "ui/card.tsx": CARD_SRC,
    "examples/button-example.tsx": EXAMPLE("Button"),
    "examples/card-example.tsx": EXAMPLE("Card"),
  };
  vi.mocked(fetchShadcn).mockImplementation(async (path) => {
    const key = path.replace(`${SHADCN_BASE}/`, "");
    if (key in files) return files[key];
    throw new FetchError(path, 404);
  });
});

const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("importShadcn", () => {
  it("writes a folder per ui item with transformed sources and meta", async () => {
    const result = await importShadcn({ root });
    expect(result).toEqual({ written: ["button", "card"], skipped: [] });

    expect(read("ui/card/card.tsx")).toContain('from "@/lib/utils"');
    expect(read("ui/card/card.tsx")).toContain('from "@/components/ui/button"');
    expect(read("ui/card/card.examples.tsx")).toContain("export function A()");
    expect(read("ui/card/AGENTS.md")).toMatch(/Status: stock/);

    const meta = JSON.parse(read("ui/card/meta.json"));
    expect(meta).toMatchObject({
      name: "card",
      layer: "ui",
      status: "stock",
      registryDeps: ["button"],
      links: { docs: "https://ui.shadcn.com/docs/components/base/card" },
      files: [{ path: "card.tsx", type: "registry:ui", target: "components/ui/card.tsx" }],
      upstream: { source: "shadcn", version: SHADCN_SHA, hash: createHash("sha256").update(CARD_SRC).digest("hex") },
    });
    expect(meta.deps).toEqual([]);
  });

  it("skips components that are no longer stock and leaves their files byte-identical", async () => {
    mkdirSync(join(root, "ui/button"), { recursive: true });
    const meta = JSON.stringify({
      name: "button",
      layer: "ui",
      status: "personalised",
      description: "",
      deps: [],
      registryDeps: [],
      upstream: null,
      files: [],
      lintExempt: [],
      figmaUrl: null,
      codeConnect: null,
    });
    writeFileSync(join(root, "ui/button/meta.json"), meta);
    writeFileSync(join(root, "ui/button/button.tsx"), "// mine\n");

    const result = await importShadcn({ root });
    expect(result.skipped).toEqual(["button"]);
    expect(result.written).toEqual(["card"]);
    expect(read("ui/button/button.tsx")).toBe("// mine\n");
    expect(read("ui/button/meta.json")).toBe(meta);
  });

  it("rejects on a missing upstream example and leaves ui/ unchanged", async () => {
    delete files["examples/card-example.tsx"];
    await expect(importShadcn({ root })).rejects.toThrow(/card-example\.tsx/);
    expect(existsSync(join(root, "ui"))).toBe(false);
  });

  it("writes a stub example only for items listed in NO_UPSTREAM_EXAMPLE", async () => {
    expect(NO_UPSTREAM_EXAMPLE.has("direction")).toBe(true);
    files["ui/_registry.ts"] = registry(item("direction"));
    files["ui/direction.tsx"] = BUTTON_SRC;
    const result = await importShadcn({ root });
    expect(result.written).toEqual(["direction"]);
    const stub = read("ui/direction/direction.examples.tsx");
    expect(stub).toContain("export function Default()");
    expect(stub).toContain("<Direction />");
    expect(stub).toContain('from "@/components/ui/direction"');
  });

  it("keeps a hand-written example for a NO_UPSTREAM_EXAMPLE item on re-import", async () => {
    files["ui/_registry.ts"] = registry(item("direction"));
    files["ui/direction.tsx"] = BUTTON_SRC;
    await importShadcn({ root });
    const handWritten = "export function Real() {\n  return null\n}\n";
    writeFileSync(join(root, "ui/direction/direction.examples.tsx"), handWritten);
    await importShadcn({ root });
    expect(read("ui/direction/direction.examples.tsx")).toBe(handWritten);
  });

  it("creates a system folder for a hook that a component imports", async () => {
    files["ui/card.tsx"] = `import { useIsMobile } from "@/registry/bases/base/hooks/use-mobile"\nexport const Card = () => useIsMobile()\n`;
    files["hooks/use-mobile.ts"] = `export function useIsMobile() { return false }\n`;
    await importShadcn({ root });
    expect(read("system/use-mobile/use-mobile.ts")).toContain("useIsMobile");
    expect(read("system/use-mobile/use-mobile.examples.tsx")).toContain("useIsMobile()");
    expect(JSON.parse(read("system/use-mobile/meta.json"))).toMatchObject({
      layer: "system",
      status: "stock",
      files: [{ path: "use-mobile.ts", type: "registry:hook", target: "hooks/use-mobile.ts" }],
      upstream: { source: "shadcn" },
    });
  });

  it("honours `only`", async () => {
    const result = await importShadcn({ root, only: ["button"] });
    expect(result.written).toEqual(["button"]);
    expect(existsSync(join(root, "ui/card"))).toBe(false);
  });

  it("collects non-react package imports into meta.deps", async () => {
    files["ui/button.tsx"] = `import { cva } from "class-variance-authority"\nimport * as React from "react"\nexport const x = cva\n`;
    await importShadcn({ root });
    expect(JSON.parse(read("ui/button/meta.json")).deps).toEqual(["class-variance-authority"]);
  });
});

describe("writeDirsAtomically", () => {
  it("writes every directory", () => {
    writeDirsAtomically(new Map([["ui/a", new Map([["a.tsx", "A"]])], ["system/b", new Map([["b.ts", "B"]])]]), root);
    expect(read("ui/a/a.tsx")).toBe("A");
    expect(read("system/b/b.ts")).toBe("B");
    expect(readdirSync(root).sort()).toEqual(["system", "ui"]);
  });

  it("replaces an existing directory wholesale", () => {
    mkdirSync(join(root, "ui/a"), { recursive: true });
    writeFileSync(join(root, "ui/a/old.tsx"), "old");
    writeDirsAtomically(new Map([["ui/a", new Map([["new.tsx", "new"]])]]), root);
    expect(readdirSync(join(root, "ui/a"))).toEqual(["new.tsx"]);
  });

  it("leaves root unchanged when a write fails", () => {
    mkdirSync(join(root, "ui/a"), { recursive: true });
    writeFileSync(join(root, "ui/a/a.tsx"), "keep");
    const entries = new Map([
      ["ui/a", new Map([["a.tsx", "changed"]])],
      ["ui/b", new Map([["bad\0name.tsx", "x"]])],
    ]);
    expect(() => writeDirsAtomically(entries, root)).toThrow();
    expect(read("ui/a/a.tsx")).toBe("keep");
    expect(existsSync(join(root, "ui/b"))).toBe(false);
    expect(readdirSync(root)).toEqual(["ui"]);
  });
});
