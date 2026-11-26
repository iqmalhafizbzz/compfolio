import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { expect, it } from "vitest";

const root = resolve(fileURLToPath(import.meta.url), "../../../..");

it("the entry point serves the tools over stdio", async () => {
  const transport = new StdioClientTransport({ command: resolve(root, "node_modules/.bin/tsx"), args: ["packages/mcp/src/index.ts"], cwd: root, stderr: "ignore" });
  const client = new Client({ name: "stdio-test", version: "0.0.0" });
  try {
    await client.connect(transport);
    const res = await client.callTool({ name: "list_components", arguments: { layer: "system" } });
    expect((res.content as { text: string }[])[0].text).toContain("utils");
  } finally {
    await client.close();
  }
}, 120_000);
