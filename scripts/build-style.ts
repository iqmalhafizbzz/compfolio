import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchShadcn } from "./lib/fetch-pinned";
import { listPieceDirs, readMeta } from "./lib/meta";
import { buildStyleCss, type PieceSheet } from "./lib/style-codemod";

const root = resolve(fileURLToPath(import.meta.url), "../..");
export const VEGA_PATH = "apps/v4/registry/styles/style-vega.css";
export const VEGA_FIXTURE = resolve(root, "scripts/fixtures/style-vega.css");

/**
 * Hook CSS a personalised piece owns: `<piece dir>/<name>.css`, found by convention. It is folded into style.css,
 * so it is not a shipped file. A same-named CSS the piece lists in meta.json `files` (e.g. system/surfaces) is
 * that shipped file, not hook CSS, and is skipped.
 */
export function collectPieceCss(from: string): PieceSheet[] {
  // Only ui/ and composites/: system pieces ship their own CSS through meta `files`.
  return listPieceDirs(from).filter((d) => !relative(from, d).startsWith("system")).flatMap((dir) => {
    const name = dir.split("/").pop()!;
    const file = join(dir, `${name}.css`);
    if (!existsSync(file) || readMeta(dir).files.some((f) => f.path === `${name}.css`)) return [];
    return [{ source: relative(from, file).split("\\").join("/"), css: readFileSync(file, "utf8") }];
  });
}

export function buildStyle(from: string, vega: string) {
  return buildStyleCss(vega, collectPieceCss(from));
}

async function main() {
  // The pinned Vega source is committed as a fixture so builds and tests run offline.
  // `--refresh` re-fetches it at the pinned SHA (only needed when SHADCN_SHA changes).
  if (process.argv.includes("--refresh")) writeFileSync(VEGA_FIXTURE, await fetchShadcn(VEGA_PATH));
  const { css, report } = buildStyle(root, readFileSync(VEGA_FIXTURE, "utf8"));
  writeFileSync(resolve(root, "system/tokens/style.css"), css);
  writeFileSync(resolve(root, "system/tokens/style-report.md"), report);
  console.log(`style.css: ${css.split("\n").length} lines`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
