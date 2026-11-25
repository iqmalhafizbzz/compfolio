import { writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listPieceDirs, readMeta, type Meta } from "./lib/meta";

export function genPaths(pieces: { dir: string; meta: Meta }[]): Record<string, [string]> {
  const paths: Record<string, [string]> = {};
  for (const { dir, meta } of pieces) {
    for (const file of meta.files) {
      const alias = "@/" + file.target.replace(/\.[^./]+$/, "");
      if (alias in paths) throw new Error(`duplicate alias ${alias} (${dir} and ${paths[alias][0]})`);
      paths[alias] = [`./${dir}/${file.path}`];
    }
  }
  return paths;
}

function main() {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const pieces = listPieceDirs(root).map((abs) => ({
    dir: relative(root, abs).split("\\").join("/"),
    meta: readMeta(abs),
  }));
  const config = { compilerOptions: { paths: genPaths(pieces) } };
  writeFileSync(resolve(root, "tsconfig.paths.json"), JSON.stringify(config, null, 2) + "\n");
  console.log(`tsconfig.paths.json: ${Object.keys(config.compilerOptions.paths).length} aliases`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
