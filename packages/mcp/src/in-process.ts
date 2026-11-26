import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "./server";
import type { ContentSource } from "./sources/types";

/** Runs the real server against `source` in this process (no stdio) and returns a function that calls its tools. */
export async function connectInProcess(source: ContentSource) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(source).connect(serverSide);
  const client = new Client({ name: "in-process", version: "0.0.0" });
  await client.connect(clientSide);
  return async (name: string, args: Record<string, unknown> = {}) => {
    const res = await client.callTool({ name, arguments: args });
    return { isError: res.isError === true, text: (res.content as { text: string }[]).map((c) => c.text).join("\n") };
  };
}
