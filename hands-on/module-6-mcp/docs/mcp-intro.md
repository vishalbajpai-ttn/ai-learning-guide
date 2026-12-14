# D63 — MCP intro note

Model Context Protocol (MCP) is the standard way for an AI host application
to discover and call external tools/resources with typed schemas.

## Roles

```text
Host (Cursor / Claude Desktop / your app)
  └─ Client (speaks MCP, lists tools, forwards calls)
       └─ Server (your process: advertises + executes tools)
            ├─ Chroma + Ollama (this lab: query, list_collections)
            └─ Scoped files (this lab: read_file, grep)
```

In Cursor, Cursor is the **host**, its embedded MCP client speaks the
protocol, and this lab's `scripts/mcp-server.ts` process is the **server**.
The server must assume the model will call anything it advertises — which is
why enforcement (allowlists, secret rejection) lives server-side, never in
tool descriptions.

## Tools vs resources

| | Tool | Resource |
|---|---|---|
| Shape | Function the model chooses to call, with a JSON-Schema argument object | Addressable data the host attaches by URI |
| Decided by | Model, per turn | Host/user, up front |
| This lab | `query`, `list_collections`, `read_file`, `grep` | `corpus://collections` (JSON list) |

Use a tool when the model should decide to search/read. Use a resource when
the application already knows which data belongs in context.

## Transports

| | stdio | Streamable HTTP |
|---|---|---|
| Who starts it | The host spawns the process | You run a long-lived server |
| Reachable by | Only that host, via pipes | Any client that can reach the URL |
| Auth surface | None needed locally (no port) | You own auth + TLS + bind address |
| Use when | Local dev servers (this lab) | Shared/hosted tool servers |

This lab uses **stdio** deliberately: no listening port, lifetime tied to
the editor session, and the no-auth Chroma server is only ever reached from
localhost processes. Putting this server on HTTP without auth would expose
the corpus tooling to the network.

## Security model of this server (D67)

- **Read-only tools only**, annotated `readOnlyHint` — and, more importantly,
  implemented read-only (no write/delete tool exists).
- **Collection allowlist** (`MCP_ALLOW_COLLECTIONS`): `query`/`list_collections`
  only ever expose allowlisted collections, checked before any embedding or
  Chroma call.
- **Path allowlist** (`MCP_ALLOW_PATHS`): targets are `realpath`-resolved
  (kills `..` traversal and symlink escapes) and must sit under a root.
- **Secret files refused** (`.env*`, `*.pem`, `*.key`, `id_rsa*`, names
  containing credential/secret) and **secret-looking values redacted** from
  everything returned (`API_KEY=…`, `Bearer …`, `sk-…`).
- Tool **descriptions are prompts, not controls** — the checks above run
  server-side on every call regardless of what the model was told.
