import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDocsData, kebabTitle, type DocsData } from "../../../../scripts/gen-docs-data";
import { listPieceDirs, readMeta } from "../../../../scripts/lib/meta";
import { brand, brandColors, colors, radius, zIndex } from "../../../../system/tokens/token-values";
import type { ContentSource, PieceContent, PieceSummary, RuleLayer, TokensDoc } from "./types";

const posix = (p: string) => p.split(sep).join("/");

/** Walks up from this file to the folder that holds `pnpm-workspace.yaml`. */
export function findRepoRoot(from = dirname(fileURLToPath(import.meta.url))): string {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    if (dirname(dir) === dir) throw new Error(`No pnpm-workspace.yaml found above ${from}`);
  }
}

export type RepoSourceOptions = {
  /** The Compfolio repo. Defaults to the repo this file lives in. */
  root?: string;
  /** Where `.compfolio/overrides/` is looked for. Defaults to the server's working directory. */
  cwd?: string;
};

/** Reads the repo's piece folders and `rules/` directly. */
export function createRepoSource({ root = findRepoRoot(), cwd = process.cwd() }: RepoSourceOptions = {}): ContentSource {
  const dirs = new Map(listPieceDirs(root).map((dir) => [readMeta(dir).name, dir]));
  let docs: DocsData | undefined;
  const docsData = () => (docs ??= buildDocsData(root));

  const layerFrom = (label: string, abs: string, source: string): RuleLayer[] =>
    existsSync(abs) ? [{ label, source, markdown: readFileSync(abs, "utf8") }] : [];

  return {
    list(): PieceSummary[] {
      return [...dirs.values()].map((dir) => {
        const { name, layer, status, description, meta } = readMeta(dir);
        return { name, title: kebabTitle(name), layer, status, description, keywords: meta?.keywords ?? [] };
      });
    },

    piece(name): PieceContent | null {
      const dir = dirs.get(name);
      if (!dir) return null;
      const meta = readMeta(dir);
      const rel = posix(relative(root, dir));
      return {
        name: meta.name,
        title: kebabTitle(meta.name),
        layer: meta.layer,
        status: meta.status,
        description: meta.description,
        keywords: meta.meta?.keywords ?? [],
        registryDeps: meta.registryDeps,
        agents: layerFrom(`Component rules: ${name}`, join(dir, "AGENTS.md"), `${rel}/AGENTS.md`)[0] ?? null,
        meta,
        files: meta.files.map((f) => ({ path: f.path, content: readFileSync(join(dir, f.path), "utf8") })),
        examples: docsData().pieces[name]?.examples ?? [],
      };
    },

    globalRules() {
      return [
        ...layerFrom("Library global", join(root, "rules/global.md"), "rules/global.md"),
        ...layerFrom("Library motion", join(root, "rules/motion.md"), "rules/motion.md"),
      ];
    },

    overrides(name) {
      const dir = join(cwd, ".compfolio/overrides");
      const layer = (file: string, label: string) => layerFrom(label, join(dir, file), `.compfolio/overrides/${file}`);
      return [...layer("global.md", "Your overrides: global"), ...(name ? layer(`${name}.md`, `Your overrides: ${name}`) : [])];
    },

    tokens(): TokensDoc {
      return {
        colors: [
          ...Object.entries(colors).map(([name, v]) => ({ name, light: v.light, dark: v.dark })),
          ...Object.entries(brandColors(brand)).map(([name, v]) => ({ name, light: v, dark: v })),
        ],
        radius: { base: radius.base, scale: radius.scale },
        zIndex,
      };
    },
  };
}
