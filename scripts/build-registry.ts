import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { dirname, isAbsolute, posix as posixPath, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { createStyleMap, transformStyle } from "shadcn/utils";
import type { z } from "zod";
import { buildDocsData } from "./gen-docs-data";
import { SITE_URL, shadcnCommand } from "../apps/docs/lib/install";
import { listPieceDirs, readMeta } from "./lib/meta";

export const REGISTRY_DIR = "apps/docs/public/r";
export const NAMESPACE = "@compfolio";
export const RULES_ITEM = "compfolio-rules";
export const LINT_ITEM = "lint";
const HOMEPAGE = SITE_URL;
const ITEM_SCHEMA = "https://ui.shadcn.com/schema/registry-item.json";
const INDEX_SCHEMA = "https://ui.shadcn.com/schema/registry.json";
const LIBRARY = ".compfolio/library";
/** Library-wide rules (`rules/global.md`, `rules/motion.md`), kept apart from the per-piece notes `<name>.md`. */
const LIBRARY_RULES = `${LIBRARY}/rules`;

export type RegistryItem = z.infer<typeof registryItemSchema>;
export type Registry = z.infer<typeof registrySchema>;
export type ExamplesFile = { name: string; examples: { name: string; title: string; code: string }[] };

/** The order `styles/*.css` is imported in: Tailwind and the primitives first, then the semantic tokens, the other System sheets, and Compfolio's own style rules last (the docs site uses the same order). */
export const STYLE_ORDER = ["primitives", "semantic", "motion", "reveal", "typography", "sizes", "surfaces", "scrollbars", "style"];

/** `.compfolio/README.md`: layers, overrides, the one line for the agent file, the styles to import, lint. `styles` are the installed `styles/<name>.css` names. */
export function rulesReadme(styles: string[]): string {
  const unknown = styles.filter((s) => !STYLE_ORDER.includes(s));
  if (unknown.length) throw new Error(`styles/${unknown[0]}.css is not in STYLE_ORDER (scripts/build-registry.ts): say where it goes in the import order`);
  const imports = STYLE_ORDER.filter((s) => styles.includes(s)).map((s) => `@import "../styles/${s}.css";`);
  return README_TEMPLATE.replace("{{STYLE_IMPORTS}}", imports.join("\n"));
}

/** The layer-order paragraph of `.compfolio/README.md`; the docs Rules page shows the same text. */
export const LAYERS_TEXT = `An agent reads the layers in this order, and a later layer wins when two disagree:

1. \`library/rules/global.md\`
2. \`library/rules/motion.md\`
3. the System pieces a piece depends on, \`library/<name>.md\`
4. the piece itself, \`library/<name>.md\`
5. \`overrides/global.md\`, then \`overrides/<name>.md\``;

const README_TEMPLATE = `# .compfolio

Compfolio keeps its agent rules in this folder.

## .compfolio/library/

Rules that ship with Compfolio: \`rules/global.md\` and \`rules/motion.md\` apply to the whole library, and each installed piece adds one \`<name>.md\` note. Compfolio overwrites this folder on every install or update, so do not edit it.

## .compfolio/overrides/

Yours. Put your own rules in \`overrides/global.md\` (applies everywhere) and \`overrides/<name>.md\` (applies to one piece). Compfolio never writes to this folder.

## Layer order

${LAYERS_TEXT}

## Point your agent here

Add this line to your own \`AGENTS.md\` or \`CLAUDE.md\`:

\`\`\`md
Before using or changing a Compfolio component, read the rules in .compfolio/ (library/ first, then overrides/).
\`\`\`

## Update

Run the same command again with \`--overwrite\`, for example \`${shadcnCommand("add @compfolio/<name> --overwrite")}\`. It refreshes \`library/\` and the installed files; your \`overrides/\` stay as they are.

## Styles

The install also writes the CSS files under \`styles/\`. Import them from your global CSS file, in this order. The paths below are relative to that file, so adjust them to where it lives (for example, from \`app/globals.css\` use \`../styles/primitives.css\`):

\`\`\`css
{{STYLE_IMPORTS}}
\`\`\`

\`primitives.css\` already imports \`tailwindcss\`, \`tw-animate-css\` and \`shadcn/tailwind.css\` (the data-state variants the components rely on), so replace your own \`@import "tailwindcss"\` and \`@import "shadcn/tailwind.css"\` lines with these instead of adding second copies. Import only the files that exist in your \`styles/\` folder: \`motion.css\`, \`surfaces.css\`, \`reveal.css\` and \`scrollbars.css\` arrive only with the pieces that use them.

## Lint

You need \`eslint\` 9, \`typescript\`, \`stylelint\` and \`tailwindcss\` installed in your project (the lint config uses them as peers). Installing \`@compfolio/lint\` writes the lint config to \`.compfolio/library/lint/\` (Compfolio overwrites it on update). It checks your own files for the class rules, the motion rule, the Card border rule and accessibility, all as errors.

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
/**
 * Custom properties a shipped file reads but that no Compfolio CSS file defines: Base UI sets them on the DOM at
 * runtime (positioner, panel, drawer and toast state) or a library writes them inline (Shiki). Keyed by reason.
 */
export const RUNTIME_VARS: Record<string, string[]> = {
  "Base UI sets these on the positioner/popup element at runtime (anchor geometry and transform origin)": [
    "--available-height",
    "--available-width",
    "--anchor-width",
    "--transform-origin",
  ],
  "Base UI sets the measured panel size on collapsible and accordion panels at runtime": ["--accordion-panel-height", "--collapsible-panel-height"],
  "Base UI sets the navigation menu's measured positioner and popup size at runtime": [
    "--positioner-height",
    "--positioner-width",
    "--popup-width",
    "--popup-height",
  ],
  "Base UI sets the drawer's stacking, snap and swipe state at runtime": [
    "--drawer-height",
    "--drawer-frontmost-height",
    "--nested-drawers",
    "--drawer-snap-point-offset",
    "--drawer-swipe-movement-x",
    "--drawer-swipe-movement-y",
    "--drawer-swipe-progress",
    "--drawer-swipe-strength",
  ],
  "Base UI sets the toast's stacking and swipe state at runtime": [
    "--toast-index",
    "--toast-height",
    "--toast-frontmost-height",
    "--toast-offset-y",
    "--toast-swipe-movement-x",
    "--toast-swipe-movement-y",
  ],
  "Shiki writes these inline on every highlighted token (dual light/dark themes)": ["--shiki-light", "--shiki-dark"],
};
/** The CSS the System pieces ship defines the custom properties baked classes read; this finds which piece defines which. */
const DEFINES_VAR = /(?<![\w-])(--[a-z][\w-]*)["']?\s*:/g;
/** `var(--x)` and Tailwind's `h-(--x)` shorthand; `fallback` is true for `var(--x, 0px)`. A `\(` is a regex literal, not a reference. */
const READS_VAR = /(?<!\\)\(\s*(--[a-z][\w-]*)\s*([,)])/g;
/** `--color-${key}:` style names built at runtime: the item defines every property with that prefix. */
const DYNAMIC_VAR = /(--[a-z][\w-]*)\$\{/g;
const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const isShippedCode = (f: { target?: string }) => /\.(tsx?|css)$/.test(f.target ?? "") && !(f.target ?? "").startsWith(".compfolio/");

export const KEPT_MARKERS = new Set(["cn-font-heading"]);
/** The CLI's own rule for what it strips. */
export const HOOK_PATTERN = /\bcn-[a-z-]+\b/g;
const STRING_LITERAL = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
export const hooksIn = (code: string) => [...new Set(code.match(HOOK_PATTERN) ?? [])].filter((h) => !KEPT_MARKERS.has(h));

const posix = (p: string) => p.split(sep).join("/");
const ns = (name: string) => `${NAMESPACE}/${name}`;

const LINT_DIR = "packages/lint";
/** Files of `@compfolio/lint` a consumer needs at runtime (relative to packages/lint). */
const LINT_FILES = ["consumer.ts", "tailwind.ts", "class-rules.ts", "rules/motion.ts", "rules/card-border.ts", "library-files.ts", "stylelint.config.js", "stylelint.consumer.js"];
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
    description: "ESLint and Stylelint config for your own files: the class rules, the motion rule, the Card border rule and accessibility, all as errors.",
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

/** `{ var -> piece }` for every custom property the pieces' shipped CSS defines, plus the Tailwind theme (which `primitives.css` imports). */
function cssProviders(root: string, items: Map<string, RegistryItem>): Map<string, string> {
  const providers = new Map<string, string>();
  const theme = createRequire(resolve(root, "package.json")).resolve("tailwindcss/theme.css");
  for (const m of readFileSync(theme, "utf8").matchAll(DEFINES_VAR)) providers.set(m[1], "tokens");
  for (const [name, item] of items) {
    for (const f of item.files ?? []) {
      if (!f.target?.endsWith(".css") || f.target.startsWith(".compfolio/")) continue;
      for (const m of withoutComments(f.content ?? "").matchAll(DEFINES_VAR)) {
        const prior = providers.get(m[1]);
        if (prior && prior !== name && prior !== "tokens") throw new Error(`${m[1]} is defined by two items' CSS: ${prior} and ${name}`);
        providers.set(m[1], name);
      }
    }
  }
  return providers;
}

