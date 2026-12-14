#!/usr/bin/env node
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { writeResult } from "./_shared.js";

/**
 * D64 test client: spawns the stdio server, lists tools, and calls each one —
 * including two calls that must be REJECTED (path traversal / secret file and
 * a non-allowlisted collection), proving the server-side allowlist works.
 */
type CallRecord = { name: string; isError: boolean; text: string };

function resultText(result: unknown): string {
  const content = (result as { content?: unknown } | null)?.content;
  if (!Array.isArray(content)) return JSON.stringify(content);
  return content
    .map((part) => {
      const p = part as { type?: string; text?: string };
      return p.type === "text" ? (p.text ?? "") : JSON.stringify(p);
    })
    .join("\n");
}

async function main(): Promise<void> {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["tsx", "scripts/mcp-server.ts"],
    cwd: process.cwd(),
    stderr: "inherit",
  });
  const client = new Client({ name: "module6-test-client", version: "0.1.0" });
  await client.connect(transport);
  process.stderr.write("[client] connected over stdio\n");

  const records: CallRecord[] = [];
  try {
    const tools = await client.listTools();
    const toolNames = tools.tools.map((t) => t.name);
    process.stdout.write(`tools: ${toolNames.join(", ")}\n`);
    records.push({ name: "listTools", isError: false, text: toolNames.join(", ") });

    const calls: { name: string; args: Record<string, unknown> }[] = [
      { name: "list_collections", args: {} },
      { name: "query", args: { query: "refund window", topK: 3 } },
      { name: "read_file", args: { path: "fixtures/sample.md" } },
      { name: "grep", args: { pattern: "30 days" } },
      { name: "read_file", args: { path: "../module-6-mcp/.env.example" } },
      { name: "query", args: { query: "anything", collection: "not-allowlisted" } },
    ];
    for (const call of calls) {
      const result = await client.callTool({ name: call.name, arguments: call.args });
      const text = resultText(result);
      const isError = Boolean((result as { isError?: boolean }).isError);
      records.push({ name: `${call.name} ${JSON.stringify(call.args)}`, isError, text });
      process.stdout.write(`--- ${call.name} ${JSON.stringify(call.args)} ${isError ? "[REJECTED]" : ""}\n${text.slice(0, 400)}\n`);
    }

    const resource = await client.readResource({ uri: "corpus://collections" });
    const resourceText = resource.contents
      .map((c) => ("text" in c ? c.text : JSON.stringify(c)))
      .join("\n");
    records.push({ name: "readResource corpus://collections", isError: false, text: resourceText });
  } finally {
    await client.close();
  }

  const lines = [
    "# MCP client results (D64/D66/D67)",
    "",
    ...records.map(
      (r) => `## ${r.name} ${r.isError ? "— REJECTED (expected for allowlist probes)" : ""}\n\n\`\`\`text\n${r.text.slice(0, 2000)}\n\`\`\`\n`,
    ),
  ];
  await writeResult("mcp-client-results.md", lines.join("\n"));
  process.stdout.write("Wrote results/mcp-client-results.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
