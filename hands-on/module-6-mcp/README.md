# Module 6 — Model Context Protocol (MCP) (hands-on)

Goal: expose the Module 4 corpus search and scoped repository reads as MCP tools that any MCP host (Cursor, Claude Desktop, your own client) can discover and call — with server-side allowlists as the security boundary. Covers **D63–D67** from the weekly plan.

Standalone lab (own `package.json`) using the official TypeScript SDK (`@modelcontextprotocol/sdk`). The server is **stdio-only and read-only**: four tools (`list_collections`, `query`, `read_file`, `grep`) plus one resource (`corpus://collections`).

## Prerequisites

- Node.js 22+ (24 LTS preferred)
- Ollama running with `nomic-embed-text` (for the `query` tool)
- Chroma on `127.0.0.1:8000` with the Module 4 corpus ingested:

```bash
cd ../module-0-setup && docker compose up -d     # Chroma, if not already running
cd ../module-4-rag && npm run ingest -- --fresh  # corpus_v1
```

## Setup

```bash
cd hands-on/module-6-mcp
npm install
cp .env.example .env   # optional; defaults work
```

| Variable | Default |
|----------|---------|
| `OLLAMA_HOST` / `EMBED_MODEL` | `http://127.0.0.1:11434` / `nomic-embed-text` |
| `CHROMA_URL` | `http://127.0.0.1:8000` |
| `MCP_ALLOW_COLLECTIONS` | `corpus_v1` (comma-separated allowlist) |
| `MCP_ALLOW_PATHS` | `fixtures` (comma-separated roots, relative to the lab dir) |

## Run (maps to D63–D67)

```bash
# D64/D66/D67 — test client: spawns the stdio server, lists tools, calls each
# one, and proves the two rejection paths (secret path + unlisted collection)
npm run client         # -> results/mcp-client-results.md

# D64 — run the server standalone (waits for a host on stdin/stdout)
npm run server

# D65 — attach in Cursor: copy mcp.json.example to .cursor/mcp.json, then
# open MCP settings and verify the four tools (docs/cursor-setup.md)
mkdir -p .cursor && cp mcp.json.example .cursor/mcp.json

# Tests
npm test                 # unit: allowlists, secret rejection/redaction, path escapes, tool logic
npm run test:integration # live stdio round-trip (tools list, query, traversal rejection)
npm run typecheck
```

## Layout

```
src/config/env.ts          # typed env + allowlist parsing
src/llm/ollama.ts          # /api/embed for the query tool (search_query prefix)
src/ingest/chroma.ts       # Chroma v2 REST read client (list + dense query)
src/mcp/security.ts        # D67: realpath allowlist resolution, secret-file rules, redaction
src/mcp/chromaTools.ts     # D66: listCollections/query with collection allowlist
src/mcp/repoTools.ts       # D66: read_file/grep confined to allowlisted roots
src/mcp/server.ts          # McpServer wiring: registerTool x4 (read-only) + 1 resource
scripts/mcp-server.ts      # stdio entrypoint (stdout = protocol, logs to stderr)
scripts/mcp-client.ts      # D64 test client over StdioClientTransport
fixtures/                  # sample.md, notes/research.md (read/grep targets)
docs/mcp-intro.md          # D63: host/client/server, tools vs resources, transports, security model
docs/cursor-setup.md       # D65: Cursor attach steps + screenshot instruction
mcp.json.example           # D65: copy to .cursor/mcp.json
results/mcp-client-results.md  # recorded live client run
tests/                     # security, repo/chroma tools, live stdio integration
```

## Architecture

```mermaid
flowchart LR
    HOST[Cursor host + MCP client] -->|stdio JSON-RPC| SRV[module6-tools server]
    SRV -->|embed query| OLL[Ollama nomic-embed-text]
    SRV -->|dense query| CHR[(Chroma corpus_v1)]
    SRV -->|read/grep, allowlisted| FILES[(fixtures/)]
    SRV -.->|refused| SEC[security.ts: realpath + allowlist + secret rules]
    SEC -.-> SRV
```

## Checklist (D63–D67)

| Day | Exercise | Done when… |
|-----|----------|------------|
| D63 | MCP intro note | `docs/mcp-intro.md` covers host/client/server, tools vs resources, stdio vs streamable HTTP, and this server's security model |
| D64 | stdio MCP server + test client | Server starts over stdio with read-only tools; `npm run client` connects, lists tools, and calls them successfully |
| D65 | Cursor attaches MCP | `mcp.json.example` provided and Cursor shows the four tools; screenshot step documented in `docs/cursor-setup.md` (capture `docs/cursor-mcp-tools.png` from your Cursor UI) |
| D66 | Chroma MCP tools | `query` returns cited chunks from `corpus_v1`; `list_collections` shows only allowlisted collections (live client run) |
| D67 | Allowlists + secrets | Path traversal, symlink escapes, secret filenames, and unlisted collections are rejected server-side (unit tests + live client rejections); secret-looking values are redacted from responses |

## Measured results (live run, 2026-12-13)

| Check | Result | Source |
|---|---|---|
| Tool discovery over stdio | 4 tools listed, all annotated `readOnlyHint: true` | `results/mcp-client-results.md` |
| `list_collections` | `Collections: corpus_v1` (other collections on the server hidden) | same |
| `query "refund window"` | Cited handbook chunk returned (30 days) | same |
| `read_file fixtures/sample.md` | Full text returned | same |
| `grep "30 days"` | Matches in `fixtures/sample.md` and `fixtures/notes/research.md` only | same |
| Rejection: `read_file ../module-6-mcp/.env.example` | **Rejected** — secret-looking file | same |
| Rejection: `query` on `not-allowlisted` | **Rejected** — collection not allowlisted, before any embedding/Chroma call | same + unit tests |
| Integration test (spawned server) | 1 passed (tools list, query, traversal rejection, read-only annotations) | `npm run test:integration` |

## Limitations and honest notes

- **stdio is local-trust only:** the host spawns the process; there is no network exposure and no auth because there is no socket. Streamable HTTP would need real authentication before exposing `query`/`read_file` beyond one machine.
- **One combined server:** the curriculum lists `mcp-chroma-query` and `mcp-repo` as separate servers; this lab ships one server with both tool groups (split `buildMcpServer` registrations if you want two processes).
- **grep is literal-substring**, case-insensitive, skipping `node_modules`/`.git`/binary/secret files and files over 1 MB — deliberately not regex, to keep model-supplied patterns safe.
- **Allowlists resolve at startup** (`realpath` on roots); a root created later needs a server restart. `read_file` caps output at 64 KB with a truncation note.
- **Screenshot (D65)** is a manual step in your Cursor UI — the transport is already proven headlessly by the client transcript; capture `docs/cursor-mcp-tools.png` when you attach it.
- `query` embeds through local Ollama and searches localhost Chroma only; corpus content is never sent to a hosted model by this server.

## References

- [Curriculum — Module 6](../../ai-learning-curriculum.md#module-6--model-context-protocol-mcp)
- [Weekly plan — Weeks 13–14](../../ai-learning-weekly-plan.md#week-13--supervisor-first-mcp-server-module-5-6)
- [Hands-on INDEX](../INDEX.md)
- [Module 4 — RAG lab (the corpus this server queries)](../module-4-rag/)
- MCP TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk
