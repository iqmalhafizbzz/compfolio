// Install / override / update round trip against a real shadcn CLI.
// Needs the network (the CLI installs npm deps into a temp project). Not part of `pnpm test` or `pnpm check`.
// The fixture's package.json declares next/react but they are never installed; only the CLI's own npm deps are.
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "tailwindcss";
import { SHADCN_VERSION } from "../apps/docs/lib/install";
import { connectInProcess } from "../packages/mcp/src/in-process";
import { createConsumerSource } from "../packages/mcp/src/sources/consumer";
import { HOOK_ALLOW_LIST, KEPT_MARKERS } from "./build-registry";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const ADD_TIMEOUT_MS = 180_000;
const results: { name: string; ok: boolean; detail?: string }[] = [];
const requests: string[] = [];

function check(name: string, ok: boolean, detail?: string) {
  results.push({ name, ok, detail });
}

function serve(dir: string): Promise<Server> {
  const server = createServer((req, res) => {
    try {
      const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
      requests.push(path);
      const file = join(dir, path);
      if (!file.startsWith(dir + sep) || !existsSync(file)) return void res.writeHead(404).end();
      res.writeHead(200, { "content-type": "application/json" }).end(readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

function setRegistryUrl(project: string, server: Server) {
  const path = join(project, "components.json");
  const config = JSON.parse(readFileSync(path, "utf8"));
  config.registries["@compfolio"] = `http://127.0.0.1:${(server.address() as AddressInfo).port}/r/{name}.json`;
  writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
}

// Async spawn: the registry server runs in this process, so the event loop must stay free while the CLI fetches.
function add(project: string, names: string[], ...extra: string[]): Promise<void> {
  return new Promise((ok, fail) => {
    // The CLI version the docs tell users to run (`npx shadcn@<version> add ...`): the repo's own devDependency, pinned to the same version.
    const child = spawn("pnpm", ["exec", "shadcn", "add", ...names.map((n) => `@compfolio/${n}`), "--cwd", project, "--yes", ...extra], {
      cwd: root,
      detached: true,
      env: { ...process.env, CI: "1" },
    });
    let output = "";
    const timer = setTimeout(() => {
      // detached: the CLI runs in its own process group, so kill the whole group (npm install, node children)
      if (child.pid) process.kill(-child.pid, "SIGKILL");
      fail(new Error(`shadcn add timed out after ${ADD_TIMEOUT_MS / 1000}s\n${output}`));
    }, ADD_TIMEOUT_MS);
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", (error) => {
      clearTimeout(timer);
      fail(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) ok();
      else fail(new Error(`shadcn add failed (${code})\n${output}`));
    });
  });
}

// Runs a command in the project and returns its output whatever the exit code (ESLint exits 1 on errors).
function exec(cmd: string, args: string[], cwd: string): Promise<string> {
  return new Promise((ok, fail) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, CI: "1" } });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", fail);
    child.on("close", () => ok(output));
  });
}

const walk = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])) : [];
const read = (project: string, rel: string) => readFileSync(join(project, rel), "utf8");
const close = (server: Server) => new Promise<void>((ok) => server.close(() => ok()));
type Item = { files: { target?: string; content?: string }[] };
const readItem = (publicDir: string, name: string): Item => JSON.parse(readFileSync(join(publicDir, `r/${name}.json`), "utf8"));
const served = (item: Item, target: string) => item.files.find((f) => f.target === target)?.content;