/**
 * Adds `@compfolio/<piece>` for every System CSS piece that defines a custom property one of the item's shipped
 * files reads (so `button` brings `sizes.css` and `typography.css`). Properties the item sets itself and the
 * documented runtime ones (RUNTIME_VARS) need nothing; a property nothing defines and that has no CSS fallback throws.
 */
function addCssDependencies(root: string, items: Map<string, RegistryItem>, pieceNames: string[]) {
  const providers = cssProviders(root, items);
  const runtime = new Set(Object.values(RUNTIME_VARS).flat());
  for (const name of pieceNames) {
    const item = items.get(name)!;
    const files = (item.files ?? []).filter(isShippedCode).map((f) => withoutComments(f.content ?? ""));
    const own = new Set(files.flatMap((c) => [...c.matchAll(DEFINES_VAR)].map((m) => m[1])));
    const prefixes = files.flatMap((c) => [...c.matchAll(DYNAMIC_VAR)].map((m) => m[1]));
    const needs = new Set<string>();
    for (const c of files) {
      for (const [, v, tail] of c.matchAll(READS_VAR)) {
        const provider = providers.get(v);
        if (provider && provider !== name && !own.has(v)) needs.add(provider);
        else if (!provider && !own.has(v) && !runtime.has(v) && !prefixes.some((p) => v.startsWith(p)) && tail !== ",") {
          throw new Error(`${name} reads ${v}, which no Compfolio CSS defines, the item does not set, and RUNTIME_VARS does not list`);
        }
      }
    }
    const deps = new Set(item.registryDependencies ?? []);
    for (const piece of [...needs].sort()) deps.add(ns(piece));
    item.registryDependencies = [...deps].filter((d) => d !== ns(name));
  }
}

