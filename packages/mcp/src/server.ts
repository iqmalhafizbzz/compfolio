import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { extractSections, mergeRules } from "./merge";
import { searchPieces, type SearchHit } from "./search";
import type { ContentSource, PieceContent, PieceSummary, RuleLayer, TokensDoc } from "./sources/types";

const TOKEN_SECTIONS = ["Sizes", "Tokens and colour", "Surfaces and shadows", "Borders", "Focus"];

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] });
const failure = (value: string) => ({ ...text(value), isError: true });

/** Longest fence needed so the code inside can never close it. */
const fenced = (code: string, lang = "") => {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((m) => m.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${lang}\n${code.replace(/\n$/, "")}\n${fence}`;
};

const LANG: Record<string, string> = { ts: "ts", tsx: "tsx", css: "css", json: "json", md: "md" };
const langOf = (path: string) => LANG[path.split(".").pop() ?? ""] ?? "";

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** Up to five names near `query`: prefix or substring matches first, then the smallest edit distance. */
export function closeNames(query: string, names: string[], limit = 5): string[] {
  const q = query.toLowerCase();
  const related = names.filter((n) => n.startsWith(q) || n.includes(q) || (q.length > 2 && q.includes(n)));
  const byDistance = names
    .filter((n) => !related.includes(n))
    .map((n) => ({ n, d: distance(q, n) }))
    .filter(({ d }) => d <= Math.max(2, Math.floor(q.length / 3)))
    .sort((x, y) => x.d - y.d || x.n.localeCompare(y.n))
    .map(({ n }) => n);
  return [...related, ...byDistance].slice(0, limit);
}

/** The System pieces `piece` builds on, dependencies first, each once. Every non-system piece also builds on `tokens`. */
async function systemDeps(source: ContentSource, piece: PieceContent): Promise<PieceContent[]> {
  const seen = new Set<string>([piece.name]);
  const out: PieceContent[] = [];
  const visit = async (name: string): Promise<void> => {
    if (seen.has(name)) return;
    seen.add(name);
    const dep = await source.piece(name);
    if (!dep) return;
    // Follow ui -> ui chains too: a ui piece may reach a System piece only through another ui piece.
    for (const d of dep.registryDeps) await visit(d);
    if (dep.layer === "system") out.push(dep);
  };
  for (const d of piece.registryDeps) await visit(d);
  if (piece.layer !== "system") await visit("tokens");
  return out;
}

async function componentText(source: ContentSource, piece: PieceContent): Promise<string> {
  const layers: RuleLayer[] = [
    ...(await source.globalRules()),
    ...(await systemDeps(source, piece)).flatMap((d) => (d.agents ? [{ ...d.agents, label: `System notes: ${d.name}` }] : [])),
    ...(piece.agents ? [piece.agents] : []),
    ...(await source.overrides(piece.name)),
  ];
  const missing = piece.unavailable ?? "not available from this content source.";

  const files = piece.files
    ? piece.files.map((f) => `### ${f.path}\n\n${fenced(f.content, langOf(f.path))}`).join("\n\n")
    : `Source files ${missing}`;
  const examples = piece.examples
    ? piece.examples.length === 0
      ? "None."
      : piece.examples.map((e) => `### ${e.title} (${e.name})\n\n${fenced(e.code, "tsx")}`).join("\n\n")
    : `Examples ${missing}`;

  return [
    `# ${piece.name}`,
    `${piece.layer} / ${piece.status}. ${piece.description}`,
    ...(piece.unavailable ? [`> ${piece.unavailable}`] : []),
    mergeRules(layers),
    `## Meta\n\n${fenced(JSON.stringify(piece.meta, null, 2), "json")}`,
    `## Source files\n\n${files}`,
    `## Examples\n\n${examples}`,
  ].join("\n\n");
}

const refs = (value: string) => [...value.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]);
const cell = (value: string) => `\`${value.replace(/\|/g, "\\|")}\``;

function mapsTo(light: string, dark: string): string {
  const [l, d] = [refs(light), refs(dark)];
  if (l.length === 0 && d.length === 0) return "literal";
  const join = (r: string[]) => (r.length ? r.join(", ") : "literal");
  return l.join() === d.join() ? join(l) : `light ${join(l)}; dark ${join(d)}`;
}

