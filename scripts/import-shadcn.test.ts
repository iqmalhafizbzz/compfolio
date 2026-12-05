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
import { KEEP_LOCAL_EXAMPLE, NO_UPSTREAM_EXAMPLE, deriveRegistryDeps, importShadcn, writeDirsAtomically } from "./import-shadcn";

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
    expect(result).toEqual({ written: ["button", "card"], skipped: [], modified: [] });

    expect(read("ui/card/card.tsx")).toContain('from "@/lib/utils"');
    expect(read("ui/card/card.tsx")).toContain('from "@/components/ui/button"');
    expect(read("ui/card/card.examples.tsx")).toContain("export function A()");
    expect(read("ui/card/AGENTS.md")).toMatch(/Status: stock/);

    const meta = JSON.parse(read("ui/card/meta.json"));
    expect(meta).toMatchObject({
      name: "card",
      layer: "ui",
      status: "stock",
      registryDeps: ["button", "utils"],
      links: { docs: "https://ui.shadcn.com/docs/components/base/card" },
      files: [{ path: "card.tsx", type: "registry:ui", target: "components/ui/card.tsx" }],
      // The hash is of the file as written (after the import transforms), so a later hand edit shows.
      upstream: { source: "shadcn", version: SHADCN_SHA, hash: createHash("sha256").update(read("ui/card/card.tsx")).digest("hex") },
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

  it("re-imports an unedited stock piece", async () => {
    await importShadcn({ root });
    files["ui/card.tsx"] = CARD_SRC.replace('"a"', '"b"');
    const result = await importShadcn({ root });
    expect(result).toEqual({ written: ["button", "card"], skipped: [], modified: [] });
    expect(read("ui/card/card.tsx")).toContain('cn("b")');
  });

  it("does not overwrite a stock piece edited by hand and reports it as locally modified", async () => {
    await importShadcn({ root });
    const edited = read("ui/card/card.tsx") + "// local edit\n";
    writeFileSync(join(root, "ui/card/card.tsx"), edited);
    const meta = read("ui/card/meta.json");
    files["ui/card.tsx"] = CARD_SRC.replace('"a"', '"b"');

    const result = await importShadcn({ root });
    expect(result).toEqual({ written: ["button"], skipped: [], modified: ["card"] });
    expect(read("ui/card/card.tsx")).toBe(edited);
    expect(read("ui/card/meta.json")).toBe(meta);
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

  it("keeps a piece's search keywords (meta.json's shadcn meta field) on re-import", async () => {
    await importShadcn({ root });
    const file = join(root, "ui/card/meta.json");
    writeFileSync(file, JSON.stringify({ ...JSON.parse(read("ui/card/meta.json")), meta: { keywords: ["panel", "tile"] } }, null, 2) + "\n");
    await importShadcn({ root });
    expect(JSON.parse(read("ui/card/meta.json")).meta).toEqual({ keywords: ["panel", "tile"] });
    expect(JSON.parse(read("ui/button/meta.json")).meta).toBeUndefined();
  });

  it("keeps a hand-written AGENTS.md on re-import but replaces the generated stub", async () => {
    await importShadcn({ root });
    expect(read("ui/card/AGENTS.md")).toContain("Imported from shadcn/ui");
    writeFileSync(join(root, "ui/card/AGENTS.md"), "# Card\n\nMine.\n");
    await importShadcn({ root });
    expect(read("ui/card/AGENTS.md")).toBe("# Card\n\nMine.\n");
    expect(read("ui/button/AGENTS.md")).toContain("Imported from shadcn/ui");
  });

  it("creates a system folder for a hook that a component imports", async () => {
    files["ui/card.tsx"] = `import { useIsMobile } from "@/registry/bases/base/hooks/use-mobile"\nexport const Card = () => useIsMobile()\n`;
    files["hooks/use-mobile.ts"] = `export function useIsMobile() { return false }\n`;
    await importShadcn({ root });
    expect(read("system/use-mobile/use-mobile.ts")).toContain("useIsMobile");
    expect(read("system/use-mobile/use-mobile.examples.tsx")).toContain("useIsMobile()");
    expect(read("system/use-mobile/use-mobile.examples.tsx")).toMatch(/^"use client"/);
    expect(JSON.parse(read("system/use-mobile/meta.json"))).toMatchObject({
      layer: "system",
      status: "stock",
      files: [{ path: "use-mobile.ts", type: "registry:hook", target: "hooks/use-mobile.ts" }],
      upstream: { source: "shadcn" },
    });
  });

  it("creates a system folder for a hook that only an example imports, including its lib dependency", async () => {
    files["examples/card-example.tsx"] = `import { useThing } from "@/registry/bases/base/hooks/use-thing"\n\nexport default function CardExample() {\n  return <A />\n}\n\nfunction A() {\n  return <p>{useThing()}</p>\n}\n`;
    files["hooks/use-thing.ts"] = `import { helper } from "@/registry/bases/base/lib/helper"\nexport function useThing() { return helper() }\n`;
    files["lib/helper.ts"] = `import { x } from "some-pkg"\nexport function helper() { return x }\n`;
    const result = await importShadcn({ root });
    expect(result.written).toEqual(["button", "card"]);
    expect(read("system/use-thing/use-thing.ts")).toContain('from "@/lib/helper"');
    expect(JSON.parse(read("system/helper/meta.json"))).toMatchObject({
      layer: "system",
      status: "stock",
      deps: ["some-pkg"],
      files: [{ path: "helper.ts", type: "registry:lib", target: "lib/helper.ts" }],
    });
    expect(read("system/use-thing/use-thing.examples.tsx")).toContain("useThing()");
    expect(read("system/helper/AGENTS.md")).toMatch(/Status: stock/);
    expect(read("system/helper/helper.examples.tsx")).toContain("export function Default()");
  });

  it("does not call a hook that requires arguments in its generated example", async () => {
    files["ui/card.tsx"] = `import { useThing } from "@/registry/bases/base/hooks/use-thing"\nexport const Card = () => useThing("a")\n`;
    files["hooks/use-thing.ts"] = `export function useThing(value: string) { return value }\n`;
    await importShadcn({ root });
    const example = read("system/use-thing/use-thing.examples.tsx");
    expect(example).not.toContain("useThing(");
    expect(example).toContain("useThing.name");
  });

  it("keeps a hand-written example for KEEP_LOCAL_EXAMPLE items and does not scan upstream for it", async () => {
    expect(["message", "message-scroller", "trace"].every((n) => KEEP_LOCAL_EXAMPLE.has(n))).toBe(true);
    files["ui/_registry.ts"] = registry(item("message"));
    files["ui/message.tsx"] = BUTTON_SRC;
    files["examples/message-example.tsx"] = `import { createChat } from "@/registry/bases/base/lib/ai"\n\nexport default function MessageExample() {\n  return <A />\n}\n\nfunction A() {\n  return null\n}\n`;
    await expect(importShadcn({ root })).rejects.toThrow(/lib\/ai/);
    mkdirSync(join(root, "ui/message"), { recursive: true });
    const local = "export function Static() {\n  return null\n}\n";
    writeFileSync(join(root, "ui/message/message.examples.tsx"), local);
    await importShadcn({ root });
    expect(read("ui/message/message.examples.tsx")).toBe(local);
    expect(existsSync(join(root, "system/ai"))).toBe(false);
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

describe("deriveRegistryDeps", () => {
  it("adds the pieces that provide @/lib and @/hooks imports, keeping declared deps", () => {
    const src = `import { cn } from "@/lib/utils"\nimport { useIsMobile } from "@/hooks/use-mobile"\nimport { Button } from "@/components/ui/button"\n`;
    expect(deriveRegistryDeps(src, ["button", "separator"])).toEqual(["button", "separator", "utils", "use-mobile"]);
  });

  it("does not duplicate and adds ui imports missing from the declared list", () => {
    const src = `import { cn } from "@/lib/utils"\nimport { Input } from "@/components/ui/input"\n`;
    expect(deriveRegistryDeps(src, ["utils"])).toEqual(["utils", "input"]);
  });
});