/** Names of the `styles/<name>.css` files an install can write. */
function installedStyles(items: Map<string, RegistryItem>): string[] {
  return [...new Set([...items.values()].flatMap((i) => (i.files ?? []).map((f) => f.target?.match(/^styles\/([\w-]+)\.css$/)?.[1]).filter((n): n is string => !!n)))];
}

/**
 * shadcn's free-form registry-item `meta`: the piece's own `meta` (search `keywords`) with `layer` and `status`,
 * which the MCP consumer source lists from. `layer` and `status` always come from meta.json's top level.
 */
export function registryMeta(meta: { layer: string; status: string; meta?: Record<string, unknown> }): Record<string, unknown> {
  return { ...meta.meta, layer: meta.layer, status: meta.status };
}

/** A piece's sidebar section as shadcn's registry-item `categories`, left out when the piece has none. */
export function categoriesField(meta: { categories?: string[] }): { categories?: string[] } {
  return meta.categories && meta.categories.length > 0 ? { categories: meta.categories } : {};
}

/** The path a `meta.files` entry reads, which must stay inside the piece's own folder. */
export function pieceFile(dir: string, path: string): string {
  const abs = resolve(dir, path);
  if (relative(dir, abs).startsWith("..") || isAbsolute(relative(dir, abs))) throw new Error(`${dir}: meta.files path "${path}" resolves outside the piece folder`);
  return abs;
}

/**
 * What an install must never do (spec §7.2): write the same file from two items, write the consumer's overrides
 * or their own AGENTS.md/CLAUDE.md, or collide with the library-wide `rules/` folder.
 */
export function assertRegistryTargets(items: Map<string, RegistryItem>) {
  const owner = new Map<string, string>();
  for (const [name, item] of items) {
    if (name === "rules") throw new Error(`a piece may not be named "rules": .compfolio/library/rules/ holds the library-wide rules`);
    for (const f of item.files ?? []) {
      const target = posixNormalize(f.target ?? "");
      if (!target) throw new Error(`${name}: ${f.path} has no target`);
      if (target.startsWith(".compfolio/overrides/")) throw new Error(`${name}: ${target} is in .compfolio/overrides/, which is the consumer's and never written`);
      if (target === "AGENTS.md" || target === "CLAUDE.md") throw new Error(`${name}: ${target} is the consumer's own agent file and never written`);
      const prior = owner.get(target);
      if (prior) throw new Error(`${target} is written by two files: ${prior} and ${name}`);
      owner.set(target, name);
    }
  }
}
const posixNormalize = (p: string) => posixPath.normalize(p).replace(/^\.\//, "");

function assertAcyclic(items: Map<string, RegistryItem>) {
  const done = new Set<string>();
  const visit = (name: string, path: string[]) => {
    if (done.has(name)) return;
    if (path.includes(name)) throw new Error(`registry dependency cycle: ${[...path.slice(path.indexOf(name)), name].join(" -> ")}`);
    for (const d of items.get(name)?.registryDependencies ?? []) visit(d.slice(NAMESPACE.length + 1), [...path, name]);
    done.add(name);
  };
  for (const name of items.keys()) visit(name, []);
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
      const source = readFileSync(pieceFile(dir, f.path), "utf8");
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
      meta: registryMeta(meta),
      ...categoriesField(meta),
      files,
    } as RegistryItem);

    if (doc.examples.length > 0) examples.set(meta.name, { name: meta.name, examples: doc.examples });
  }

  addCssDependencies(root, items, [...items.keys()]);

  const rules = (file: string) => ({
    path: `rules/${file}`,
    type: "registry:file" as const,
    target: `${LIBRARY_RULES}/${file}`,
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
      { path: ".compfolio/README.md", type: "registry:file", target: ".compfolio/README.md", content: rulesReadme(installedStyles(items)) },
    ],
  } as RegistryItem);

  items.set(LINT_ITEM, lintItem(root, items));
  assertRegistryTargets(items);
  assertAcyclic(items);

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
