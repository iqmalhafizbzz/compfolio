/**
 * Keyword search over the piece catalog, shared by the docs ⌘K menu and the MCP `search_components` tool.
 * Pure and dependency-free so both can import it (the MCP consumer path must not import `apps/docs`).
 *
 * Tiers, best first; each piece appears once, under its best tier:
 *   0 exact name or title          -> Matches
 *   1 name or title prefix         -> Matches
 *   2 a later word of the name starts with the query -> Matches
 *   3 exact keyword                -> Related
 *   4 keyword prefix (or a keyword word's prefix) -> Related
 *   5 description words            -> Related
 *   6 fuzzy, only when nothing above matched: a name word or keyword within a small edit distance -> Related
 * Within a tier: smaller edit distance first (tier 6), then the shorter name ("tab" lists Tabs before Table), then by name.
 */

export type SearchEntry = { name: string; title: string; layer: string; description: string; keywords: string[] };

export type SearchHit = { name: string; title: string; layer: string; why: string };

export type SearchResult = { matches: SearchHit[]; related: SearchHit[] };

const MATCH_TIERS = 3;

/** Lowercase, hyphens and underscores as spaces, single spaces, trimmed. */
export const normalize = (value: string) => value.toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();

const words = (value: string) => value.split(/[^a-z0-9]+/).filter(Boolean);

/** Optimal string alignment distance: insert, delete, substitute, or swap two neighbours, each costing 1. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Typos allowed: none under 4 letters, 1 up to 6, 2 from 7. */
const allowedTypos = (q: string) => (q.length < 4 ? -1 : q.length < 7 ? 1 : 2);

type Score = { tier: number; distance: number; why: string };

type Prepared = { entry: SearchEntry; name: string; title: string; nameWords: string[]; keywords: { raw: string; norm: string }[]; descWords: string[] };

/** Tiers 0 to 5: name, keyword and description hits. */
function direct(q: string, qWords: string[], p: Prepared): Score | null {
  if (q === p.name || q === p.title) return { tier: 0, distance: 0, why: "exact name" };
  if (p.name.startsWith(q) || p.title.startsWith(q)) return { tier: 1, distance: 0, why: "name prefix" };
  if (q.length >= 2 && p.nameWords.some((w) => w.startsWith(q))) return { tier: 2, distance: 0, why: "in name" };

  const exact = p.keywords.find((k) => k.norm === q);
  if (exact) return { tier: 3, distance: 0, why: `keyword: ${exact.raw}` };
  if (q.length >= 2) {
    const prefix = p.keywords.find((k) => k.norm.startsWith(q) || words(k.norm).some((w) => w.startsWith(q)));
    if (prefix) return { tier: 4, distance: 0, why: `keyword: ${prefix.raw}` };
  }

  // Every query word (3+ letters) must be a whole description word ("switch" does not match "switched").
  if (qWords.every((w) => w.length >= 3)) {
    const found = qWords.map((t) => p.descWords.find((w) => w === t));
    if (found.every(Boolean)) return { tier: 5, distance: 0, why: `description: ${found.join(" ")}` };
  }
  return null;
}

/** Tier 6: the name, a name word or a keyword (or one of its words) within a small edit distance. */
function fuzzy(q: string, p: Prepared): Score | null {
  const max = allowedTypos(q);
  if (max < 0) return null;
  const targets = [p.name, p.title, ...p.nameWords, ...p.keywords.flatMap((k) => [k.norm, ...words(k.norm)])];
  let best: { distance: number; at: number } | null = null;
  for (let at = 0; at < targets.length; at++) {
    if (targets[at].length < 3) continue;
    const distance = editDistance(q, targets[at]);
    if (distance <= max && (!best || distance < best.distance)) best = { distance, at };
  }
  if (!best) return null;
  // A whole-name typo sorts before a name-word or keyword typo at the same distance: "dailog" is Dialog before Alert Dialog.
  return { tier: 6, distance: best.distance + (best.at < 2 ? 0 : 0.5), why: `close to: ${targets[best.at]}` };
}

/** Ranks `entries` against `query`: name hits under `matches`, keyword, description and typo hits under `related`. */
export function searchPieces(query: string, entries: SearchEntry[]): SearchResult {
  const q = normalize(query);
  if (!q) return { matches: [], related: [] };
  const qWords = words(q);

  // Words in more than a third of the descriptions ("from", "shadcn", "base") say nothing about one piece.
  const descWords = entries.map((e) => [...new Set(words(e.description.toLowerCase()).filter((w) => w.length >= 3))]);
  const frequency = new Map<string, number>();
  for (const ws of descWords) for (const w of ws) frequency.set(w, (frequency.get(w) ?? 0) + 1);
  const prepared: Prepared[] = entries.map((entry, i) => {
    const name = normalize(entry.name);
    const title = normalize(entry.title);
    return {
      entry,
      name,
      title,
      nameWords: [...new Set([...words(name), ...words(title)])],
      keywords: entry.keywords.map((k) => ({ raw: k, norm: normalize(k) })),
      descWords: descWords[i].filter((w) => (frequency.get(w) ?? 0) <= entries.length / 3),
    };
  });

  const score = (by: (p: Prepared) => Score | null) =>
    prepared.flatMap((p) => {
      const s = by(p);
      return s ? [{ hit: { name: p.entry.name, title: p.entry.title, layer: p.entry.layer, why: s.why }, ...s }] : [];
    });
  // Typo tolerance is a fallback: a real hit hides near-misses ("chat" finds Message, not Chart).
  let scored = score((p) => direct(q, qWords, p));
  if (scored.length === 0) scored = score((p) => fuzzy(q, p));

  scored.sort((a, b) => a.tier - b.tier || a.distance - b.distance || a.hit.name.length - b.hit.name.length || (a.hit.name < b.hit.name ? -1 : a.hit.name > b.hit.name ? 1 : 0));
  return {
    matches: scored.filter((s) => s.tier < MATCH_TIERS).map((s) => s.hit),
    related: scored.filter((s) => s.tier >= MATCH_TIERS).map((s) => s.hit),
  };
}
