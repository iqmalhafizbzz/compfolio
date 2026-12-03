import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createServer as createHttp, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "../server";
import { createConsumerSource } from "./consumer";
import { createRepoSource } from "./repo";

const root = resolve(fileURLToPath(import.meta.url), "../../../../..");
const publicDir = join(root, "apps/docs/public");
const project = mkdtempSync(join(tmpdir(), "compfolio-consumer-mcp-"));
const requests: string[] = [];
let http: Server | undefined;
let registry = "";

function startStatic(port = 0): Promise<Server> {
  const server = createHttp((req, res) => {
    const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
    requests.push(path);
    const file = join(publicDir, path);
    if (!file.startsWith(publicDir + sep) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": "application/json" }).end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}
const stop = (s: Server) => new Promise<void>((ok) => s.close(() => ok()));

const put = (rel: string, body: string) => {
  mkdirSync(join(project, rel, ".."), { recursive: true });
  writeFileSync(join(project, rel), body);
};

async function connect(registryUrl: string, cwd = project) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(createConsumerSource({ cwd, registry: registryUrl })).connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return async (name: string, args: Record<string, unknown> = {}) => {
    const res = await client.callTool({ name, arguments: args });
    return { isError: res.isError === true, text: (res.content as { text: string }[]).map((c) => c.text).join("\n") };
  };
}

beforeAll(async () => {
  put(".compfolio/library/rules/global.md", "# Global rules\n\nLIB-GLOBAL-MARK\n");
  put(".compfolio/library/rules/motion.md", "# Motion\n\nLIB-MOTION-MARK\n");
  put(".compfolio/library/motion.md", "# Motion piece\n\nSYS-MOTION-MARK\n");
  put(".compfolio/library/utils.md", "# Utils\n\nSYS-UTILS-MARK\n");
  put(".compfolio/library/tokens.md", "# Tokens\n\nSYS-TOKENS-MARK\n");
  put(".compfolio/library/button.md", "# Button\n\nPIECE-BUTTON-MARK\n");
  put(".compfolio/overrides/global.md", "# House\n\nOVR-GLOBAL-MARK\n");
  put(".compfolio/overrides/button.md", "# Mine\n\nOVR-BUTTON-MARK\n");
  http = await startStatic();
  registry = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterAll(async () => {
  if (http?.listening) await stop(http);
  rmSync(project, { recursive: true, force: true });
});

const ascending = (text: string, needles: string[]) => {
  const at = needles.map((n) => text.indexOf(n));
  return at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]));
};

describe("consumer source with the registry up", () => {
  it("get_component merges the labelled layers in order and takes source and examples from the registry", async () => {
    const call = await connect(registry);
    const { text, isError } = await call("get_component", { name: "button" });
    expect(isError).toBe(false);
    expect(
      ascending(text, [
        "## Library global (from .compfolio/library/rules/global.md)",
        "## Library motion (from .compfolio/library/rules/motion.md)",
        "## System notes: utils (from .compfolio/library/utils.md)",
        "## System notes: tokens (from .compfolio/library/tokens.md)",
        "## Component rules: button (from .compfolio/library/button.md)",
        "## Your overrides: global (from .compfolio/overrides/global.md)",
        "## Your overrides: button (from .compfolio/overrides/button.md)",
        "## Meta",
        "## Source files",
        "## Examples",
      ]),
    ).toBe(true);
    for (const mark of ["LIB-GLOBAL-MARK", "LIB-MOTION-MARK", "SYS-UTILS-MARK", "SYS-TOKENS-MARK", "PIECE-BUTTON-MARK", "OVR-GLOBAL-MARK", "OVR-BUTTON-MARK"]) {
      expect(text).toContain(mark);
    }
    const item = JSON.parse(readFileSync(join(publicDir, "r/button.json"), "utf8"));
    const code = item.files.find((f: { target: string }) => f.target === "components/ui/button.tsx").content as string;
    expect(text).toContain("### components/ui/button.tsx");
    expect(text).toContain(code.split("\n")[0]);
    expect(text).toContain("ButtonVariantsAndSizes");
    expect(text).not.toContain("Source and examples unavailable");
    // the registry's own AGENTS.md copy is not repeated as a source file
    expect(text).not.toContain("### .compfolio/library/button.md");
  });

  it("list_components comes from the registry index, with layer and status", async () => {
    const call = await connect(registry);
    const all = await call("list_components");
    expect(all.text).toMatch(/\| button \| ui \| stock \|/);
    expect(all.text).not.toContain("compfolio-rules");
    const system = await call("list_components", { layer: "system" });
    expect(system.text).toMatch(/\| utils \| system \|/);
    expect(system.text).not.toMatch(/\| button \|/);
  });

  it("the motion piece's note and the library-wide motion rules are two different layers", async () => {
    const call = await connect(registry);
    const piece = await call("get_component", { name: "motion" });
    expect(piece.isError).toBe(false);
    expect(piece.text).toContain("## Component rules: motion (from .compfolio/library/motion.md)");
    expect(piece.text).toContain("SYS-MOTION-MARK");
    expect(piece.text).toContain("## Library motion (from .compfolio/library/rules/motion.md)");
    expect(piece.text).toContain("LIB-MOTION-MARK");
    expect(piece.text).not.toContain("### .compfolio/library/motion.md");
    const rules = await call("get_rules");
    expect(rules.text).toContain("LIB-MOTION-MARK");
    expect(rules.text).not.toContain("SYS-MOTION-MARK");
  });

  it("get_rules is global + motion + global overrides", async () => {
    const call = await connect(registry);
    const { text } = await call("get_rules");
    expect(ascending(text, ["LIB-GLOBAL-MARK", "LIB-MOTION-MARK", "OVR-GLOBAL-MARK"])).toBe(true);
    expect(text).not.toContain("OVR-BUTTON-MARK");
  });

  it("get_tokens reads the registry's tokens item", async () => {
    const call = await connect(registry);
    const { text, isError } = await call("get_tokens");
    expect(isError).toBe(false);
    expect(text).toContain("`--surface-1`");
    expect(text).toContain("`--primary`");
    expect(text).toContain("`--radius-sm`");
    expect(text).toContain("`z-modal`");
  });

  it("unknown names get close names; path-ish names are refused without reading anything", async () => {
    const call = await connect(registry);
    const miss = await call("get_component", { name: "buton" });
    expect(miss.isError).toBe(true);
    expect(miss.text).toContain("button");

    requests.length = 0;
    put("secret.md", "TOP-SECRET");
    for (const name of ["../secret", "..%2Fsecret", "button/../../secret", "/etc/passwd", "button.md", ""]) {
      const res = await call("get_component", { name });
      expect(res.isError).toBe(true);
      expect(res.text).not.toContain("TOP-SECRET");
    }
    expect(requests.filter((r) => r !== "/r/registry.json")).toEqual([]);
  });

  it("search_components reads keywords from the registry items' meta and ranks exactly as repo mode does", async () => {
    const call = await connect(registry);
    const [c, s] = InMemoryTransport.createLinkedPair();
    await createServer(createRepoSource({ root, cwd: project })).connect(s);
    const repoClient = new Client({ name: "repo", version: "0.0.0" });
    await repoClient.connect(c);
    const repoCall = async (query: string) => ((await repoClient.callTool({ name: "search_components", arguments: { query } })).content as { text: string }[])[0].text;

    const pill = await call("search_components", { query: "pill" });
    expect(pill.isError).toBe(false);
    expect(pill.text).toContain("| badge | Badge | ui | keyword: pill |");
    const sw = await call("search_components", { query: "switch" });
    expect(ascending(sw.text, ["## Matches", "| switch | Switch | ui | exact name |", "## Related", "| tabs | Tabs | ui | keyword: view switcher |"])).toBe(true);
    for (const query of ["switch", "pill", "toast", "modal", "dailog", "menu", "zzqx"]) {
      expect((await call("search_components", { query })).text, query).toBe(await repoCall(query));
    }
  });

  it("caches registry responses for the server's lifetime", async () => {
    const call = await connect(registry);
    await call("get_component", { name: "button" });
    requests.length = 0;
    await call("get_component", { name: "button" });
    expect(requests).toEqual([]);
  });
});

describe("consumer source with the registry down", () => {
  it("still returns the rules, and says source and examples are unavailable", async () => {
    await stop(http!);
    const call = await connect(registry);
    const { text, isError } = await call("get_component", { name: "button" });
    expect(isError).toBe(false);
    for (const mark of ["LIB-GLOBAL-MARK", "LIB-MOTION-MARK", "PIECE-BUTTON-MARK", "OVR-GLOBAL-MARK", "OVR-BUTTON-MARK"]) {
      expect(text).toContain(mark);
    }
    expect(text).toContain(`Source and examples unavailable: registry at ${registry} not reachable`);
    expect(text).not.toContain("### components/ui/button.tsx");

    const list = await call("list_components");
    expect(list.text).toContain("button");
    expect(list.text).toMatch(/\| motion \|/); // a piece again: the library-wide rules live in library/rules/
    expect(list.text).not.toMatch(/\| (global|rules) \|/);
    expect(list.text).toContain("not reachable");

    const rules = await call("get_rules");
    expect(rules.text).toContain("LIB-GLOBAL-MARK");

    const missing = await call("get_component", { name: "nonesuch" });
    expect(missing.isError).toBe(true);
  });

  it("search_components falls back to names only when the registry is down, with the notice", async () => {
    const call = await connect(registry);
    const sw = await call("search_components", { query: "switch" });
    expect(sw.isError).toBe(false);
    expect(sw.text).toContain("not reachable");
    expect(sw.text).toContain("No components match");
    const button = await call("search_components", { query: "button" });
    expect(button.text).toContain("| button | button | ui | exact name |");
    expect((await call("search_components", { query: "pill" })).text).toContain('No components match "pill"');
  });

  it("get_tokens says where its values came from when the registry is down", async () => {
    const call = await connect(registry);
    const { text } = await call("get_tokens");
    expect(text).toContain("not reachable");
  });
});

describe("consumer source guards", () => {
  const serveRaw = (handler: Parameters<typeof createHttp>[1]) =>
    new Promise<Server>((ok) => {
      const server = createHttp(handler);
      server.listen(0, "127.0.0.1", () => ok(server));
    });
  const urlOf = (s: Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;

  it("treats a 200 with the wrong shape (another server on the port) as unreachable", async () => {
    const other = await serveRaw((_req, res) => void res.writeHead(200, { "content-type": "application/json" }).end("{}"));
    try {
      const call = await connect(urlOf(other));
      const list = await call("list_components");
      expect(list.isError).toBe(false);
      expect(list.text).toContain("not reachable");
      const piece = await call("get_component", { name: "button" });
      expect(piece.isError).toBe(false);
      expect(piece.text).toContain("PIECE-BUTTON-MARK");
      expect(piece.text).toContain("Source and examples unavailable");
    } finally {
      await stop(other);
    }
  });

  it("a server that accepts but never answers times out and still returns rules plus the note", async () => {
    const hung = await serveRaw(() => {});
    try {
      const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
      await createServer(createConsumerSource({ cwd: project, registry: urlOf(hung), timeoutMs: 150 })).connect(serverSide);
      const client = new Client({ name: "test", version: "0.0.0" });
      await client.connect(clientSide);
      const started = Date.now();
      const res = await client.callTool({ name: "get_component", arguments: { name: "button" } });
      const text = (res.content as { text: string }[])[0].text;
      expect(Date.now() - started).toBeLessThan(2000);
      expect(text).toContain("PIECE-BUTTON-MARK");
      expect(text).toContain("Source and examples unavailable: registry at");
    } finally {
      hung.closeAllConnections();
      await stop(hung);
    }
  });
});
