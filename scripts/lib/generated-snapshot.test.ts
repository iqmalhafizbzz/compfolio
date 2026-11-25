import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { compareSnapshot, saveSnapshot, snapshotTree } from "./generated-snapshot";

let dir: string;
const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
const write = (rel: string, text: string) => {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), text);
};
const PATHS = ["gen/a.txt", "gen/dir", "gen/missing.txt"];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "compfolio-snapshot-"));
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  write("gen/a.txt", "one\n");
  write("gen/dir/b.txt", "b\n");
  write("src.txt", "s\n");
  git("add", "-A");
  git("commit", "-q", "-m", "init");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("snapshotTree", () => {
  it("is stable when nothing changes, and ignores paths outside the list and paths that do not exist", () => {
    const a = snapshotTree(dir, PATHS);
    write("src.txt", "changed\n");
    expect(snapshotTree(dir, PATHS)).toBe(a);
  });

  it("changes when a generated file changes or a new untracked file appears", () => {
    const a = snapshotTree(dir, PATHS);
    write("gen/a.txt", "two\n");
    const b = snapshotTree(dir, PATHS);
    expect(b).not.toBe(a);
    write("gen/dir/new.txt", "n\n");
    expect(snapshotTree(dir, PATHS)).not.toBe(b);
  });

  it("never touches the real index", () => {
    write("gen/a.txt", "two\n");
    write("gen/dir/new.txt", "n\n");
    const before = git("status", "--porcelain", "--untracked-files=all");
    snapshotTree(dir, PATHS);
    expect(git("status", "--porcelain", "--untracked-files=all")).toBe(before);
    expect(git("diff", "--cached", "--name-only")).toBe("");
  });
});

describe("compareSnapshot", () => {
  it("passes when regeneration changes nothing, even if the files are uncommitted", () => {
    write("gen/a.txt", "two\n"); // unstaged, correct
    write("gen/dir/new.txt", "n\n"); // untracked, correct
    git("add", "gen/dir/new.txt"); // staged, correct
    saveSnapshot(dir, PATHS);
    expect(compareSnapshot(dir, PATHS)).toEqual({ ok: true, stat: "" });
  });

  it("fails, with a diff stat, when a generator changes a file", () => {
    saveSnapshot(dir, PATHS);
    write("gen/a.txt", "regenerated\n");
    const r = compareSnapshot(dir, PATHS);
    expect(r.ok).toBe(false);
    expect(r.stat).toContain("gen/a.txt");
  });

  it("fails when a generator adds a file", () => {
    saveSnapshot(dir, PATHS);
    write("gen/dir/added.txt", "x\n");
    const r = compareSnapshot(dir, PATHS);
    expect(r.ok).toBe(false);
    expect(r.stat).toContain("gen/dir/added.txt");
  });

  it("fails when a generator removes a file", () => {
    saveSnapshot(dir, PATHS);
    rmSync(join(dir, "gen/a.txt"));
    expect(compareSnapshot(dir, PATHS).ok).toBe(false);
  });

  it("fails clearly when no snapshot was saved", () => {
    expect(() => compareSnapshot(dir, PATHS)).toThrow(/snapshot/i);
  });

  it("leaves the repo's index and the working tree alone", () => {
    saveSnapshot(dir, PATHS);
    write("gen/a.txt", "regenerated\n");
    compareSnapshot(dir, PATHS);
    expect(git("diff", "--cached", "--name-only")).toBe("");
    expect(readFileSync(join(dir, "gen/a.txt"), "utf8")).toBe("regenerated\n");
  });
});
