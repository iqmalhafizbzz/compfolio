import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchShadcn } from "./lib/fetch-pinned";
import { buildStyleCss } from "./lib/style-codemod";

const root = resolve(fileURLToPath(import.meta.url), "../..");
export const VEGA_PATH = "apps/v4/registry/styles/style-vega.css";
export const VEGA_FIXTURE = resolve(root, "scripts/fixtures/style-vega.css");

async function main() {
  // The pinned Vega source is committed as a fixture so builds and tests run offline.
  // `--refresh` re-fetches it at the pinned SHA (only needed when SHADCN_SHA changes).
  if (process.argv.includes("--refresh")) writeFileSync(VEGA_FIXTURE, await fetchShadcn(VEGA_PATH));
  const { css, report } = buildStyleCss(readFileSync(VEGA_FIXTURE, "utf8"));
  writeFileSync(resolve(root, "system/tokens/style.css"), css);
  writeFileSync(resolve(root, "system/tokens/style-report.md"), report);
  console.log(`style.css: ${css.split("\n").length} lines`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
