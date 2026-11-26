import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "./server";
import { createRepoSource } from "./sources/repo";

const root = resolve(fileURLToPath(import.meta.url), "../../../..");
const cwd = mkdtempSync(join(tmpdir(), "compfolio-mcp-"));
let client: Client;

async function call(name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  const content = res.content as { type: string; text: string }[];
  return { isError: res.isError === true, text: content.map((c) => c.text).join("\n") };
}

beforeAll(async () => {
  mkdirSync(join(cwd, ".compfolio/overrides"), { recursive: true });
  writeFileSync(join(cwd, ".compfolio/overrides/button.md"), "# Button override\n\nAlways say please.\n");
  writeFileSync(join(cwd, ".compfolio/overrides/global.md"), "# House rules\n\nNo emoji.\n");
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(createRepoSource({ root, cwd })).connect(serverSide);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
});

afterAll(() => rmSync(cwd, { recursive: true, force: true }));

const order = (text: string, needles: string[]) => needles.map((n) => text.indexOf(n));
const ascending = (xs: number[]) => xs.every((x, i) => x >= 0 && (i === 0 || x > xs[i - 1]));

describe("tools", () => {
  it("exposes exactly the four spec tools, each with a description", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["get_component", "get_rules", "get_tokens", "list_components"]);
    for (const t of tools) expect(t.description).toBeTruthy();
  });

  it("list_components filters by layer and status", async () => {
    const all = await call("list_components");
    expect(all.text).toContain("button");
    expect(all.text).toContain("utils");

    const system = await call("list_components", { layer: "system" });
    expect(system.text).toContain("utils");
    expect(system.text).not.toMatch(/\bbutton\b/);

    const none = await call("list_components", { status: "deprecated" });
    expect(none.isError).toBe(false);
    expect(none.text).not.toMatch(/\bbutton\b/);
  });

  it("get_component merges rule layers in order, then meta, source and examples", async () => {
    const { text, isError } = await call("get_component", { name: "button" });
    expect(isError).toBe(false);
    expect(
      ascending(
        order(text, [
          "## Library global (from rules/global.md)",
          "## Library motion (from rules/motion.md)",
          "## System notes: utils (from system/utils/AGENTS.md)",
          "## System notes: tokens (from system/tokens/AGENTS.md)",
          "## Component rules: button (from ui/button/AGENTS.md)",
          "## Your overrides: global (from .compfolio/overrides/global.md)",
          "## Your overrides: button (from .compfolio/overrides/button.md)",
          "## Meta",
          "## Source files",
          "## Examples",
        ]),
      ),
    ).toBe(true);
    expect(text).toContain("Always say please.");
    expect(text).toContain("export { Button");
    expect(text).toContain("button.tsx");
  });

  it("get_component works without overrides", async () => {
    const none = mkdtempSync(join(tmpdir(), "compfolio-mcp-none-"));
    const [c, s] = InMemoryTransport.createLinkedPair();
    await createServer(createRepoSource({ root, cwd: none })).connect(s);
    const bare = new Client({ name: "bare", version: "0.0.0" });
    await bare.connect(c);
    const res = await bare.callTool({ name: "get_component", arguments: { name: "button" } });
    const text = (res.content as { text: string }[])[0].text;
    expect(text).toContain("## Library global");
    expect(text).not.toContain("Your overrides");
    rmSync(none, { recursive: true, force: true });
  });

  it("get_component for a system piece has no System notes for itself", async () => {
    const { text } = await call("get_component", { name: "utils" });
    expect(text).not.toContain("## System notes: utils");
    expect(text).not.toContain("## System notes: tokens");
  });

  it("get_component on a misspelt name is an error that names the close match", async () => {
    const { text, isError } = await call("get_component", { name: "buton" });
    expect(isError).toBe(true);
    expect(text).toContain("button");
  });

  it("get_tokens lists semantic tokens with primitives, and the what-to-use sections", async () => {
    const { text } = await call("get_tokens");
    expect(text).toContain("--primary");
    expect(text).toContain("--muted-foreground");
    expect(text).toContain("--color-neutral-500");
    expect(text).toMatch(/z-index/i);
    for (const h of ["Sizes", "Tokens and colour", "Surfaces and shadows", "Borders", "Focus"]) expect(text).toContain(`## ${h}`);
    expect(text).toContain("Form controls (input, textarea, select trigger)");
  });

  it("get_rules returns global, motion and the global override only", async () => {
    const { text } = await call("get_rules");
    expect(ascending(order(text, ["## Library global", "## Library motion", "## Your overrides: global"]))).toBe(true);
    expect(text).toContain("No emoji.");
    expect(text).not.toContain("Always say please.");
  });
});
