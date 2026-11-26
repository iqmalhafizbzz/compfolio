import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { createStyleMap, transformStyle } from "shadcn/utils";
import type { z } from "zod";
import { buildDocsData } from "./gen-docs-data";
import { listPieceDirs, readMeta } from "./lib/meta";

export const REGISTRY_DIR = "apps/docs/public/r";
export const NAMESPACE = "@compfolio";
export const RULES_ITEM = "compfolio-rules";
export const LINT_ITEM = "lint";
const HOMEPAGE = "http://localhost:3000";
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

## Lint

You need \`eslint\` 9, \`typescript\`, \`stylelint\` and \`tailwindcss\` installed in your project (the lint config uses them as peers). Installing \`@compfolio/lint\` writes the lint config to \`.compfolio/library/lint/\` (Compfolio overwrites it on update). It checks your own files for the class rules, the motion rule and accessibility, all as errors.

Add it to your \`eslint.config.mjs\`, after your own entries:

\`\`\`js
import { consumerConfig } from "./.compfolio/library/lint/consumer.mjs";

export default [
  // ...your own config
  ...consumerConfig(),
];
\`\`\`

\`consumerConfig()\` skips the files Compfolio installed (they are Compfolio's and overwritten on update); pass \`consumerConfig({ lintLibrary: true })\` to lint them too. It reads your theme from \`app/globals.css\`. If your global CSS file is somewhere else, pass it: \`consumerConfig({ entryPoint: "src/styles/globals.css" })\`.

Turn a rule down or off in your own config, in an entry after the spread. This is yours, so an update never touches it:

\`\`\`js
export default [
  ...consumerConfig(),
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "compfolio/motion": "off",
      "better-tailwindcss/no-restricted-classes": "warn",
    },
  },
];
\`\`\`

For Stylelint, extend the config in your \`stylelint.config.mjs\`:

\`\`\`js
export default {
  extends: ["./.compfolio/library/lint/stylelint.consumer.mjs"],
};
\`\`\`
`;

/**
 * shadcn's CLI strips every `cn-*` class marker from installed sources (except cn-font-heading), so the registry
 * ships sources with the hooks already resolved through the style map built from style.css (what shadcn's own
 * registry build does). Hooks listed here have no style rule to resolve and are stripped by the CLI anyway.
 */
export const HOOK_ALLOW_LIST: Record<string, string[]> = {
  "empty rule in style.css (no declarations), so there is nothing to bake; the CLI strips the class": ["cn-code-block-copy-button"],
  "marker hook with no rule in style.css (shadcn's own Vega style has none either), so there is nothing to bake and the CLI's strip loses no styling": [
  "cn-accordion",
  "cn-accordion-trigger-icon",
  "cn-alert-dialog-action",
  "cn-alert-dialog-cancel",
  "cn-alert-dialog-footer",
  "cn-attachment-action",
  "cn-attachment-media-variant-icon",
  "cn-avatar-group",
  "cn-breadcrumb",
  "cn-calendar-caption",
  "cn-calendar-day-button",
  "cn-card-action",
  "cn-chart",
  "cn-code-block-code",
  "cn-code-block-line-variant-default",
  "cn-combobox-chip-indicator-icon",
  "cn-combobox-chip-input",
  "cn-combobox-clear",
  "cn-combobox-clear-icon",
  "cn-combobox-group",
  "cn-combobox-input",
  "cn-combobox-item-indicator-icon",
  "cn-command-item-indicator",
  "cn-context-menu-trigger",
  "cn-drawer-content-base",
  "cn-field-orientation-horizontal",
  "cn-field-orientation-responsive",
  "cn-field-orientation-vertical",
  "cn-input-group-button-size-sm",
  "cn-input-otp-caret",
  "cn-input-otp-input",
  "cn-marker-variant-default",
  "cn-message-scroller",
  "cn-message-scroller-button",
  "cn-message-scroller-item",
  "cn-message-scroller-viewport",
  "cn-native-select-wrapper",
  "cn-navigation-menu-item",
  "cn-pagination",
  "cn-pagination-link",
  "cn-pagination-next-text",
  "cn-pagination-previous-text",
  "cn-progress-root",
  "cn-questionnaire-choice-input",
  "cn-questionnaire-choice-label",
  "cn-questionnaire-choice-shortcut",
  "cn-questionnaire-next",
  "cn-questionnaire-previous",
  "cn-questionnaire-skip",
  "cn-questionnaire-submit",
  "cn-resizable-handle",
  "cn-resizable-panel-group",
  "cn-scroll-area",
  "cn-scroll-area-viewport",
  "cn-select-item-indicator-icon",
  "cn-sidebar-trigger",
  "cn-tabs-list-variant-default",
  "cn-tabs-list-variant-line",
  "cn-trace-collapsible",
  "cn-trace-description",
  "cn-trace-title",
  ],
  "shadcn's behaviour marker, consumed by the CLI's own rtl/menu transformers (not style hooks); Compfolio has no rule for it, so the final strip loses nothing": [
  "cn-menu-target",
  "cn-rtl-flip",
  ],
};
export const KEPT_MARKERS = new Set(["cn-font-heading"]);
/** The CLI's own rule for what it strips. */
export const HOOK_PATTERN = /\bcn-[a-z-]+\b/g;
const STRING_LITERAL = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
export const hooksIn = (code: string) => [...new Set(code.match(HOOK_PATTERN) ?? [])].filter((h) => !KEPT_MARKERS.has(h));

