import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** The hosted docs site (kept equal to `SITE_URL` in apps/docs/lib/install.ts by a test). Pass `--registry http://localhost:3000` to use a local docs server. */
export const DEFAULT_REGISTRY = "https://compfolio-docs.compfolio-docs.workers.dev";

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

/**
 * The registry base URL (no `/r`, no trailing slash). Also takes the form `components.json` uses,
 * `http://host/r/{name}.json`, and strips it back to the base; anything that is not an http(s) URL is an error.
 */
export function normalizeRegistry(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`--registry must be an http(s) base URL such as ${DEFAULT_REGISTRY}, not "${value}".`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(`--registry must be an http(s) base URL such as ${DEFAULT_REGISTRY}, not "${value}".`);
  const path = decodeURIComponent(url.pathname).replace(/\/r\/\{name\}\.json$/, "").replace(/\/+$/, "");
  if (/[{}]/.test(path) || url.search || url.hash) {
    throw new Error(`--registry must be a base URL such as ${DEFAULT_REGISTRY} (or the components.json form ${DEFAULT_REGISTRY}/r/{name}.json), not "${value}".`);
  }
  return `${url.origin}${path}`;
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
  const consumer = (): Mode => ({ source: "consumer", cwd: dir, registry: normalizeRegistry(args.registry ?? DEFAULT_REGISTRY) });
  if (args.source === "repo") return { source: "repo", cwd: dir };
  if (args.source === "consumer") return consumer();
  if (insideCompfolioRepo(dir)) return { source: "repo", cwd: dir };
  if (existsSync(join(dir, ".compfolio"))) return consumer();
  throw new Error(
    `Cannot tell which content source to use from ${dir}: it is not inside the Compfolio repo and has no .compfolio/ folder.\n` +
      `Run from a project that installed Compfolio pieces, or pass --source repo (serve the repo's own folders) or --source consumer [--cwd <project>] [--registry <url>].`,
  );
}
