import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export interface Routed {
  eslint: string[];
  stylelint: string[];
  structure: boolean;
}

// Generated outputs are never linted as authored code (mirrors the lint scope's ignores).
const GENERATED = [/^apps\/docs\/lib\/generated\//, /^apps\/docs\/lib\/[^/]+-index\.ts$/, /^apps\/docs\/public\//, /^scripts\/fixtures\//, /^\.superpowers\//];
const PIECE_FILE = /^(system|ui|composites)\/[^/]+\/.+/;

/** Decide which checks a commit needs from its staged paths. Docs-only commits need none. */
export function routeStaged(paths: string[]): Routed {
  const lintable = paths.filter((p) => !GENERATED.some((g) => g.test(p)));
  return {
    eslint: lintable.filter((p) => /\.tsx?$/.test(p)),
    stylelint: lintable.filter((p) => p.endsWith(".css")),
    structure: paths.some((p) => PIECE_FILE.test(p)),
  };
}

function run(cwd: string, cmd: string, args: string[]): boolean {
  console.log(`pre-commit: ${[cmd, ...args].join(" ")}`);
  return spawnSync(cmd, args, { cwd, stdio: "inherit" }).status === 0;
}

// Note: ESLint/Stylelint read the working-tree content of staged files, not the staged blob (partial staging can differ).
function main() {
  const cwd = resolve(fileURLToPath(import.meta.url), "../..");
  const staged = spawnSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR"], { cwd, encoding: "utf8" }).stdout.split("\n").filter(Boolean);
  const { eslint, stylelint, structure } = routeStaged(staged);
  // Errors block the commit; warnings (stock pieces) do not.
  const ok = [
    eslint.length === 0 || run(cwd, "pnpm", ["exec", "eslint", "--no-warn-ignored", ...eslint]),
    stylelint.length === 0 || run(cwd, "pnpm", ["exec", "stylelint", "--allow-empty-input", ...stylelint]),
    !structure || run(cwd, "pnpm", ["exec", "vitest", "run", "tests/structure.test.ts"]),
  ];
  if (!ok.every(Boolean)) {
    console.error("\npre-commit failed: fix the errors above (warnings do not block).");
    process.exit(1);
  }
  if (staged.length && !eslint.length && !stylelint.length && !structure) console.log("pre-commit: nothing to check.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
