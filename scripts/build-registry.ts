import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import type { z } from "zod";
import { buildDocsData } from "./gen-docs-data";
import { listPieceDirs, readMeta } from "./lib/meta";

export const REGISTRY_DIR = "apps/docs/public/r";
export const NAMESPACE = "@compfolio";
export const RULES_ITEM = "compfolio-rules";
const HOMEPAGE = "http://localhost:3100";
const ITEM_SCHEMA = "https://ui.shadcn.com/schema/registry-item.json";
const INDEX_SCHEMA = "https://ui.shadcn.com/schema/registry.json";
const LIBRARY = ".compfolio/library";

export type RegistryItem = z.infer<typeof registryItemSchema>;
export type Registry = z.infer<typeof registrySchema>;
export type ExamplesFile = { name: string; examples: { name: string; title: string; code: string }[] };

export const RULES_README = `# .compfolio

Compfolio keeps its agent rules in this folder.

## .compfolio/library/

Rules that ship with Compfolio: \`global.md\`, \`motion.md\`, and one \`<name>.md\` per installed piece. Compfolio overwrites this folder on every install or update, so do not edit it.

## .compfolio/overrides/

Yours. Put your own rules in \`overrides/global.md\` (applies everywhere) and \`overrides/<name>.md\` (applies to one piece). Compfolio never writes to this folder.

## Layer order

An agent reads the layers in this order, and a later layer wins when two disagree:

1. \`library/global.md\`
2. \`library/motion.md\`
3. the System pieces a piece depends on, \`library/<name>.md\`
4. the piece itself, \`library/<name>.md\`
5. \`overrides/global.md\`, then \`overrides/<name>.md\`

## Point your agent here

Add this line to your own \`AGENTS.md\` or \`CLAUDE.md\`:

\`\`\`md
Before using or changing a Compfolio component, read the rules in .compfolio/ (library/ first, then overrides/).
\`\`\`

## Styles

The install also writes the CSS files under \`styles/\`. Import them from your global CSS file. The paths below are relative to that file, so adjust them to where it lives (for example, from \`app/globals.css\` use \`../styles/primitives.css\`):

\`\`\`css
@import "../styles/primitives.css";
@import "../styles/semantic.css";
@import "../styles/style.css";
\`\`\`

Add an import for each other \`styles/*.css\` file that was installed.
`;

const posix = (p: string) => p.split(sep).join("/");
const ns = (name: string) => `${NAMESPACE}/${name}`;

type Built = { index: Registry; items: Map<string, RegistryItem>; examples: Map<string, ExamplesFile> };

export function buildRegistry(root: string): Built {
  const docs = buildDocsData(root);
  const items = new Map<string, RegistryItem>();
  const examples = new Map<string, ExamplesFile>();

  for (const dir of listPieceDirs(root)) {
    const meta = readMeta(dir);
    const rel = posix(relative(root, dir));
    const doc = docs.pieces[meta.name];

    const registryDependencies = [...meta.registryDeps.map(ns), ns(RULES_ITEM)];
    if (meta.layer !== "system") registryDependencies.push(ns("tokens"));

    const files: NonNullable<RegistryItem["files"]> = meta.files.map((f) => ({
      path: `${rel}/${f.path}`,
      type: f.type as never,
      target: f.target,
      content: readFileSync(resolve(dir, f.path), "utf8"),
    }));
    if (existsSync(resolve(dir, "AGENTS.md"))) {
      files.push({ path: `${rel}/AGENTS.md`, type: "registry:file", target: `${LIBRARY}/${meta.name}.md`, content: doc.agentsMd });
    }

    items.set(meta.name, {
      $schema: ITEM_SCHEMA,
      name: meta.name,
      type: meta.layer === "ui" ? "registry:ui" : meta.layer === "composite" ? "registry:block" : "registry:lib",
      title: doc.title,
      description: meta.description,
      dependencies: meta.deps,
      registryDependencies: [...new Set(registryDependencies)].filter((d) => d !== ns(meta.name)),
      files,
    } as RegistryItem);

    if (doc.examples.length > 0) examples.set(meta.name, { name: meta.name, examples: doc.examples });
  }

  const rules = (file: string) => ({
    path: `rules/${file}`,
    type: "registry:file" as const,
    target: `${LIBRARY}/${file}`,
    content: readFileSync(resolve(root, "rules", file), "utf8"),
  });
  items.set(RULES_ITEM, {
    $schema: ITEM_SCHEMA,
    name: RULES_ITEM,
    type: "registry:file",
    title: "Compfolio Rules",
    description: "Library-wide agent rules and the .compfolio/ README. Installed with every Compfolio piece.",
    files: [
      rules("global.md"),
      rules("motion.md"),
      { path: ".compfolio/README.md", type: "registry:file", target: ".compfolio/README.md", content: RULES_README },
    ],
  } as RegistryItem);

  const index = {
    $schema: INDEX_SCHEMA,
    name: "compfolio",
    homepage: HOMEPAGE,
    items: [...items.values()].map((item) => ({
      ...item,
      $schema: undefined,
      files: item.files?.map(({ content: _content, ...file }) => file),
    })),
  } as Registry;

  for (const item of items.values()) registryItemSchema.parse(item);
  registrySchema.parse(index);
  return { index, items, examples };
}

const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

/** Repo-relative path -> file text for every generated output. */
export function registryOutputs({ index, items, examples }: Built): Record<string, string> {
  const out: Record<string, string> = { [`${REGISTRY_DIR}/registry.json`]: json(index) };
  for (const [name, item] of items) out[`${REGISTRY_DIR}/${name}.json`] = json(item);
  for (const [name, file] of examples) out[`${REGISTRY_DIR}/${name}.examples.json`] = json(file);
  return out;
}

function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const out = registryOutputs(buildRegistry(root));
  const dir = resolve(root, REGISTRY_DIR);
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (!(`${REGISTRY_DIR}/${f}` in out)) rmSync(resolve(dir, f), { recursive: true, force: true });
  for (const [path, text] of Object.entries(out)) {
    const abs = resolve(root, path);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  console.log(`${REGISTRY_DIR}: registry.json, ${Object.keys(out).length - 1} item files`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
