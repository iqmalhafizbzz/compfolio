import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { demoteMarkdown } from "../apps/docs/lib/headings";
import { copyPrompt, installCommand } from "../apps/docs/lib/install";
import { order, pieces } from "../apps/docs/lib/generated/docs-data";
import type { PieceDoc } from "../apps/docs/lib/generated/docs-data";
import { props } from "../apps/docs/lib/generated/props";
import type { ComponentDoc } from "../apps/docs/lib/generated/props";

export const LLMS_DIR = "apps/docs/public";

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

function apiSection(doc: ComponentDoc): string {
  const lines = ["## API", ""];
  if (doc.props.length > 0) {
    lines.push("| Prop | Type | Default | Required |", "| --- | --- | --- | --- |");
    for (const p of doc.props) {
      lines.push(`| ${p.name} | \`${cell(p.type)}\` | ${p.defaultValue ? `\`${cell(p.defaultValue)}\`` : "-"} | ${p.required ? "Yes" : "No"} |`);
    }
  } else {
    lines.push("No props of its own.");
  }
  if (doc.inherits?.kind === "element") lines.push("", `Plus all <${doc.inherits.name}> props.`);
  else if (doc.inherits?.kind === "base-ui") lines.push("", `Plus all Base UI ${doc.inherits.name} props.`);
  return lines.join("\n");
}

export function genPieceMd(piece: PieceDoc, doc: ComponentDoc | null): string {
  const parts = [
    `# ${piece.title}`,
    `${piece.description}\n\nStatus: ${piece.status}`,
    `## Install\n\n\`\`\`bash\n${installCommand(piece.name)}\n\`\`\`\n\nPrompt: ${copyPrompt(piece.name, piece.title)}`,
    ...piece.examples.map((ex) => `## ${ex.title}\n\n\`\`\`tsx\n${ex.code.replace(/\n+$/, "")}\n\`\`\``),
  ];
  if (doc) parts.push(apiSection(doc));
  parts.push(`## Agent rules\n\n${demoteMarkdown(piece.agentsMd).trim()}`);
  return parts.join("\n\n") + "\n";
}

const LAYER_LABEL: Record<PieceDoc["layer"], string> = { system: "System", ui: "UI", composite: "Composites" };

export function genLlmsTxt(all: Record<string, PieceDoc>, names: string[]): string {
  const out = [
    "# Compfolio",
    "",
    "> Compfolio is a component library built on shadcn/ui and Base UI. Each page below is available as Markdown with install command, examples, props and agent rules.",
  ];
  for (const layer of ["system", "ui", "composite"] as const) {
    const items = names.filter((n) => all[n].layer === layer);
    if (!items.length) continue;
    out.push("", `## ${LAYER_LABEL[layer]}`, "");
    for (const n of items) out.push(`- [${all[n].title}](/c/${n}.md): ${all[n].description}`);
  }
  return out.join("\n") + "\n";
}

export function genLlmsFull(all: Record<string, PieceDoc>, docs: Record<string, ComponentDoc | null>, names: string[]): string {
  return names.map((n) => genPieceMd(all[n], docs[n] ?? null)).join("\n");
}

/** Repo-relative path -> file text for every generated output. */
export function buildOutputs(all: Record<string, PieceDoc>, docs: Record<string, ComponentDoc | null>, names: string[]): Record<string, string> {
  const out: Record<string, string> = {
    [`${LLMS_DIR}/llms.txt`]: genLlmsTxt(all, names),
    [`${LLMS_DIR}/llms-full.txt`]: genLlmsFull(all, docs, names),
  };
  for (const n of names) out[`${LLMS_DIR}/c/${n}.md`] = genPieceMd(all[n], docs[n] ?? null);
  return out;
}

function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const out = buildOutputs(pieces, props, order);
  const cDir = resolve(root, LLMS_DIR, "c");
  mkdirSync(cDir, { recursive: true });
  for (const f of readdirSync(cDir)) if (!(`${LLMS_DIR}/c/${f}` in out)) rmSync(resolve(cDir, f), { force: true });
  for (const [path, text] of Object.entries(out)) {
    const abs = resolve(root, path);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  console.log(`${LLMS_DIR}: llms.txt, llms-full.txt, ${order.length} pages`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
