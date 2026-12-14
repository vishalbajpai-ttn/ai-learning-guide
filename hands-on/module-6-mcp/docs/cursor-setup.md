# D65 — Attach this server in Cursor

This lab ships a ready-to-copy MCP config as `mcp.json.example` in the lab root. Copy it into place (adjust `cwd` to your checkout path if you run the lab elsewhere):

```bash
cd hands-on/module-6-mcp
mkdir -p .cursor
cp mcp.json.example .cursor/mcp.json
```

```json
{
  "mcpServers": {
    "module6-tools": {
      "command": "npx",
      "args": ["tsx", "scripts/mcp-server.ts"],
      "cwd": "/Users/vishalbajpai/Documents/projects/learning/AI-learning/hands-on/module-6-mcp"
    }
  }
}
```

## Verify in Cursor

1. Open Cursor Settings → MCP (or the Command Palette → "Open MCP Settings").
2. The `module6-tools` server should appear enabled, showing tools:
   `list_collections`, `query`, `read_file`, `grep` — all read-only.
3. In chat/agent mode, ask: *"Use the query tool to find the refund window."*
   Cursor should propose the tool call; approving it returns cited chunks.
4. Try a rejected call for contrast: ask it to read `../module-6-mcp/.env.example`
   via `read_file` — the server refuses (secret-looking path), independent of
   Cursor's own approval prompts.
5. **Screenshot:** capture the MCP settings page showing the four tools and
   save it as `docs/cursor-mcp-tools.png` next to this file. (The transport
   itself is already verified headlessly by `npm run client` →
   `results/mcp-client-results.md`; the screenshot is the human-in-Cursor
   evidence for this step.)

## Notes

- The server is stdio: Cursor spawns it per session via `npx tsx`. Nothing
  listens on a port.
- Prerequisites are the usual lab ones: Ollama + embeddings model running,
  Chroma up, Module 4 corpus ingested into `corpus_v1`
  (`cd ../module-4-rag && npm run ingest -- --fresh` if empty).
- Allowlists are env-driven (`MCP_ALLOW_COLLECTIONS`, `MCP_ALLOW_PATHS` in
  `.env.example`); edit `.env` locally to widen/narrow exposure.
