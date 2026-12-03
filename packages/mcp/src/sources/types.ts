export type Layer = "system" | "ui" | "composite";

export type PieceSummary = {
  name: string;
  /** Display title, e.g. "Toggle Group"; the name when the source cannot tell. */
  title: string;
  layer: Layer;
  status: string;
  description: string;
  /** Alternative names for search (meta.json's shadcn `meta.keywords`); empty when unknown. */
  keywords: string[];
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
  /** Why `files` and `examples` are null, shown in their place. */
  unavailable?: string;
};

export type TokenColor = { name: string; light: string; dark: string };

export type TokensDoc = {
  colors: TokenColor[];
  radius: { base: string; scale: Record<string, number> };
  zIndex: Record<string, number>;
  /** Where these values came from, when that is not the repo itself. */
  note?: string;
};

export type Awaitable<T> = T | Promise<T>;

/** Where the server gets its content: the repo folders, or a consumer project plus the registry. */
export interface ContentSource {
  list(): Awaitable<PieceSummary[]>;
  piece(name: string): Awaitable<PieceContent | null>;
  /** `global` then `motion`. */
  globalRules(): Awaitable<RuleLayer[]>;
  /** The consumer's overrides: global first, then `<name>` when given. Missing files are skipped. */
  overrides(name?: string): Awaitable<RuleLayer[]>;
  tokens(): Awaitable<TokensDoc>;
  /** A caveat about this source as a whole (for example "registry not reachable"), or null. */
  notice?(): Awaitable<string | null>;
}
