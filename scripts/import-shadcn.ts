import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, mkdtempSync, renameSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FetchError, SHADCN_BASE, SHADCN_SHA, fetchShadcn } from "./lib/fetch-pinned";
import { MetaSchema, readMeta, type Meta } from "./lib/meta";
import { collectDeps, convertExamples, replaceIconPlaceholders, rewriteImports } from "./lib/shadcn-transforms";

/** Items that upstream ships without an `examples/<name>-example.tsx`; they get a stub example. */
export const NO_UPSTREAM_EXAMPLE = new Set<string>(["direction"]);

/**
 * Items whose upstream example depends on app-level files that are not in `bases/base`
 * (`@/lib/ai`, `@/components/message-parts`). Compfolio ships its own static example instead;
 * an existing examples file is kept on re-import.
 */
export const KEEP_LOCAL_EXAMPLE = new Set<string>(["message", "message-scroller", "trace"]);

type RegistryItem = {
  name: string;
  type: string;
  registryDependencies?: string[];
  files?: { path: string; type: string }[];
  meta?: { links?: Record<string, string> };
};

type Files = Map<string, string>;

/**
 * Write every directory (keyed relative to `root`) via a temp dir, then swap each into place.
 * If anything fails, `root` is left exactly as it was.
 */
export function writeDirsAtomically(entries: Map<string, Files>, root: string): void {
  mkdirSync(root, { recursive: true });
  const tmp = mkdtempSync(join(root, ".import-"));
  const swapped: { target: string; backup: string | null }[] = [];
  const createdParents: string[] = [];
  try {
    for (const [dir, files] of entries) {
      mkdirSync(join(tmp, "new", dir), { recursive: true });
      for (const [name, content] of files) {
        const file = join(tmp, "new", dir, name);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, content);
      }
    }
    for (const dir of entries.keys()) {
      const target = join(root, dir);
      const parent = dirname(target);
      if (!existsSync(parent)) {
        mkdirSync(parent, { recursive: true });
        createdParents.push(parent);
      }
      let backup: string | null = null;
      if (existsSync(target)) {
        backup = join(tmp, "old", dir);
        mkdirSync(dirname(backup), { recursive: true });
        renameSync(target, backup);
      }
      swapped.push({ target, backup });
      renameSync(join(tmp, "new", dir), target);
    }
  } catch (err) {
    for (const { target, backup } of swapped.reverse()) {
      rmSync(target, { recursive: true, force: true });
      if (backup) renameSync(backup, target);
    }
    for (const parent of createdParents.reverse()) {
      try {
        rmdirSync(parent);
      } catch {
        /* not empty: leave it */
      }
    }
    throw err;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Evaluates shadcn's `ui/_registry.ts` with `new Function`. This is only safe because the source always comes from
 * `fetchShadcn`, which fetches a file at the pinned commit SHA; never pass it anything fetched from a moving ref.
 */
function parseRegistry(source: string): RegistryItem[] {
  const code = source
    .replace(/^import [^\n]*"shadcn\/schema"[^\n]*\n/m, "")
    .replace(/export const ui(?::[^=]+)? =/, "const ui =");
  const items = new Function(`${code}\nreturn ui`)() as RegistryItem[];
  if (!Array.isArray(items)) throw new Error("ui/_registry.ts did not evaluate to an array");
  return items;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const titleCase = (name: string) => name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const pascalCase = (name: string) => titleCase(name).replace(/ /g, "");

function isStockOrNew(root: string, group: "ui" | "system", name: string): boolean {
  const dir = join(root, group, name);
  return !existsSync(join(dir, "meta.json")) || readMeta(dir).status === "stock";
}

/**
 * A stock piece whose source no longer matches `upstream.hash` (the sha256 of the source the importer wrote) has been
 * edited by hand without flipping its status. Re-importing would silently drop those edits, so it is left alone and
 * reported for a manual merge.
 */
export function isLocallyModified(root: string, group: "ui" | "system", name: string): boolean {
  const dir = join(root, group, name);
  if (!existsSync(join(dir, "meta.json"))) return false;
  const meta = readMeta(dir);
  const file = meta.files[0] && join(dir, meta.files[0].path);
  if (meta.status !== "stock" || !meta.upstream || !file || !existsSync(file)) return false;
  return sha256(readFileSync(file, "utf8")) !== meta.upstream.hash;
}

/** Fields of an existing meta.json that are Compfolio's own and survive re-import: shadcn's free-form `meta` (search keywords). */
function keptFields(root: string, group: "ui" | "system", name: string): Pick<Meta, "meta"> {
  const dir = join(root, group, name);
  if (!existsSync(join(dir, "meta.json"))) return {};
  const { meta } = readMeta(dir);
  return meta ? { meta } : {};
}

function agentsStub(name: string, links: Record<string, string>): string {
  const lines = [
    `# ${titleCase(name)}`,
    "",
    "Status: stock",
    "",
    `Imported from shadcn/ui (Base UI) at ${SHADCN_SHA.slice(0, 7)}. Change \`status\` in meta.json when you edit it.`,
  ];
  const entries = Object.entries(links);
  if (entries.length) lines.push("", "## Links", "", ...entries.map(([k, v]) => `- ${k}: ${v}`));
  return lines.join("\n") + "\n";
}

const STUB_MARKER = "Imported from shadcn/ui (Base UI) at";

/** A hand-written AGENTS.md survives re-import; only the generated stub is replaced. */
function agentsFor(root: string, group: "ui" | "system", name: string, stub: string): string {
  const file = join(root, group, name, "AGENTS.md");
  if (existsSync(file)) {
    const existing = readFileSync(file, "utf8");
    if (!existing.includes(STUB_MARKER)) return existing;
  }
  return stub;
}

/** `source` is the file as written (after the import transforms), so `upstream.hash` can tell a hand-edited stock piece. */
function buildMeta(m: Partial<Meta> & Pick<Meta, "name" | "layer" | "files">, source: string): string {
  const meta = MetaSchema.parse({
    description: "",
    deps: [],
    registryDeps: [],
    status: "stock",
    lintExempt: [],
    figmaUrl: null,
    codeConnect: null,
    ...m,
    upstream: { source: "shadcn", version: SHADCN_SHA, hash: sha256(source) },
  });
  return JSON.stringify(meta, null, 2) + "\n";
}

async function fetchExample(name: string, root: string): Promise<string> {
  const existing = join(root, "ui", name, `${name}.examples.tsx`);
  if ((NO_UPSTREAM_EXAMPLE.has(name) || KEEP_LOCAL_EXAMPLE.has(name)) && existsSync(existing)) return readFileSync(existing, "utf8");
  const file = `examples/${name}-example.tsx`;
  try {
    const raw = await fetchShadcn(`${SHADCN_BASE}/${file}`);
    return convertExamples(replaceIconPlaceholders(rewriteImports(raw), file), file);
  } catch (err) {
    if (err instanceof FetchError && err.status === 404 && NO_UPSTREAM_EXAMPLE.has(name)) {
      const Name = pascalCase(name);
      return `import { ${Name} } from "@/components/ui/${name}"\n\nexport function Default() {\n  return <${Name} />\n}\n`;
    }
    throw err;
  }
}

/**
 * registryDeps holds bare registry item names, which are also folder names. Start from what
 * upstream declares, then add every piece the source imports: `@/components/ui/<x>` is `<x>`,
 * `@/lib/<x>` and `@/hooks/<x>` are the system piece `<x>` (`@/lib/utils` is `utils`).
 */
export function deriveRegistryDeps(source: string, declared: string[]): string[] {
  const deps = [...declared];
  for (const m of source.matchAll(/from "@\/(components\/ui|lib|hooks)\/([^"]+)"/g)) {
    if (!deps.includes(m[2])) deps.push(m[2]);
  }
  return deps;
}

const LOCAL_IMPORT = /from "@\/(hooks|lib)\/([^"]+)"/g;