function tokensText(doc: TokensDoc, global: RuleLayer[]): string {
  const colourRows = doc.colors.map((c) => `| \`--${c.name}\` | ${cell(c.light)} | ${cell(c.dark)} | ${mapsTo(c.light, c.dark)} |`);
  const radiusRows = Object.entries(doc.radius.scale).map(([k, f]) => `| \`--radius-${k}\` | \`calc(var(--radius) * ${f})\` |`);
  const zRows = Object.entries(doc.zIndex).map(([k, v]) => `| \`z-${k}\` | ${v} |`);
  const sections = extractSections(global.map((l) => l.markdown).join("\n"), TOKEN_SECTIONS);
  return [
    "# Tokens",
    ...(doc.note ? [`> ${doc.note}`] : []),
    "## Semantic colour tokens\n\nUse these, never raw palette steps. `Maps to` names the primitive or surface token each value is built from.",
    ["| Token | Light | Dark | Maps to |", "| --- | --- | --- | --- |", ...colourRows].join("\n"),
    `## Radius\n\n\`--radius\` is ${cell(doc.radius.base)}.`,
    ["| Token | Value |", "| --- | --- |", ...radiusRows].join("\n"),
    "## Z-index",
    ["| Utility | z-index |", "| --- | --- |", ...zRows].join("\n"),
    ...sections,
  ].join("\n\n");
}

function listText(pieces: PieceSummary[], notice: string | null): string {
  const note = notice ? `> ${notice}\n\n` : "";
  if (pieces.length === 0) return `${note}No components match.`;
  const rows = pieces.map((p) => `| ${p.name} | ${p.layer} | ${p.status} | ${p.description.replace(/\|/g, "\\|")} |`);
  return [`${note}${pieces.length} components`, "", "| Name | Layer | Status | Description |", "| --- | --- | --- | --- |", ...rows].join("\n");
}

function searchText(query: string, pieces: PieceSummary[], notice: string | null): string {
  const note = notice ? `> ${notice}\n\n` : "";
  const { matches, related } = searchPieces(query, pieces);
  if (matches.length + related.length === 0) return `${note}No components match "${query}". Use list_components to see every name.`;
  const table = (heading: string, hits: SearchHit[]) =>
    hits.length === 0
      ? []
      : [`## ${heading}`, ["| Name | Title | Layer | Why |", "| --- | --- | --- | --- |", ...hits.map((h) => `| ${h.name} | ${h.title} | ${h.layer} | ${h.why.replace(/\|/g, "\\|")} |`)].join("\n")];
  return [`${note}# Search: "${query}"`, ...table("Matches", matches), ...table("Related", related)].join("\n\n");
}

export function createServer(source: ContentSource): McpServer {
  const server = new McpServer({ name: "compfolio", version: "0.0.0" });

  server.registerTool(
    "list_components",
    {
      description: "List Compfolio components with layer, status and description, optionally filtered by layer or status.",
      inputSchema: {
        layer: z.enum(["system", "ui", "composite"]).optional().describe("Only pieces in this layer."),
        status: z.enum(["stock", "personalised", "experimental", "deprecated"]).optional().describe("Only pieces with this status."),
      },
    },
    async ({ layer, status }) =>
      text(listText((await source.list()).filter((p) => (!layer || p.layer === layer) && (!status || p.status === status)), (await source.notice?.()) ?? null)),
  );

  server.registerTool(
    "search_components",
    {
      description:
        "Find components by name, alternative name (keyword) or description, with small typo tolerance. Name hits come first under Matches; keyword, description and typo hits follow under Related, each with why it matched.",
      inputSchema: { query: z.string().describe('What to look for, e.g. "switch", "pill" or "modal".') },
    },
    async ({ query }) => text(searchText(query, await source.list(), (await source.notice?.()) ?? null)),
  );

  server.registerTool(
    "get_component",
    {
      description:
        "Everything needed to use one component: labelled rules (global, motion, System dependencies, the component, your overrides), then meta, source files and examples.",
      inputSchema: { name: z.string().describe("Component name, e.g. button.") },
    },
    async ({ name }) => {
      const piece = await source.piece(name);
      if (piece) return text(await componentText(source, piece));
      const close = closeNames(name, (await source.list()).map((p) => p.name));
      return failure(
        `No component named "${name}".${close.length ? ` Did you mean: ${close.join(", ")}?` : " Use list_components to see every name."}`,
      );
    },
  );

  server.registerTool(
    "get_tokens",
    {
      description: "Semantic colour tokens with light and dark values and the primitive each maps to, radius and z-index, and the rules on what to use when.",
      inputSchema: {},
    },
    async () => text(tokensText(await source.tokens(), await source.globalRules())),
  );

  server.registerTool(
    "get_rules",
    {
      description: "The library-wide rules (global and motion), merged with your global overrides.",
      inputSchema: {},
    },
    async () => text(mergeRules([...(await source.globalRules()), ...(await source.overrides())])),
  );

  return server;
}
