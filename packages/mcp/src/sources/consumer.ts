import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ContentSource, Layer, PieceContent, PieceExample, PieceSummary, RuleLayer, TokensDoc } from "./types";

export type ConsumerSourceOptions = {
  /** The project that installed Compfolio: `.compfolio/library/` and `.compfolio/overrides/` live here. */
  cwd: string;
  /** Base URL of the registry, without `/r`. */
  registry: string;
  /** Per-request timeout. */
  timeoutMs?: number;
};

type RegistryFile = { path: string; type?: string; target?: string; content?: string };
type RegistryItem = {
  name: string;
  type: string;
  title?: string;
  description?: string;
  dependencies?: string[];
  registryDependencies?: string[];
  meta?: { layer?: Layer; status?: string; keywords?: unknown };
  files?: RegistryFile[];
};

const isItem = (value: unknown) => {
  const v = value as { name?: unknown; files?: unknown } | null;
  return typeof v?.name === "string" && (v.files === undefined || Array.isArray(v.files));
};
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const RULES_ITEM = "compfolio-rules";
const LAYER_BY_TYPE: Record<string, Layer> = { "registry:ui": "ui", "registry:block": "composite", "registry:lib": "system" };

/** The registry item's `meta.keywords`, keeping only strings (the registry is remote data). */
const keywordsOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter((k): k is string => typeof k === "string") : []);

/** Top-level comma split of `a, b` (commas inside parentheses stay). */
function splitPair(value: string): [string, string] | null {
  let depth = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (value[i] === "," && depth === 0) return [value.slice(0, i).trim(), value.slice(i + 1).trim()];
  }
  return null;
}

