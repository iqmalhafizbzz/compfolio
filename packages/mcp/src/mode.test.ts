import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { SITE_URL } from "../../../apps/docs/lib/install";
import { DEFAULT_REGISTRY, normalizeRegistry, parseArgs, selectMode } from "./mode";

const base = realpathSync(mkdtempSync(join(tmpdir(), "compfolio-mode-")));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const dir = (rel: string, files: string[] = []) => {
  const abs = join(base, rel);
  mkdirSync(abs, { recursive: true });
  for (const f of files) {
    mkdirSync(join(abs, f, ".."), { recursive: true });
    writeFileSync(join(abs, f), "");
  }
  return abs;
};
const REPO = ["pnpm-workspace.yaml", "packages/mcp/src/index.ts"];

describe("DEFAULT_REGISTRY", () => {
  it("is the hosted docs site", () => {
    expect(DEFAULT_REGISTRY).toBe(SITE_URL);
  });
});

describe("parseArgs", () => {
  it("reads --source, --registry and --cwd, in both `--flag value` and `--flag=value` forms", () => {
    expect(parseArgs(["--source", "consumer", "--registry", "http://x:1", "--cwd", "/p"])).toEqual({ source: "consumer", registry: "http://x:1", cwd: "/p" });
    expect(parseArgs(["--source=repo", "--registry=http://y"])).toEqual({ source: "repo", registry: "http://y" });
    expect(parseArgs([])).toEqual({});
  });
  it("rejects an unknown flag, a bad --source and a missing value", () => {
    expect(() => parseArgs(["--nope"])).toThrow(/Unknown option/);
    expect(() => parseArgs(["--source", "both"])).toThrow(/repo.*consumer/);
    expect(() => parseArgs(["--registry"])).toThrow(/needs a value/);
  });
});

describe("selectMode", () => {
  it("is repo when cwd is the Compfolio repo root or inside it", () => {
    const repo = dir("repo", REPO);
    expect(selectMode({ args: {}, cwd: repo })).toMatchObject({ source: "repo", cwd: repo });
    expect(selectMode({ args: {}, cwd: dir("repo/apps/docs") })).toMatchObject({ source: "repo" });
  });
  it("is consumer when .compfolio/ exists and the cwd is not the repo, with the default registry", () => {
    const project = dir("project", [".compfolio/README.md"]);
    expect(selectMode({ args: {}, cwd: project })).toEqual({ source: "consumer", cwd: project, registry: DEFAULT_REGISTRY });
  });
  it("prefers the repo over .compfolio/ when both are there", () => {
    const repo = dir("repo-with-dot", [...REPO, ".compfolio/README.md"]);
    expect(selectMode({ args: {}, cwd: repo }).source).toBe("repo");
  });
  it("errors with both ways forward when it is neither", () => {
    const empty = dir("empty");
    expect(() => selectMode({ args: {}, cwd: empty })).toThrow(/--source repo[\s\S]*--source consumer|--source consumer[\s\S]*--source repo/);
    expect(() => selectMode({ args: {}, cwd: empty })).toThrow(/\.compfolio/);
  });
  it("--source forces the mode; --cwd and --registry are honoured", () => {
    const project = dir("project2", [".compfolio/README.md"]);
    const elsewhere = dir("elsewhere");
    expect(selectMode({ args: { source: "consumer", cwd: project, registry: "http://r:9" }, cwd: elsewhere })).toEqual({
      source: "consumer",
      cwd: project,
      registry: "http://r:9",
    });
    expect(selectMode({ args: { source: "repo" }, cwd: elsewhere })).toMatchObject({ source: "repo", cwd: elsewhere });
    // forced consumer mode does not need .compfolio/ to exist yet
    expect(selectMode({ args: { source: "consumer" }, cwd: elsewhere }).source).toBe("consumer");
  });
  it("strips a trailing slash from the registry", () => {
    expect(selectMode({ args: { source: "consumer", registry: "http://r:9/" }, cwd: base })).toMatchObject({ registry: "http://r:9" });
  });
});

describe("normalizeRegistry", () => {
  it("keeps a base URL and drops trailing slashes", () => {
    expect(normalizeRegistry("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeRegistry("https://reg.example.com/compfolio//")).toBe("https://reg.example.com/compfolio");
  });
  it("turns the components.json form into the base URL", () => {
    expect(normalizeRegistry("http://localhost:3000/r/{name}.json")).toBe("http://localhost:3000");
    expect(normalizeRegistry("http://localhost:3000/r/%7Bname%7D.json")).toBe("http://localhost:3000");
    expect(normalizeRegistry("https://reg.example.com/compfolio/r/{name}.json")).toBe("https://reg.example.com/compfolio");
  });
  it("rejects what is not an http(s) base URL, with a clear message", () => {
    for (const bad of ["localhost:3000", "ftp://x/r", "file:///tmp/r", "/tmp/registry", "http://x/r/button.json?x=1", "http://x/{name}/y", "http://x/#frag", "not a url"]) {
      expect(() => normalizeRegistry(bad), bad).toThrow(/--registry must be/);
    }
  });
  it("selectMode applies it", () => {
    expect(selectMode({ args: { source: "consumer", registry: "http://r:9/r/{name}.json" }, cwd: base })).toMatchObject({ registry: "http://r:9" });
    expect(() => selectMode({ args: { source: "consumer", registry: "r:9" }, cwd: base })).toThrow(/--registry must be/);
  });
});
