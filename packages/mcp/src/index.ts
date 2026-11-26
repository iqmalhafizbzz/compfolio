import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { parseArgs, selectMode } from "./mode";
import { createServer } from "./server";
import type { ContentSource } from "./sources/types";

async function sourceFor(): Promise<ContentSource> {
  const mode = selectMode({ args: parseArgs(process.argv.slice(2)), cwd: process.cwd() });
  // Each branch loads only its own module, so repo mode never pulls in the consumer code and vice versa.
  if (mode.source === "repo") return (await import("./sources/repo")).createRepoSource({ cwd: mode.cwd });
  return (await import("./sources/consumer")).createConsumerSource({ cwd: mode.cwd, registry: mode.registry });
}

try {
  await createServer(await sourceFor()).connect(new StdioServerTransport());
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
