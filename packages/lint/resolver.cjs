// A minimal import resolver (eslint-plugin-import interface v2) for eslint-plugin-boundaries.
// Resolves relative imports and the exact `@/…` aliases listed in `<root>/tsconfig.paths.json`;
// packages stay unresolved. CommonJS because eslint-module-utils loads resolvers with require().
const { existsSync, readFileSync, statSync } = require("node:fs");
const { dirname, join, resolve } = require("node:path");

const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"];
const cache = new Map();

// Only exact aliases listed in tsconfig.paths.json resolve; an unlisted alias stays unclassified
// (`pnpm gen:paths` lists every piece). The cache follows the file's mtime so a long-lived ESLint
// (editor) picks up regenerated aliases.
function aliases(root) {
  let mtime = 0;
  try {
    mtime = statSync(join(root, "tsconfig.paths.json")).mtimeMs;
  } catch {
    // missing file
  }
  if (cache.get(root)?.mtime !== mtime) {
    let paths = {};
    try {
      paths = JSON.parse(readFileSync(join(root, "tsconfig.paths.json"), "utf8")).compilerOptions.paths ?? {};
    } catch {
      // no alias file: only relative imports resolve
    }
    cache.set(root, { mtime, paths });
  }
  return cache.get(root).paths;
}

function firstFile(base) {
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
}

exports.interfaceVersion = 2;
exports.resolve = function resolveImport(source, file, config) {
  const root = config.root;
  let base;
  if (source.startsWith(".")) base = resolve(dirname(file), source);
  else {
    const target = aliases(root)[source]?.[0];
    if (target) base = resolve(root, target);
  }
  const found = base && firstFile(base);
  return found ? { found: true, path: found } : { found: false };
};