/** Reads the generated `semantic.css` (colours in `:root, .light, .dark` plus the brand block, `--radius*`, `@utility z-*`). */
export function parseSemanticCss(css: string): Omit<TokensDoc, "note"> {
  const colors: TokensDoc["colors"] = [];
  const radius: TokensDoc["radius"] = { base: "", scale: {} };
  const zIndex: Record<string, number> = {};
  const decl = (block: string) => [...block.matchAll(/^\s*--([\w-]+):\s*(.+?);\s*$/gm)].map((m) => [m[1], m[2]] as const);

  for (const block of css.matchAll(/(?:^|\n)(?::root|\.light|\.dark)[^{}]*\{([^{}]*)\}/g)) {
    for (const [name, value] of decl(block[1])) {
      if (name === "radius") {
        radius.base = value;
        continue;
      }
      const pair = /^light-dark\((.*)\)$/s.exec(value);
      const [light, dark] = (pair && splitPair(pair[1])) || [value, value];
      const at = colors.findIndex((c) => c.name === name);
      if (at >= 0) colors.splice(at, 1);
      colors.push({ name, light, dark });
    }
  }
  for (const m of css.matchAll(/--radius-([\w-]+):\s*calc\(var\(--radius\)\s*\*\s*([\d.]+)\)/g)) radius.scale[m[1]] = Number(m[2]);
  for (const m of css.matchAll(/@utility z-([\w-]+)\s*\{\s*z-index:\s*(\d+)/g)) zIndex[m[1]] = Number(m[2]);
  return { colors, radius, zIndex };
}

export function createConsumerSource({ cwd, registry, timeoutMs = 3000 }: ConsumerSourceOptions): ContentSource {
  const base = registry.replace(/\/+$/, "");
  const library = join(cwd, ".compfolio/library");
  const cache = new Map<string, Promise<unknown>>();

  /** GET `<registry>/r/<file>`: the parsed JSON, "missing" on 404, "unreachable" on any other failure. Successes are cached; failures are retried. */
  function fetchJson<T>(file: string, valid: (value: unknown) => boolean): Promise<T | "missing" | "unreachable"> {
    const hit = cache.get(file);
    if (hit) return hit as Promise<T | "missing">;
    const request = (async () => {
      try {
        const res = await fetch(`${base}/r/${file}`, { signal: AbortSignal.timeout(timeoutMs) });
        if (res.status === 404) return "missing" as const;
        if (!res.ok) return "unreachable" as const;
        const data = await res.json();
        // A 200 with the wrong shape (some other server on the port) counts as unreachable.
        return valid(data) ? (data as T) : ("unreachable" as const);
      } catch {
        return "unreachable" as const;
      }
    })();
    cache.set(file, request);
    void request.then((r) => r === "unreachable" && cache.delete(file));
    return request;
  }

  const unreachable = `registry at ${base} not reachable`;
  const readLayer = (label: string, rel: string): RuleLayer[] => {
    const abs = join(cwd, rel);
    return existsSync(abs) ? [{ label, source: rel, markdown: readFileSync(abs, "utf8") }] : [];
  };

  const index = () => fetchJson<{ items: RegistryItem[] }>("registry.json", (v) => Array.isArray((v as { items?: unknown } | null)?.items));
  const localNames = () =>
    existsSync(library)
      ? readdirSync(library)
          .filter((f) => f.endsWith(".md"))
          .map((f) => f.slice(0, -3))
          .filter((n) => NAME.test(n))
      : [];

  const summary = (item: RegistryItem): PieceSummary => ({
    name: item.name,
    title: item.title ?? item.name,
    layer: item.meta?.layer ?? LAYER_BY_TYPE[item.type] ?? "ui",
    status: item.meta?.status ?? "unknown",
    description: item.description ?? "",
    keywords: keywordsOf(item.meta?.keywords),
  });

  async function list(): Promise<PieceSummary[]> {
    const res = await index();
    if (typeof res === "string") {
      return localNames().map((name) => ({
        name,
        title: name,
        layer: "ui" as const,
        status: "unknown",
        description: "(registry not reachable: layer, status and description unknown)",
        keywords: [],
      }));
    }
    return res.items.filter((i) => i.type !== "registry:file" && i.name !== RULES_ITEM).map(summary);
  }

  /** Only names the registry lists, or `library/` holds, may reach a file read or a URL. */
  async function known(name: string): Promise<boolean> {
    if (!NAME.test(name)) return false;
    return (await list()).some((p) => p.name === name);
  }

  return {
    list,

    async notice() {
      const res = await index();
      return typeof res === "string"
        ? `Registry at ${base} not reachable: listing the pieces found in .compfolio/library/ instead; layer, status and description are unknown.`
        : null;
    },

    async piece(name): Promise<PieceContent | null> {
      if (!(await known(name))) return null;
      const agents = readLayer(`Component rules: ${name}`, `.compfolio/library/${name}.md`)[0] ?? null;
      const item = await fetchJson<RegistryItem>(`${name}.json`, isItem);
      if (typeof item === "string") {
        return {
          name,
          title: name,
          layer: "ui",
          status: "unknown",
          description: "",
          keywords: [],
          registryDeps: [],
          agents,
          meta: {},
          files: null,
          examples: null,
          unavailable: `Source and examples unavailable: ${unreachable}. Layer, status, description and System notes are unknown too; the rules below come from this project's .compfolio/.`,
        };
      }
      const rulesTarget = `.compfolio/library/${name}.md`;
      const files = (item.files ?? []).filter((f) => f.target !== rulesTarget);
      const examples = await fetchJson<{ examples: PieceExample[] }>(`${name}.examples.json`, (v) => Array.isArray((v as { examples?: unknown } | null)?.examples));
      return {
        ...summary(item),
        registryDeps: (item.registryDependencies ?? []).filter((d) => d.startsWith("@compfolio/")).map((d) => d.slice("@compfolio/".length)).filter((d) => d !== RULES_ITEM),
        agents,
        meta: {
          name: item.name,
          type: item.type,
          title: item.title,
          description: item.description,
          dependencies: item.dependencies ?? [],
          registryDependencies: item.registryDependencies ?? [],
          files: files.map(({ content: _content, ...rest }) => rest),
        },
        files: files.map((f) => ({ path: f.target ?? f.path, content: f.content ?? "" })),
        // No examples file means the piece has none; only an unreachable registry leaves them unknown.
        examples: typeof examples === "string" ? (examples === "missing" ? [] : null) : examples.examples,
        ...(typeof examples === "string" && examples === "unreachable" ? { unavailable: `Examples unavailable: ${unreachable}.` } : {}),
      };
    },

    globalRules() {
      return [...readLayer("Library global", ".compfolio/library/rules/global.md"), ...readLayer("Library motion", ".compfolio/library/rules/motion.md")];
    },

    overrides(name) {
      const layer = (file: string, label: string) => readLayer(label, `.compfolio/overrides/${file}`);
      return [...layer("global.md", "Your overrides: global"), ...(name && NAME.test(name) ? layer(`${name}.md`, `Your overrides: ${name}`) : [])];
    },

    async tokens(): Promise<TokensDoc> {
      const item = await fetchJson<RegistryItem>("tokens.json", isItem);
      const fromRegistry = typeof item === "string" ? undefined : item.files?.find((f) => f.target === "styles/semantic.css")?.content;
      if (fromRegistry) {
        return { ...parseSemanticCss(fromRegistry), note: `Values parsed from the registry's tokens item (styles/semantic.css at ${base}).` };
      }
      for (const rel of ["styles/semantic.css", "src/styles/semantic.css", "app/styles/semantic.css"]) {
        const abs = join(cwd, rel);
        if (existsSync(abs)) {
          return { ...parseSemanticCss(readFileSync(abs, "utf8")), note: `Registry at ${base} not reachable: values parsed from this project's installed ${rel}.` };
        }
      }
      return {
        colors: [],
        radius: { base: "", scale: {} },
        zIndex: {},
        note: `Token values unavailable: ${unreachable} and no installed styles/semantic.css was found in the project. The rules below still apply.`,
      };
    },
  };
}