const posix = (p: string) => p.split(sep).join("/");
const ns = (name: string) => `${NAMESPACE}/${name}`;

const LINT_DIR = "packages/lint";
/** Files of `@compfolio/lint` a consumer needs at runtime (relative to packages/lint). */
const LINT_FILES = ["consumer.ts", "tailwind.ts", "class-rules.ts", "rules/motion.ts", "library-files.ts", "stylelint.config.js", "stylelint.consumer.js"];
/** Plain `.mjs` loads under any Node and any project `type`, so the consumer's config needs no TypeScript loader. */
const lintTarget = (file: string) => `${LIBRARY}/lint/${file.replace(/\.[tj]s$/, ".mjs")}`;

/** `stripTypeScriptTypes` is experimental and warns once per process; drop only that warning, only around this call. */
function stripTypes(source: string): string {
  const emit = process.emitWarning;
  process.emitWarning = ((warning: string | Error, ...rest: unknown[]) => {
    const message = typeof warning === "string" ? warning : warning.message;
    if (message.startsWith("stripTypeScriptTypes")) return;
    return (emit as (...a: unknown[]) => void).call(process, warning, ...rest);
  }) as typeof process.emitWarning;
  try {
    return stripTypeScriptTypes(source, { mode: "strip" }).replace(/[ \t]+$/gm, "");
  } finally {
    process.emitWarning = emit;
  }
}

