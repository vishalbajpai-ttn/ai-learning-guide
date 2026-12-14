import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { describe, expect, it } from "vitest";

/**
 * Live MCP-over-stdio integration (D64/D66/D67): spawns the real server,
 * lists tools, and calls them. Needs Ollama embeddings + Chroma corpus_v1
 * from Module 4. Run: npm run test:integration
 */
const runIntegration = process.env.RUN_MODULE6_INTEGRATION === "1";

function textOf(result: unknown): string {
  const content = (result as { content?: unknown } | null)?.content;
  if (!Array.isArray(content)) return "";
  return content.map((p) => ((p as { text?: string }).text ?? "")).join("\n");
}

describe.runIf(runIntegration)("MCP stdio server (live)", () => {
  it("lists tools and serves allowed calls while rejecting escapes", async () => {
    const transport = new StdioClientTransport({
      command: "npx",
      args: ["tsx", "scripts/mcp-server.ts"],
      cwd: process.cwd(),
      stderr: "inherit",
    });
    const client = new Client({ name: "module6-integration-test", version: "0.1.0" });
    await client.connect(transport);
    try {
      const tools = await client.listTools();
      const names = tools.tools.map((t) => t.name);
      expect(names).toEqual(expect.arrayContaining(["list_collections", "query", "read_file", "grep"]));
      for (const tool of tools.tools) {
        expect(tool.annotations?.readOnlyHint).toBe(true);
      }

      const collections = await client.callTool({ name: "list_collections", arguments: {} });
      expect(textOf(collections)).toContain("corpus_v1");

      const query = await client.callTool({ name: "query", arguments: { query: "refund window", topK: 3 } });
      expect(textOf(query)).toContain("30 days");

      const traversal = await client.callTool({
        name: "read_file",
        arguments: { path: "../module-6-mcp/.env.example" },
      });
      expect(Boolean((traversal as { isError?: boolean }).isError)).toBe(true);
    } finally {
      await client.close();
    }
  }, 300_000);
});
