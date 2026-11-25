import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listPieceDirs, readMeta, type Meta } from "./lib/meta";

export function genPaths(
  pieces: { dir: string; meta: Meta }[],
  extra: Record<string, string[]> = {},
): Record<string, string[]> {
  const paths: Record<string, string[]> = {};
  for (const { dir, meta } of pieces) {
    for (const file of meta.files) {
      const alias = "@/" + file.target.replace(/\.[^./]+$/, "");
      if (alias in paths) throw new Error(`duplicate alias ${alias} (${dir} and ${paths[alias][0]})`);
      paths[alias] = [`./${dir}/${file.path}`];
    }
  }
  for (const [alias, target] of Object.entries(extra)) {
    if (alias in paths) throw new Error(`duplicate alias ${alias} (paths.extra.json and ${paths[alias][0]})`);
    paths[alias] = target;
  }
  return paths;
}

/** The full text of tsconfig.paths.json for the repo at `root`. */
export function buildPathsFile(root: string): { text: string; count: number } {
  const pieces = listPieceDirs(root).map((abs) => ({
    dir: relative(root, abs).split("\\").join("/"),
    meta: readMeta(abs),
  }));
  const extraFile = resolve(root, "paths.extra.json");
  const extra = existsSync(extraFile) ? JSON.parse(readFileSync(extraFile, "utf8")) : {};
  const config = { compilerOptions: { paths: genPaths(pieces, extra) } };
  return { text: JSON.stringify(config, null, 2) + "\n", count: Object.keys(config.compilerOptions.paths).length };
}

function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const { text, count } = buildPathsFile(root);
  writeFileSync(resolve(root, "tsconfig.paths.json"), text);
  console.log(`tsconfig.paths.json: ${count} aliases`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