type Support = { kind: "hooks" | "lib"; name: string; ext: string; raw: string };

/** Hook and lib files (other than `utils`) that the given sources import, followed transitively. */
async function fetchSupportFiles(sources: string[], seen: Map<string, Support>): Promise<void> {
  for (const src of sources) {
    for (const [, kind, name] of src.matchAll(LOCAL_IMPORT) as Iterable<RegExpMatchArray>) {
      if (kind === "lib" && name === "utils") continue;
      if (seen.has(name)) continue;
      let found: Support | undefined;
      for (const ext of ["ts", "tsx"]) {
        try {
          const raw = await fetchShadcn(`${SHADCN_BASE}/${kind}/${name}.${ext}`);
          found = { kind: kind as "hooks" | "lib", name, ext, raw };
          break;
        } catch (err) {
          if (!(err instanceof FetchError && err.status === 404)) throw err;
        }
      }
      if (!found) throw new FetchError(`${SHADCN_BASE}/${kind}/${name}.ts`, 404);
      seen.set(name, found);
      await fetchSupportFiles([rewriteImports(found.raw)], seen);
    }
  }
}

function supportFolder(s: Support, root: string): Files {
  const source = rewriteImports(s.raw);
  const hook = /export function (use\w+)\(([^)]*)\)/.exec(source);
  // Hooks that take arguments are only referenced: the importer cannot invent valid arguments.
  const example = hook
    ? `"use client"\n\nimport { ${hook[1]} } from "@/${s.kind}/${s.name}"\n\nexport function Default() {\n  ${
        hook[2].trim()
          ? `return <code>{${hook[1]}.name}</code>`
          : `const value = ${hook[1]}()\n  return <p>{String(value)}</p>`
      }\n}\n`
    : `export function Default() {\n  return <code>@/${s.kind}/${s.name}</code>\n}\n`;
  const file = `${s.name}.${s.ext}`;
  const meta = buildMeta(
    {
      name: s.name,
      layer: "system",
      description: `shadcn ${s.kind === "hooks" ? "hook" : "helper"} ${s.name}.`,
      deps: collectDeps(source),
      registryDeps: deriveRegistryDeps(source, []),
      files: [{ path: file, type: s.kind === "hooks" ? "registry:hook" : "registry:lib", target: `${s.kind}/${file}` }],
      ...keptFields(root, "system", s.name),
    },
    source,
  );
  return new Map([
    [file, source],
    [`${s.name}.examples.tsx`, example],
    ["meta.json", meta],
    ["AGENTS.md", agentsFor(root, "system", s.name, agentsStub(s.name, {}))],
  ]);
}

