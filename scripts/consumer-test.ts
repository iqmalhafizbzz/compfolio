// Install / override / update round trip against a real shadcn CLI.
// Needs the network (the CLI installs npm deps into a temp project). Not part of `pnpm test` or `pnpm check`.
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const results: { name: string; ok: boolean; detail?: string }[] = [];

function check(name: string, ok: boolean, detail?: string) {
  results.push({ name, ok, detail });
}

function serve(dir: string): Promise<Server> {
  const server = createServer((req, res) => {
    const file = join(dir, decodeURIComponent((req.url ?? "/").split("?")[0]));
    if (!file.startsWith(dir) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": "application/json" }).end(readFileSync(file));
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
function add(project: string, ...extra: string[]): Promise<void> {
  return new Promise((ok, fail) => {
    const child = spawn("pnpm", ["exec", "shadcn", "add", "@compfolio/button", "--cwd", project, "--yes", ...extra], {
      cwd: root,
      env: { ...process.env, CI: "1" },
    });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("close", (code) => (code === 0 ? ok() : fail(new Error(`shadcn add failed (${code})\n${output}`))));
  });
}

const read = (project: string, rel: string) => readFileSync(join(project, rel), "utf8");
const close = (server: Server) => new Promise<void>((ok) => server.close(() => ok()));

async function main() {
  const scratch = mkdtempSync(join(tmpdir(), "compfolio-consumer-"));
  const servers: Server[] = [];
  try {
    const project = join(scratch, "project");
    cpSync(join(root, "fixtures/consumer"), project, { recursive: true });
    const publicDir = join(root, "apps/docs/public");
    const first = await serve(publicDir);
    servers.push(first);
    setRegistryUrl(project, first);

    // 1. install
    await add(project);
    for (const rel of [
      "components/ui/button.tsx",
      "lib/utils.ts",
      "styles/primitives.css",
      "styles/semantic.css",
      "styles/style.css",
      ".compfolio/library/button.md",
      ".compfolio/library/global.md",
      ".compfolio/library/motion.md",
      ".compfolio/library/tokens.md",
      ".compfolio/README.md",
    ]) {
      check(`install writes ${rel}`, existsSync(join(project, rel)));
    }

    // 2. override survives
    const overrideRel = ".compfolio/overrides/button.md";
    mkdirSync(join(project, ".compfolio/overrides"), { recursive: true });
    const override = "# My button rules\n\nNever use the destructive variant here.\n";
    writeFileSync(join(project, overrideRel), override);

    // 3. update: serve a copy of the registry whose button rules changed
    const marker = "COMPFOLIO-UPDATE-MARKER";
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
    await add(project, "--overwrite");

    check("override is byte-identical after update", read(project, overrideRel) === override);
    check("library rules updated", read(project, ".compfolio/library/button.md").includes(marker));
    check("button.tsx still present", existsSync(join(project, "components/ui/button.tsx")));
  } catch (error) {
    check("run completed", false, error instanceof Error ? error.message : String(error));
  } finally {
    await Promise.all(servers.map(close));
    rmSync(scratch, { recursive: true, force: true });
  }

  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}${r.detail ? `\n${r.detail}` : ""}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed ? `\n${failed} failed` : `\nAll ${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

main();
