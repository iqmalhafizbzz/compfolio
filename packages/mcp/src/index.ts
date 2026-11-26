import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server";
import { createRepoSource } from "./sources/repo";

await createServer(createRepoSource()).connect(new StdioServerTransport());