export async function importShadcn(opts: {
  root: string;
  only?: string[];
}): Promise<{ written: string[]; skipped: string[]; modified: string[] }> {
  const { root, only } = opts;
  const items = parseRegistry(await fetchShadcn(`${SHADCN_BASE}/ui/_registry.ts`)).filter(
    (i) => i.type === "registry:ui" && (!only || only.includes(i.name)),
  );

  const entries = new Map<string, Files>();
  const written: string[] = [];
  const skipped: string[] = [];
  const modified: string[] = [];
  const support = new Map<string, Support>();

  await Promise.all(
    items.map(async (item) => {
      const { name } = item;
      if (!item.files?.length || !isStockOrNew(root, "ui", name)) {
        skipped.push(name);
        return;
      }
      if (isLocallyModified(root, "ui", name)) {
        modified.push(name);
        return;
      }
      const [raw, example] = await Promise.all([
        fetchShadcn(`${SHADCN_BASE}/ui/${name}.tsx`),
        fetchExample(name, root),
      ]);
      const source = replaceIconPlaceholders(rewriteImports(raw), `ui/${name}.tsx`);
      await fetchSupportFiles([source, example], support);
      const links = item.meta?.links ?? {};
      entries.set(
        `ui/${name}`,
        new Map([
          [`${name}.tsx`, source],
          [`${name}.examples.tsx`, example],
          [
            "meta.json",
            buildMeta(
              {
                name,
                layer: "ui",
                description: `${titleCase(name)} from shadcn/ui (Base UI).`,
                deps: collectDeps(source),
                registryDeps: deriveRegistryDeps(source, item.registryDependencies ?? []),
                links,
                files: [{ path: `${name}.tsx`, type: "registry:ui", target: `components/ui/${name}.tsx` }],
                ...keptFields(root, "ui", name),
              },
              source,
            ),
          ],
          ["AGENTS.md", agentsFor(root, "ui", name, agentsStub(name, links))],
        ]),
      );
      written.push(name);
    }),
  );

  for (const s of support.values()) {
    if (!isStockOrNew(root, "system", s.name)) skipped.push(s.name);
    else if (isLocallyModified(root, "system", s.name)) modified.push(s.name);
    else entries.set(`system/${s.name}`, supportFolder(s, root));
  }

  writeDirsAtomically(entries, root);
  const order = items.map((i) => i.name);
  const byRegistry = (a: string, b: string) => order.indexOf(a) - order.indexOf(b);
  return { written: written.sort(byRegistry), skipped: skipped.sort(byRegistry), modified: modified.sort(byRegistry) };
}

async function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const only = process.argv.slice(2);
  const { written, skipped, modified } = await importShadcn({ root, only: only.length ? only : undefined });
  console.log(
    `import:shadcn @ ${SHADCN_SHA.slice(0, 7)}: ${written.length} written, ${skipped.length} skipped, ${modified.length} locally modified`,
  );
  if (skipped.length) console.log(`skipped: ${skipped.join(", ")}`);
  if (modified.length) console.log(`locally modified — merge by hand: ${modified.join(", ")}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
