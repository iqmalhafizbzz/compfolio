import { describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import stylelint from "stylelint";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { order, pieces } from "../apps/docs/lib/generated/docs-data";
import { createStyleMap } from "shadcn/utils";
import { LINT_ITEM, HOOK_ALLOW_LIST, REGISTRY_DIR, buildRegistry, hooksIn, registryOutputs } from "./build-registry";

const repo = resolve(fileURLToPath(import.meta.url), "../..");
const posixJoin = posix.join;
const reg = await buildRegistry(repo);

describe("style.css rule shape", () => {
  /** Hook rules that are intentionally empty. */
  const EMPTY_RULES = new Set([".cn-code-block-copy-button"]);
  const css = readFileSync(resolve(repo, "system/tokens/style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  // Top-level statements: `prelude { body }` or `prelude;`. Nested braces stay inside the body.
  function statements(src: string) {
    const out: { prelude: string; body: string }[] = [];
    let depth = 0;
    let start = 0;
    let bodyStart = -1;
    for (let i = 0; i < src.length; i++) {
      if (src[i] === "{") {
        if (depth++ === 0) bodyStart = i;
      } else if (src[i] === "}" && --depth === 0) {
        out.push({ prelude: src.slice(start, bodyStart).trim(), body: src.slice(bodyStart + 1, i) });
        start = i + 1;
      } else if (src[i] === ";" && depth === 0) start = i + 1;
    }
    return out;
  }

  it("every rule touching a .cn- class is a bare single-class rule made only of @apply", () => {
    const problems: string[] = [];
    let hookRules = 0;
    for (const { prelude, body } of statements(css)) {
      if (!`${prelude}${body}`.includes(".cn-")) continue;
      hookRules++;
      if (!/^\.cn-[a-z0-9-]+$/.test(prelude)) problems.push(`selector: ${prelude.replace(/\s+/g, " ")}`);
      else if (body.includes("{")) problems.push(`nested block in ${prelude}`);
      else {
        const decls = body.split(";").map((d) => d.trim()).filter(Boolean);
        if (decls.length === 0 && !EMPTY_RULES.has(prelude)) problems.push(`empty rule ${prelude}`);
        for (const d of decls) if (!d.startsWith("@apply ")) problems.push(`${prelude}: ${d}`);
      }
    }
    expect(hookRules).toBeGreaterThan(400);
    expect(problems).toEqual([]);
  });
});

describe("baked style hooks", () => {
  const styleMap = createStyleMap(readFileSync(resolve(repo, "system/tokens/style.css"), "utf8"));
  const shipped = [...reg.items.values()].flatMap((i) => (i.files ?? []).filter((f) => /\.tsx?$/.test(f.path)).map((f) => ({ item: i.name, file: f })));

  it("leaves no cn-* hook the CLI would strip in any shipped TS/TSX file", () => {
    const allowed = new Set(Object.values(HOOK_ALLOW_LIST).flat());
    const left = shipped.flatMap(({ item, file }) => hooksIn(file.content ?? "").filter((h) => !allowed.has(h)).map((h) => `${item}: ${file.path}: ${h}`));
    expect(left).toEqual([]);
  });

  it("every hook used by the repo sources has a style rule, or is on the documented allow-list", () => {
    const used = new Set<string>();
    for (const item of reg.items.values()) {
      for (const f of item.files ?? []) {
        if (!/\.tsx?$/.test(f.path)) continue;
        for (const h of hooksIn(readFileSync(resolve(repo, f.path), "utf8"))) used.add(h);
      }
    }
    expect(used.size).toBeGreaterThan(100);
    const allowed = new Set(Object.values(HOOK_ALLOW_LIST).flat());
    expect([...used].filter((h) => !(h in styleMap) && !allowed.has(h))).toEqual([]);
    // an allow-listed hook that gained a rule (or is no longer used) must come off the list
    expect([...allowed].filter((h) => h in styleMap || !used.has(h))).toEqual([]);
    for (const reason of Object.keys(HOOK_ALLOW_LIST)) expect(reason.length).toBeGreaterThan(20);
  });

  it("button.tsx ships with its hooks resolved to utility classes", () => {
    const code = reg.items.get("button")!.files!.find((f) => f.target === "components/ui/button.tsx")!.content!;
    expect(code).not.toContain("cn-button");
    expect(code).toContain("inline-flex");
  });
});

describe("buildRegistry", () => {
  it("has one item per piece plus compfolio-rules and lint", () => {
    expect([...reg.items.keys()].sort()).toEqual([...order, "compfolio-rules", "lint"].sort());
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

  it("the index homepage is the docs dev server", () => {
    expect(reg.index.homepage).toBe("http://localhost:3000");
  });

  it("every piece carries its layer and status in meta (the MCP consumer source lists from it)", () => {
    expect((reg.items.get("button") as { meta?: unknown }).meta).toEqual({ layer: "ui", status: "stock" });
    expect((reg.items.get("utils") as { meta?: unknown }).meta).toEqual({ layer: "system", status: expect.any(String) });
    expect((reg.items.get("compfolio-rules") as { meta?: unknown }).meta).toBeUndefined();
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

  it("compfolio-rules README tells how to wire in the lint config and turn a rule down", () => {
    const readme = reg.items.get("compfolio-rules")!.files!.find((f) => f.target === ".compfolio/README.md")!.content!;
    expect(readme).toContain("## Lint");
    expect(readme).toContain('import { consumerConfig } from "./.compfolio/library/lint/consumer.mjs"');
    expect(readme).toContain("...consumerConfig()");
    expect(readme).toContain('extends: ["./.compfolio/library/lint/stylelint.consumer.mjs"]');
    expect(readme).toContain('"compfolio/motion": "off"');
    expect(readme).toContain("after the spread");
  });

  it("examples json lists the same example names as docs data", () => {
    expect(reg.examples.get("button")!.examples.map((e) => e.name)).toEqual(pieces["button"].examples.map((e) => e.name));
    expect(reg.examples.has("compfolio-rules")).toBe(false);
  });
});

describe("the lint item", () => {
  const item = reg.items.get(LINT_ITEM)!;
  const lintDir = resolve(repo, "packages/lint");

  it("is schema-valid, named after its package, and needs the rules item", () => {
    expect(() => registryItemSchema.parse(item)).not.toThrow();
    expect(item.name).toBe("lint");
    expect(item.registryDependencies).toEqual(["@compfolio/compfolio-rules"]);
    expect(reg.index.items.map((i) => i.name)).toContain("lint");
    expect(reg.items.get("compfolio-rules")!.registryDependencies ?? []).toEqual([]);
  });

  it("installs only under .compfolio/library/lint/ (library-owned)", () => {
    expect(item.files!.length).toBeGreaterThan(0);
    for (const f of item.files!) expect(f.target, f.path).toMatch(/^\.compfolio\/library\/lint\/.+\.mjs$/);
    const targets = item.files!.map((f) => f.target);
    expect(targets).toEqual(expect.arrayContaining([".compfolio/library/lint/consumer.mjs", ".compfolio/library/lint/stylelint.consumer.mjs"]));
  });

  it("every relative import in a shipped file resolves to another shipped file", () => {
    const targets = new Set(item.files!.map((f) => f.target));
    for (const f of item.files!) {
      for (const [, spec] of f.content!.matchAll(/(?:\bfrom\s+|\bimport\s+|\bimport\(\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
        expect(spec, `${f.target}: relative imports end in .mjs`).toMatch(/\.mjs$/);
        const resolved = posixJoin(dirname(f.target!), spec);
        expect(targets.has(resolved), `${f.target} imports ${spec}`).toBe(true);
      }
    }
  });

  it("imports no repo-only module and needs no meta.json", () => {
    for (const f of item.files!) {
      const specs = [...f.content!.matchAll(/(?:\bfrom\s+|\bimport\s+|\bimport\(\s*|\brequire\()["']([^"']+)["']/g)].map((m) => m[1]);
      for (const spec of specs) {
        expect(spec, f.target).not.toMatch(/scripts\/|meta|scope|workspace|@compfolio\/|^\.\.\/\.\./);
        expect(spec.startsWith(".") || spec.startsWith("node:") || /^(?:@[\w-]+\/)?[\w-]+$/.test(spec), `${f.target}: ${spec}`).toBe(true);
      }
      expect(f.content, f.target).not.toContain("meta.json");
      expect(f.content, f.target).not.toMatch(/: (?:string|boolean)\b|\binterface\b|\bimport type\b/); // plain JavaScript
    }
  });

  it("declares exactly the npm packages the shipped files import, at the repo's versions", () => {
    const pkg = JSON.parse(readFileSync(resolve(lintDir, "package.json"), "utf8")).dependencies as Record<string, string>;
    const imported = new Set<string>();
    for (const f of item.files!) for (const m of f.content!.matchAll(/\bfrom\s+["']([^"'.][^"']*)["']/g)) if (!m[1].startsWith("node:")) imported.add(m[1]);
    expect(item.dependencies!.map((d) => d.replace(/@\^.*$/, "")).sort()).toEqual([...imported].sort());
    for (const dep of item.dependencies!) {
      const [, name, version] = dep.match(/^(.+)@\^(.+)$/)!;
      expect(pkg[name], name).toBe(version);
    }
  });

  it("ships the source's class rules and motion rule, not copies", async () => {
    const dir = mkdtempSync(resolve(tmpdir(), "compfolio-lint-item-"));
    try {
      for (const f of item.files!) {
        mkdirSync(dirname(resolve(dir, f.target!)), { recursive: true });
        writeFileSync(resolve(dir, f.target!), f.content!);
      }
      const shipped = await import(pathToFileURL(resolve(dir, ".compfolio/library/lint/class-rules.mjs")).href);
      const source = await import("../packages/lint/class-rules");
      expect(shipped.classRules).toEqual(source.classRules);
      const motion = await import(pathToFileURL(resolve(dir, ".compfolio/library/lint/rules/motion.mjs")).href);
      expect(Object.keys(motion.motion.meta.messages)).toEqual(Object.keys((await import("../packages/lint/rules/motion")).motion.meta!.messages!));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("ships the list of installed library files, so consumers ignore them", async () => {
    const f = item.files!.find((x) => x.target === ".compfolio/library/lint/library-files.mjs")!;
    const dir = mkdtempSync(resolve(tmpdir(), "compfolio-lint-lib-"));
    try {
      writeFileSync(resolve(dir, "library-files.mjs"), f.content!);
      const { libraryFiles } = (await import(pathToFileURL(resolve(dir, "library-files.mjs")).href)) as { libraryFiles: string[] };
      const targets = new Set<string>();
      for (const other of reg.items.values()) for (const t of other.files ?? []) if (t.target && !t.target.startsWith(".compfolio/")) targets.add(t.target);
      expect(libraryFiles).toEqual([...targets].sort());
      expect(libraryFiles).toEqual(expect.arrayContaining(["components/ui/button.tsx", "lib/utils.ts", "styles/semantic.css"]));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("the Stylelint variant, extended exactly as the README says, keeps the rules and skips the installed styles", async () => {
    const dir = realpathSync(mkdtempSync(resolve(tmpdir(), "compfolio-lint-css-")));
    try {
      for (const f of item.files!) {
        mkdirSync(dirname(resolve(dir, f.target!)), { recursive: true });
        writeFileSync(resolve(dir, f.target!), f.content!);
      }
      const readme = reg.items.get("compfolio-rules")!.files!.find((x) => x.target === ".compfolio/README.md")!.content!;
      const config = readme.match(/```js\n(export default \{\n {2}extends:[\s\S]*?)```/)![1];
      writeFileSync(resolve(dir, "stylelint.config.mjs"), config);
      const css = "a { color: #fff; }";
      const lint = async (file: string) => {
        mkdirSync(dirname(resolve(dir, file)), { recursive: true });
        writeFileSync(resolve(dir, file), css);
        return (await stylelint.lint({ files: file, cwd: dir })).results[0] ?? { ignored: true, warnings: [] };
      };
      expect((await lint("app/globals.css")).warnings).toHaveLength(1);
      for (const f of ["styles/semantic.css", "styles/primitives.css", "styles/style.css"]) expect((await lint(f)).ignored, f).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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
