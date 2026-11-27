import { relative } from "node:path";
import { listPieceDirs, readMeta } from "../../scripts/lib/meta";

export interface LintScope {
  /** Files of pieces still `status: "stock"`: System rules warn here. */
  stock: string[];
  /** Everything authored: personalised/other pieces, composites, the docs app. System rules error here. */
  strict: string[];
  /** Generated or vendored paths ESLint never reads. */
  ignored: string[];
}

export const IGNORED = [
  "**/node_modules/**",
  "**/.next/**",
  "apps/docs/out/**",
  "**/.wrangler/**",
  ".superpowers/**",
  "test-results/**",
  "apps/docs/lib/generated/**",
  "apps/docs/lib/*-index.ts",
  "apps/docs/public/**",
  "scripts/fixtures/**",
  "**/*.css",
];

/** Globs (relative to `root`, posix) that decide how strict each file is, from each piece's `meta.json.status`. */
export function lintScope(root: string): LintScope {
  const stock: string[] = [];
  const strict: string[] = ["composites/**", "apps/docs/**"];
  for (const dir of listPieceDirs(root)) {
    const glob = `${relative(root, dir).split("\\").join("/")}/**`;
    if (glob.startsWith("composites/")) continue; // covered by `composites/**`
    (readMeta(dir).status === "stock" ? stock : strict).push(glob);
  }
  return { stock, strict, ignored: [...IGNORED] };
}
