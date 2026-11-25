import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED_PATHS } from "../check";

const git = (cwd: string, args: string[], env: NodeJS.ProcessEnv = process.env) =>
  execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/**
 * Tree id of `paths` as they are on disk right now (tracked, staged, unstaged and untracked files alike).
 * Built in a temporary index, so the repo's real index is never touched.
 */
export function snapshotTree(cwd: string, paths: string[]): string {
  const present = paths.filter((p) => existsSync(join(cwd, p)));
  const tmp = mkdtempSync(join(tmpdir(), "compfolio-index-"));
  const env = { ...process.env, GIT_INDEX_FILE: join(tmp, "index") };
  try {
    if (present.length) git(cwd, ["add", "-A", "--", ...present], env);
    return git(cwd, ["write-tree"], env).trim();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const stateFile = (cwd: string) => join(git(cwd, ["rev-parse", "--absolute-git-dir"]).trim(), "compfolio-generated-tree");

/** Record the tree id before the generators run. */
export function saveSnapshot(cwd: string, paths: string[]): void {
  writeFileSync(stateFile(cwd), snapshotTree(cwd, paths) + "\n");
}

/** Compare against the saved tree id; `stat` is `git diff --stat` between the two trees when they differ. */
export function compareSnapshot(cwd: string, paths: string[]): { ok: boolean; stat: string } {
  const file = stateFile(cwd);
  if (!existsSync(file)) throw new Error("No snapshot saved: run the `before` step ahead of the generators.");
  const before = readFileSync(file, "utf8").trim();
  rmSync(file, { force: true });
  const after = snapshotTree(cwd, paths);
  if (before === after) return { ok: true, stat: "" };
  return { ok: false, stat: git(cwd, ["diff", "--stat", before, after]) };
}

function main() {
  const cwd = resolve(fileURLToPath(import.meta.url), "../../..");
  const mode = process.argv[2];
  if (mode === "before") return saveSnapshot(cwd, GENERATED_PATHS);
  if (mode === "compare") {
    const { ok, stat } = compareSnapshot(cwd, GENERATED_PATHS);
    if (ok) return;
    console.error(`Regenerating changed these files:\n${stat}`);
    process.exit(1);
  }
  console.error("usage: generated-snapshot.ts before|compare");
  process.exit(2);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
