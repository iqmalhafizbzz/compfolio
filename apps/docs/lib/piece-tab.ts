export type PieceTab = "playground" | "api" | "rules";

const ORDER: PieceTab[] = ["playground", "api", "rules"];

/** The tab a URL hash selects; an unknown or unavailable hash falls back to the first available tab. */
export function tabFromHash(hash: string, available: PieceTab[]): PieceTab {
  const wanted = hash.replace(/^#/, "");
  const match = available.find((t) => t === wanted);
  return match ?? available[0];
}

/** Tabs that have content, in display order. Playground shows for a playground or any example. */
export function availableTabs(p: { hasPlayground: boolean; hasExamples: boolean; hasApi: boolean; hasRules: boolean }): PieceTab[] {
  const has: Record<PieceTab, boolean> = {
    playground: p.hasPlayground || p.hasExamples,
    api: p.hasApi,
    rules: p.hasRules,
  };
  return ORDER.filter((t) => has[t]);
}

/** Tabs other than the default (Playground); each has a rule in globals.css and is read by the pre-paint script in layout.tsx. */
export const NON_DEFAULT_TABS = ["api", "rules"] as const;
/** Piece pages live under this path; the pre-paint script only reads a tab hash there. */
export const PIECE_PATH_PREFIX = "/c/";