/** Relative specifiers in `from "./x"`, `import "./x"` and `import("./x")` get `.mjs` (an existing `.ts`/`.js`/`.mjs` is replaced, never doubled). */
const RELATIVE_IMPORT = /(\bfrom\s+|\bimport\s+|\bimport\(\s*)(["'])(\.{1,2}\/[^"']+?)(?:\.(?:[tj]s|mjs))?\2/g;
const toMjs = (file: string, source: string) => (file.endsWith(".ts") ? stripTypes(source) : source).replace(RELATIVE_IMPORT, "$1$2$3.mjs$2");

/**
 * Every path an install of Compfolio pieces writes outside `.compfolio/` (each item's `files[].target`).
 * Those files are library-owned and overwritten on update, so the consumer config ignores them by default.
 */
function libraryTargets(items: Map<string, RegistryItem>): string[] {
  const targets = new Set<string>();
  for (const item of items.values()) for (const f of item.files ?? []) if (f.target && !f.target.startsWith(".compfolio/")) targets.add(f.target);
  return [...targets].sort();
}

/** `@compfolio/lint`: the consumer lint entry, shipped as plain JS with only the npm packages it imports as dependencies. */
function lintItem(root: string, items: Map<string, RegistryItem>): RegistryItem {
  const pkg = JSON.parse(readFileSync(resolve(root, LINT_DIR, "package.json"), "utf8")).dependencies as Record<string, string>;
  const dependencies = ["eslint-plugin-better-tailwindcss", "eslint-plugin-jsx-a11y", "typescript-eslint"].map((name) => {
    if (!/^\d+\.\d+\.\d+$/.test(pkg[name] ?? "")) throw new Error(`${name} must be pinned to an exact version in packages/lint/package.json, got ${pkg[name]}`);
    return `${name}@^${pkg[name]}`;
  });
  const libraryFiles = `// Generated by scripts/build-registry.ts: every file an install of Compfolio pieces writes. consumerConfig() ignores them.\nexport const libraryFiles = ${JSON.stringify(libraryTargets(items), null, 2)};\n`;
  return {
    $schema: ITEM_SCHEMA,
    name: LINT_ITEM,
    type: "registry:file",
    title: "Compfolio Lint",
    description: "ESLint and Stylelint config for your own files: the class rules, the motion rule and accessibility, all as errors.",
    dependencies,
    registryDependencies: [ns(RULES_ITEM)],
    files: LINT_FILES.map((file) => ({
      path: `${LINT_DIR}/${file}`,
      type: "registry:file" as const,
      target: lintTarget(file),
      content: file === "library-files.ts" ? libraryFiles : toMjs(file, readFileSync(resolve(root, LINT_DIR, file), "utf8")),
    })),
  } as RegistryItem;
}

type Built = { index: Registry; items: Map<string, RegistryItem>; examples: Map<string, ExamplesFile> };

export async function buildRegistry(root: string): Promise<Built> {
  const styleMap = createStyleMap(readFileSync(resolve(root, "system/tokens/style.css"), "utf8"));
  const bake = async (code: string) => {
    if (hooksIn(code).length === 0) return code;
    // transformStyle resolves className/cva/cn() strings; the second pass covers the forms it skips
    // (containerClassName, classNames objects, nested ternaries, the kept menu marker).
    // Only string literals are rewritten, so comments and identifiers are never touched.
    return (await transformStyle(code, { styleMap })).replace(STRING_LITERAL, (literal) =>
      literal.replace(HOOK_PATTERN, (hook) => {
        if (KEPT_MARKERS.has(hook) || !(hook in styleMap)) return hook;
        if (/["'`\\]/.test(styleMap[hook])) throw new Error(`cannot inline ${hook}: its utilities contain a quote`);
        return styleMap[hook];
      }),
    );
  };
  const docs = buildDocsData(root);
  const items = new Map<string, RegistryItem>();
  const examples = new Map<string, ExamplesFile>();

  for (const dir of listPieceDirs(root)) {
    const meta = readMeta(dir);
    const rel = posix(relative(root, dir));
    const doc = docs.pieces[meta.name];

    const registryDependencies = [...meta.registryDeps.map(ns), ns(RULES_ITEM)];
    if (meta.layer !== "system") registryDependencies.push(ns("tokens"));

    const files: NonNullable<RegistryItem["files"]> = [];
    for (const f of meta.files) {
      const source = readFileSync(resolve(dir, f.path), "utf8");
      const isCode = /\.tsx?$/.test(f.path);
      files.push({ path: `${rel}/${f.path}`, type: f.type as never, target: f.target, content: isCode ? await bake(source) : source });
    }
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
      meta: { layer: meta.layer, status: meta.status },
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

  items.set(LINT_ITEM, lintItem(root, items));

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

async function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const out = registryOutputs(await buildRegistry(root));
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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
