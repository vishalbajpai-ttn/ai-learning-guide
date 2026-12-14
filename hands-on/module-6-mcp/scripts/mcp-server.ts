#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { env, parseAllowList } from "../src/config/env.js";
import { createChromaTools } from "../src/mcp/chromaTools.js";
import { createRepoTools } from "../src/mcp/repoTools.js";
import { buildMcpServer } from "../src/mcp/server.js";
import { resolveRoots } from "../src/mcp/security.js";

/**
 * D64: stdio MCP server entrypoint. stdout is the protocol channel —
 * everything logged here goes to stderr only.
 */
async function main(): Promise<void> {
  const roots = await resolveRoots(parseAllowList(env.MCP_ALLOW_PATHS));
  const chroma = createChromaTools({ allowedCollections: parseAllowList(env.MCP_ALLOW_COLLECTIONS) });
  const repo = createRepoTools(roots);
  const server = buildMcpServer({ chroma, repo });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(
    `[module6-tools] stdio server ready; collections=[${chroma.allowedCollections.join(",")}] roots=[${roots.join(",")}]\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
