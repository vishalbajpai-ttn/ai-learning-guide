import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createChromaTools, formatHits } from "./chromaTools.js";
import { GrepArgs, ReadFileArgs, type RepoTools } from "./repoTools.js";
import { QueryArgs } from "./chromaTools.js";

/**
 * D64/D66: one stdio MCP server exposing read-only tools. Every tool is
 * annotated read-only; there is deliberately no write/delete tool. The
 * factory logic in chromaTools/repoTools carries the allowlist checks —
 * this file is only protocol wiring.
 */
export type McpDeps = {
  chroma: ReturnType<typeof createChromaTools>;
  repo: RepoTools;
};

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: false } as const;

export function buildMcpServer(deps: McpDeps): McpServer {
  const server = new McpServer({ name: "module6-tools", version: "0.1.0" });

  server.registerTool(
    "list_collections",
    {
      title: "List collections",
      description:
        "List the vector-store collections this server is allowed to expose. Read-only; only allowlisted collections are returned.",
      annotations: READ_ONLY,
    },
    async () => {
      const names = await deps.chroma.listCollections();
      return textResult(names.length ? `Collections: ${names.join(", ")}` : "No allowlisted collections exist.");
    },
  );

  server.registerTool(
    "query",
    {
      title: "Query documents",
      description:
        "Semantic search over an allowlisted document collection. Returns cited chunks as [id] (title - section) text. Read-only.",
      inputSchema: {
        query: QueryArgs.shape.query,
        collection: QueryArgs.shape.collection,
        topK: QueryArgs.shape.topK,
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const hits = await deps.chroma.query(args);
      return textResult(formatHits(hits));
    },
  );

  server.registerTool(
    "read_file",
    {
      title: "Read a file",
      description:
        "Read a text file inside an allowlisted directory (default: fixtures/). Paths outside the allowlist and secret-looking files are refused; secret-looking values are redacted. Read-only.",
      inputSchema: { path: ReadFileArgs.shape.path },
      annotations: READ_ONLY,
    },
    async (args) => textResult(await deps.repo.readFile(args)),
  );

  server.registerTool(
    "grep",
    {
      title: "Search file contents",
      description:
        "Literal text search (not regex) inside allowlisted directories. Skips node_modules, .git, binary and secret-looking files; values are redacted. Read-only.",
      inputSchema: {
        pattern: GrepArgs.shape.pattern,
        path: GrepArgs.shape.path,
        maxResults: GrepArgs.shape.maxResults,
      },
      annotations: READ_ONLY,
    },
    async (args) => textResult(await deps.repo.grep(args)),
  );

  server.registerResource(
    "collections",
    "corpus://collections",
    {
      title: "Allowlisted collections",
      description: "JSON list of collections this server may expose.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify({ collections: await deps.chroma.listCollections() }, null, 2),
        },
      ],
    }),
  );

  return server;
}
