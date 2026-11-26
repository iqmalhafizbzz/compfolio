import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export const DEFAULT_REGISTRY = "http://localhost:3000";

export type Args = { source?: "repo" | "consumer"; registry?: string; cwd?: string };

export type Mode = { source: "repo"; cwd: string } | { source: "consumer"; cwd: string; registry: string };

const FLAGS = ["--source", "--registry", "--cwd"] as const;

/** Reads `--source repo|consumer`, `--registry <url>` and `--cwd <dir>` (also `--flag=value`). */
export function parseArgs(argv: string[]): Args {
  const out: Args = {};
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split(/=(.*)/s, 2);
    if (!(FLAGS as readonly string[]).includes(flag)) throw new Error(`Unknown option ${argv[i]}. Options: ${FLAGS.join(", ")}.`);
    const value = inline ?? argv[++i];
    if (value === undefined || value === "") throw new Error(`${flag} needs a value.`);
    if (flag === "--source") {
      if (value !== "repo" && value !== "consumer") throw new Error(`--source must be "repo" or "consumer", not "${value}".`);
      out.source = value;
    } else if (flag === "--registry") out.registry = value;
    else out.cwd = value;
  }
  return out;
}

/** True when `dir` or an ancestor is the Compfolio repo root (a pnpm workspace that holds this server). */
export function insideCompfolioRepo(dir: string): boolean {
  for (let d = dir; ; d = dirname(d)) {
    if (existsSync(join(d, "pnpm-workspace.yaml")) && existsSync(join(d, "packages/mcp/src/index.ts"))) return true;
    if (dirname(d) === d) return false;
  }
}

/** Picks the content source: flags win, then the repo when run inside it, then a consumer project with `.compfolio/`. */
export function selectMode({ args, cwd }: { args: Args; cwd: string }): Mode {
  const dir = resolve(args.cwd ?? cwd);
  const consumer = (): Mode => ({ source: "consumer", cwd: dir, registry: (args.registry ?? DEFAULT_REGISTRY).replace(/\/+$/, "") });
  if (args.source === "repo") return { source: "repo", cwd: dir };
  if (args.source === "consumer") return consumer();
  if (insideCompfolioRepo(dir)) return { source: "repo", cwd: dir };
  if (existsSync(join(dir, ".compfolio"))) return consumer();
  throw new Error(
    `Cannot tell which content source to use from ${dir}: it is not inside the Compfolio repo and has no .compfolio/ folder.\n` +
      `Run from a project that installed Compfolio pieces, or pass --source repo (serve the repo's own folders) or --source consumer [--cwd <project>] [--registry <url>].`,
  );
}
