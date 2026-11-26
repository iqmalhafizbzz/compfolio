export type Layer = "system" | "ui" | "composite";

export type PieceSummary = {
  name: string;
  layer: Layer;
  status: string;
  description: string;
};

/** One labelled block of rule Markdown. `source` is the path it came from, shown in the merged heading. */
export type RuleLayer = { label: string; source: string; markdown: string };

export type PieceExample = { name: string; title: string; code: string };

export type PieceContent = PieceSummary & {
  registryDeps: string[];
  /** The piece's own `AGENTS.md`, or null when it has none. */
  agents: RuleLayer | null;
  meta: Record<string, unknown>;
  /** Shipped source files, or null when this source cannot supply them. */
  files: { path: string; content: string }[] | null;
  /** Examples, or null when this source cannot supply them. */
  examples: PieceExample[] | null;
};

export type TokenColor = { name: string; light: string; dark: string };

export type TokensDoc = {
  colors: TokenColor[];
  radius: { base: string; scale: Record<string, number> };
  zIndex: Record<string, number>;
};

/** Where the server gets its content: the repo folders, or (later) a consumer project. */
export interface ContentSource {
  list(): PieceSummary[];
  piece(name: string): PieceContent | null;
  /** `rules/global.md` then `rules/motion.md`. */
  globalRules(): RuleLayer[];
  /** The consumer's overrides: global first, then `<name>` when given. Missing files are skipped. */
  overrides(name?: string): RuleLayer[];
  tokens(): TokensDoc;
}
