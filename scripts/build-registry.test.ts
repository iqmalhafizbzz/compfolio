import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { order, pieces } from "../apps/docs/lib/generated/docs-data";
import { REGISTRY_DIR, buildRegistry, registryOutputs } from "./build-registry";

const repo = resolve(fileURLToPath(import.meta.url), "../..");
const reg = buildRegistry(repo);

describe("buildRegistry", () => {
  it("has one item per piece plus compfolio-rules", () => {
    expect([...reg.items.keys()].sort()).toEqual([...order, "compfolio-rules"].sort());
  });

  it("every item and the index parse with shadcn's schemas", () => {
    for (const item of reg.items.values()) expect(() => registryItemSchema.parse(item), item.name).not.toThrow();
    expect(() => registrySchema.parse(reg.index)).not.toThrow();
    expect(reg.index.name).toBe("compfolio");
    expect(reg.index.items.every((i) => !("content" in (i.files?.[0] ?? {})))).toBe(true);
  });

  it("button depends on namespaced items only", () => {
    const deps = reg.items.get("button")!.registryDependencies!;
    expect(deps).toEqual(expect.arrayContaining(["@compfolio/utils", "@compfolio/tokens", "@compfolio/compfolio-rules"]));
    for (const item of reg.items.values()) for (const d of item.registryDependencies ?? []) expect(d).toMatch(/^@compfolio\//);
    expect(new Set(deps).size).toBe(deps.length);
  });

  it("tokens does not depend on itself; system items skip tokens; rules has no deps", () => {
    expect(reg.items.get("tokens")!.registryDependencies).toEqual(["@compfolio/compfolio-rules"]);
    expect(reg.items.get("utils")!.registryDependencies).not.toContain("@compfolio/tokens");
    expect(reg.items.get("compfolio-rules")!.registryDependencies ?? []).toEqual([]);
  });

  it("button ships its source and rules, never examples", () => {
    const files = reg.items.get("button")!.files!;
    expect(files.find((f) => f.target === "components/ui/button.tsx")?.path).toBe("ui/button/button.tsx");
    expect(files.find((f) => f.target === ".compfolio/library/button.md")?.content).toBe(pieces["button"].agentsMd);
    for (const item of reg.items.values()) for (const f of item.files!) expect(f.path).not.toMatch(/\.examples\.tsx$/);
  });

  it("tokens uses the targets from meta.json", () => {
    const targets = reg.items.get("tokens")!.files!.map((f) => f.target);
    expect(targets).toEqual(expect.arrayContaining(["styles/primitives.css", "styles/semantic.css", "styles/style.css"]));
  });

  it("compfolio-rules carries the rules and the README", () => {
    const files = reg.items.get("compfolio-rules")!.files!;
    expect(files.map((f) => f.target).sort()).toEqual([".compfolio/README.md", ".compfolio/library/global.md", ".compfolio/library/motion.md"]);
    const readme = files.find((f) => f.target === ".compfolio/README.md")!.content!;
    expect(readme).toContain(".compfolio/overrides/");
    expect(readme).toContain("AGENTS.md");
  });

  it("examples json lists the same example names as docs data", () => {
    expect(reg.examples.get("button")!.examples.map((e) => e.name)).toEqual(pieces["button"].examples.map((e) => e.name));
    expect(reg.examples.has("compfolio-rules")).toBe(false);
  });
});

describe("committed registry files", () => {
  const out = registryOutputs(reg);
  it("every output equals the committed file", () => {
    for (const [path, text] of Object.entries(out)) expect(readFileSync(resolve(repo, path), "utf8"), path).toBe(text);
  });
  it("has no stale files in r/", () => {
    const dir = resolve(repo, REGISTRY_DIR);
    if (!existsSync(dir)) return;
    expect(readdirSync(dir).map((f) => `${REGISTRY_DIR}/${f}`).sort()).toEqual(Object.keys(out).sort());
  });
});