async function run(scratch: string, servers: Server[]) {
  const project = join(scratch, "project");
  cpSync(join(root, "fixtures/consumer"), project, { recursive: true });
  const publicDir = join(root, "apps/docs/public");
  const first = await serve(publicDir);
  servers.push(first);
  setRegistryUrl(project, first);

  // The docs tell users to run this CLI version; it must be the one this test drives.
  const cliVersion = (await exec("pnpm", ["exec", "shadcn", "--version"], root)).trim().split("\n").pop();
  check(`the CLI under test is shadcn ${SHADCN_VERSION}`, cliVersion === SHADCN_VERSION, cliVersion);

  // 1. install
  await add(project, ["button"]);
  for (const rel of [
    "components/ui/button.tsx",
    "lib/utils.ts",
    "styles/primitives.css",
    "styles/semantic.css",
    "styles/style.css",
    ".compfolio/library/button.md",
    ".compfolio/library/utils.md",
    "styles/sizes.css",
    "styles/typography.css",
    ".compfolio/library/rules/global.md",
    ".compfolio/library/rules/motion.md",
    ".compfolio/library/tokens.md",
    ".compfolio/library/sizes.md",
    ".compfolio/library/typography.md",
    ".compfolio/README.md",
  ]) {
    check(`install writes ${rel}`, existsSync(join(project, rel)));
  }

  await cssCheck(project);

  // Provenance: installed files are Compfolio's, byte for byte, not shadcn's official ones.
  for (const [name, target] of [
    ["button", "components/ui/button.tsx"],
    ["utils", "lib/utils.ts"],
  ] as const) {
    const expected = served(readItem(publicDir, name), target);
    const actual = existsSync(join(project, target)) ? read(project, target) : undefined;
    check(`${target} equals r/${name}.json content`, expected !== undefined && actual !== undefined && actual === expected);
  }
  check("every request is under /r/", requests.length > 0 && requests.every((p) => p.startsWith("/r/")), requests.join(", "));
  for (const name of ["button", "utils", "tokens", "compfolio-rules"]) {
    check(`/r/${name}.json was requested`, requests.includes(`/r/${name}.json`));
  }

  // Wider coverage: pieces whose sources use the forms the bake had to handle (menus, calendar, sonner), plus the
  // System behaviour pieces, which bring motion.css, reveal.css and scrollbars.css.
  const wider = ["dropdown-menu", "calendar", "sonner", "scroll-area", "fluid-hover", "reveal"];
  await add(project, wider);
  await behaviourCssCheck(project);
  const stripped = new Set([...Object.values(HOOK_ALLOW_LIST).flat()]);
  const withoutMarkers = (code: string) =>
    code
      .replace(/\bcn-[a-z-]+\b/g, (h) => (stripped.has(h) && !KEPT_MARKERS.has(h) ? "" : h))
      // The CLI re-prints some `cn(...)` calls on one line (whitespace only, seen in dropdown-menu), so ignore line breaks around call syntax.
      .replace(/\s+/g, " ")
      .replace(/ ?([(),"'`]) ?/g, "$1");
  for (const name of wider) {
    for (const f of readItem(publicDir, name).files) {
      if (!f.target || !/\.tsx?$/.test(f.target)) continue;
      const actual = existsSync(join(project, f.target)) ? read(project, f.target) : undefined;
      check(`${f.target} equals r/${name}.json content minus allow-listed markers`, actual !== undefined && withoutMarkers(actual) === withoutMarkers(f.content ?? ""));
    }
  }
  const leftovers: string[] = [];
  for (const dir of ["components", "lib"]) {
    for (const file of walk(join(project, dir))) {
      const hooks = (read(project, file.slice(project.length + 1)).match(/\bcn-[a-z-]+\b/g) ?? []).filter((h) => !KEPT_MARKERS.has(h));
      if (hooks.length) leftovers.push(`${file.slice(project.length + 1)}: ${[...new Set(hooks)].join(", ")}`);
    }
  }
  check("no cn- hook class remains in any installed file", leftovers.length === 0, leftovers.join("\n"));

  // Overrides must never be a registry target, otherwise "survives" would be trivial.
  const clobbers: string[] = [];
  for (const name of ["button", "utils", "tokens", "compfolio-rules"]) {
    for (const f of readItem(publicDir, name).files) if (f.target?.startsWith(".compfolio/overrides/")) clobbers.push(`${name}: ${f.target}`);
  }
  check("no registry file targets .compfolio/overrides/", clobbers.length === 0, clobbers.join(", "));

  // 2. override
  const marker = "COMPFOLIO-UPDATE-MARKER";
  check("marker absent after first install", !read(project, ".compfolio/library/button.md").includes(marker));
  const overrideRel = ".compfolio/overrides/button.md";
  mkdirSync(join(project, ".compfolio/overrides"), { recursive: true });
  writeFileSync(join(project, ".compfolio/overrides/global.md"), "# House rules\n\nNo emoji.\n");
  const override = "# My button rules\n\nNever use the destructive variant here.\n";
  writeFileSync(join(project, overrideRel), override);
  await mcpCheck(project, first);

  // 3. update: serve a copy of the registry whose button rules changed
  const updated = join(scratch, "public-updated");
  cpSync(publicDir, updated, { recursive: true });
  const itemPath = join(updated, "r/button.json");
  const item = JSON.parse(readFileSync(itemPath, "utf8"));
  const rules = item.files.find((f: { target?: string }) => f.target === ".compfolio/library/button.md");
  rules.content += `\n${marker}\n`;
  writeFileSync(itemPath, JSON.stringify(item));
  const second = await serve(updated);
  servers.push(second);
  setRegistryUrl(project, second);
  await add(project, ["button"], "--overwrite");

  check("override is byte-identical after update", read(project, overrideRel) === override);
  check("library rules updated", read(project, ".compfolio/library/button.md").includes(marker));
  check("button.tsx still present", existsSync(join(project, "components/ui/button.tsx")));

  await lintRoundTrip(project, publicDir);
}

// The README's Styles section is what a user follows: write its imports as the project's global CSS, compile with Tailwind, check the sizes are defined.
async function compileGlobalCss(project: string, extraClasses: string[] = []): Promise<string> {
  const readme = read(project, ".compfolio/README.md");
  const block = readme.match(/## Styles[\s\S]*?```css\n([\s\S]*?)```/)?.[1];
  if (!block) throw new Error("README has no Styles css block");
  // As the README says: only the files that exist in styles/ (motion.css, surfaces.css, reveal.css and scrollbars.css come with the pieces that use them).
  const css = block.split("\n").filter((line) => !line.startsWith("@import") || existsSync(join(project, "app", line.match(/"(.+)"/)![1]))).join("\n");
  writeFileSync(join(project, "app/globals.css"), css); // replaces the fixture's own `@import "tailwindcss"`, as the README says
  const fromProject = (rel: string) => (existsSync(join(project, "node_modules", rel)) ? join(project, "node_modules", rel) : join(root, "node_modules", rel));
  const entry: Record<string, string> = { tailwindcss: "tailwindcss/index.css", "tw-animate-css": "tw-animate-css/dist/tw-animate.css", "shadcn/tailwind.css": "shadcn/dist/tailwind.css" };
  const compiler = await compile(css, {
    base: join(project, "app"),
    loadStylesheet: async (id, base) => {
      const path = id.startsWith(".") ? resolve(base, id) : id in entry ? fromProject(entry[id]) : id.startsWith("tailwindcss/") ? fromProject(id) : "";
      if (!path || !existsSync(path)) throw new Error(`cannot load stylesheet ${id} from ${base}`);
      return { path, base: resolve(path, ".."), content: readFileSync(path, "utf8") };
    },
  });
  const classes = [...new Set([...(read(project, "components/ui/button.tsx").match(/[^\s"'`]+/g) ?? []), ...extraClasses])];
  return compiler.build(classes);
}

async function cssCheck(project: string) {
  const readme = read(project, ".compfolio/README.md");
  for (const sheet of ["primitives", "semantic", "typography", "sizes", "style"]) check(`README imports styles/${sheet}.css`, readme.includes(`@import "../styles/${sheet}.css";`));
  try {
    const out = await compileGlobalCss(project);
    check("compiled button CSS uses var(--control)", out.includes("var(--control"));
    check("compiled CSS has shadcn's base border colour (a plain border uses --border)", /\*\s*\{\s*border-color:\s*var\(--border\)/.test(out));
    for (const v of ["--control", "--px", "--gap", "--item-px", "--icon", "--fs-body", "--lh-body"]) {
      check(`compiled CSS defines ${v} wherever it reads it`, !out.includes(`var(${v}`) || new RegExp(`${v}\\s*:`).test(out));
    }
  } catch (error) {
    check("compile the project's global CSS with Tailwind", false, error instanceof Error ? error.stack : String(error));
  }

}

// After the System behaviour pieces are installed: their styles are written, the README imports them, and they compile.
async function behaviourCssCheck(project: string) {
  const readme = read(project, ".compfolio/README.md");
  for (const sheet of ["motion", "reveal", "scrollbars"]) {
    check(`install writes styles/${sheet}.css`, existsSync(join(project, `styles/${sheet}.css`)));
    check(`README imports styles/${sheet}.css`, readme.includes(`@import "../styles/${sheet}.css";`));
  }
  check("install writes lib/fluid-hover.tsx", existsSync(join(project, "lib/fluid-hover.tsx")));
  check("install writes components/ui/scroll-area.tsx", existsSync(join(project, "components/ui/scroll-area.tsx")));
  try {
    const out = await compileGlobalCss(project, ["scroll-fade", "reveal-product"]);
    check("compiled CSS has the scroll-fade utility", /\.scroll-fade\s*\{/.test(out));
    check("compiled CSS has the reveal-product class", /\.reveal-product\s*[{,]/.test(out));
    check("compiled CSS has the scrollbar slot rules", out.includes('[data-slot="scroll-area-scrollbar"]'));
  } catch (error) {
    check("compile the global CSS with the behaviour styles", false, error instanceof Error ? error.stack : String(error));
  }
}

// The consumer MCP over the real installed files plus the user's overrides: labelled layers in order, each file once.
async function mcpCheck(project: string, server: Server) {
  const registry = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = await connectInProcess(createConsumerSource({ cwd: project, registry }));
  const { text, isError } = await call("get_component", { name: "button" });
  const labels = [
    "## Library global (from .compfolio/library/rules/global.md)",
    "## Library motion (from .compfolio/library/rules/motion.md)",
    "## System notes: ",
    "## Component rules: button (from .compfolio/library/button.md)",
    "## Your overrides: global (from .compfolio/overrides/global.md)",
    "## Your overrides: button (from .compfolio/overrides/button.md)",
  ];
  const at = labels.map((l) => text.indexOf(l));
  check("consumer MCP get_component answers", !isError && text.includes("# button"), text.slice(0, 300));
  check("consumer MCP layers in order: library global, library motion, System notes, button, your overrides", at.every((i, n) => i >= 0 && (n === 0 || i > at[n - 1])), `${at.join(", ")}\n${text.slice(0, 600)}`);
  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  check("consumer MCP shows each layer once", new Set(headings).size === headings.length, headings.join("\n"));
  check("consumer MCP lists motion as a piece, not a rules file", /\| motion \|/.test((await call("list_components")).text));
}

// 4. lint: install the lint config, wire it in as .compfolio/README.md says, then turn a rule off in the consumer's own config.
async function lintRoundTrip(project: string, publicDir: string) {
  await add(project, ["lint"]);
  const lint = readItem(publicDir, "lint");
  for (const f of lint.files) check(`lint item writes ${f.target}`, !!f.target && existsSync(join(project, f.target)) && read(project, f.target) === f.content);
  check("lint installs only under .compfolio/library/lint/", lint.files.every((f) => f.target?.startsWith(".compfolio/library/lint/")));
  const readme = read(project, ".compfolio/README.md");
  const importLine = 'import { consumerConfig } from "./.compfolio/library/lint/consumer.mjs";';
  check("README shows the consumerConfig import and spread", readme.includes(importLine) && readme.includes("...consumerConfig(),"));

  // The config the README describes, written in the consumer's own file.
  const configRel = "eslint.config.mjs";
  writeFileSync(join(project, configRel), `${importLine}\n\nexport default [\n  ...consumerConfig(),\n];\n`);
  mkdirSync(join(project, "components"), { recursive: true });
  writeFileSync(join(project, "components/card.tsx"), 'export const Card = () => <div className="bg-red-500" />;\n');
  const RULE = "better-tailwindcss/no-restricted-classes";
  const eslint = async () => {
    const out = await exec("node", ["node_modules/eslint/bin/eslint.js", "--format", "json", "components/card.tsx"], project);
    try {
      return (JSON.parse(out)[0].messages as { ruleId: string | null; severity: number }[]) ?? [];
    } catch {
      throw new Error(`ESLint did not print JSON:\n${out}`);
    }
  };
  const before = await eslint();
  check("consumer ESLint reports the palette colour class as an error", before.some((m) => m.ruleId === RULE && m.severity === 2), JSON.stringify(before));

  const real = realpathSync(project) + sep; // tools print real paths (macOS /var -> /private/var)
  // The installed pieces are library-owned: `eslint .` right after install reports only the consumer's own file.
  const whole = JSON.parse(await exec("node", ["node_modules/eslint/bin/eslint.js", "--format", "json", "."], project)) as { filePath: string; errorCount: number }[];
  const failing = whole.filter((r) => r.errorCount > 0).map((r) => r.filePath.slice(real.length));
  check("eslint . errors only in the consumer's own planted file", failing.length === 1 && failing[0] === "components/card.tsx", failing.join(", "));
  const linted = new Set(whole.map((r) => r.filePath.slice(real.length)));
  check("installed library files are not linted", !linted.has("components/ui/button.tsx") && !linted.has("lib/utils.ts") && ![...linted].some((f) => f.startsWith(".compfolio/")), [...linted].join(", "));

  // Stylelint, extended as the README says: a planted raw colour is reported, the installed styles/*.css are not.
  await exec("npm", ["install", "--no-audit", "--no-fund", "stylelint@18.1.0"], project);
  writeFileSync(join(project, "stylelint.config.mjs"), 'export default {\n  extends: ["./.compfolio/library/lint/stylelint.consumer.mjs"],\n};\n');
  writeFileSync(join(project, "app/mine.css"), "a { color: #ff0000; }\n");
  const css = JSON.parse(await exec("node", ["node_modules/stylelint/bin/stylelint.mjs", "--formatter", "json", "app/*.css", "styles/*.css"], project).then((o) => o.slice(o.indexOf("[")) || "[]")) as { source: string; ignored?: boolean; warnings: { rule: string }[] }[];
  const cssHits = css.filter((r) => r.warnings.length).map((r) => r.source.slice(real.length));
  check("consumer Stylelint reports a raw colour in the consumer's own CSS", cssHits.includes("app/mine.css"), JSON.stringify(css));
  check("consumer Stylelint skips the installed styles/*.css", css.filter((r) => r.source.includes("/styles/")).every((r) => r.ignored && !r.warnings.length), JSON.stringify(css.map((r) => r.source)));

  // Turn the rule off in the consumer's config, after the spread.
  const mine = `${importLine}\n\nexport default [\n  ...consumerConfig(),\n  { rules: { "${RULE}": "off" } },\n];\n`;
  writeFileSync(join(project, configRel), mine);
  const off = await eslint();
  check("rule no longer reported once the consumer turns it off", !off.some((m) => m.ruleId === RULE), JSON.stringify(off));

  // Update: the library files are overwritten, the consumer's config is not.
  const libFile = ".compfolio/library/lint/consumer.mjs";
  writeFileSync(join(project, libFile), "// stale\n");
  await add(project, ["lint"], "--overwrite");
  check("update restores the library lint files", read(project, libFile) === served(lint, libFile));
  check("consumer eslint config is byte-identical after update", read(project, configRel) === mine);
  const after = await eslint();
  check("rule stays off after update", !after.some((m) => m.ruleId === RULE), JSON.stringify(after));
}

async function main() {
  const scratch = mkdtempSync(join(tmpdir(), "compfolio-consumer-"));
  const servers: Server[] = [];
  const cleanup = async () => {
    for (const s of servers) await close(s).catch(() => {});
    try {
      rmSync(scratch, { recursive: true, force: true });
    } catch (error) {
      console.error(`could not remove ${scratch}`, error);
    }
  };
  process.on("SIGINT", () => void cleanup().finally(() => process.exit(130)));
  try {
    await run(scratch, servers);
  } catch (error) {
    check("run completed", false, error instanceof Error ? error.message : String(error));
  } finally {
    await cleanup();
  }

  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}${!r.ok && r.detail ? `\n${r.detail}` : ""}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed ? `\n${failed} failed` : `\nAll ${results.length} passed`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
