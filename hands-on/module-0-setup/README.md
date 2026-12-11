# Module 0 — Environment & mental models (hands-on)

Goal: prove the local stack works end-to-end — **Node/TS project → Ollama → Chroma** — before any RAG code (Module 4). Covers weekly-plan **D01–D05** (D06–D10 are shared with Module 1; see [INDEX](../INDEX.md)).

This lab is standalone (own `package.json`), mirroring [Module 3](../module-3-genai-stack/README.md). It talks to Ollama and Chroma over raw `fetch` — intentionally no AI-SDK/Chroma client yet; those arrive in Modules 3–4.

## Prerequisites

| Requirement | Check |
|-------------|-------|
| Node.js 22+ (24 LTS preferred) | `node --version` |
| Ollama running | `ollama list` shows `llama3.2` + `nomic-embed-text` |
| Docker (for Chroma) | `docker --version` |

## Setup

```bash
cd hands-on/module-0-setup
npm install
cp .env.example .env   # optional; defaults work

# Chroma — only if nothing is already listening on :8000
docker compose up -d
curl http://127.0.0.1:8000/api/v2/heartbeat
```

`docker-compose.yml` pins `chromadb/chroma:1.5.3` and binds **127.0.0.1:8000 only** (D03). If your port 8000 is already served by another Chroma, reuse it — the lab just needs the HTTP API.

| Variable | Default |
|----------|---------|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` |
| `CHAT_MODEL` | `llama3.2` |
| `EMBED_MODEL` | `nomic-embed-text` |
| `CHROMA_URL` | `http://127.0.0.1:8000` |
| `COLLECTION_NAME` | `corpus_v1` |

## Run (maps to D01–D05)

**D01 + D03 — environment check**

```bash
npm run check:env
```

Verifies Node version, both Ollama models installed, a chat ping, and the Chroma heartbeat. Prints PASS/FAIL lines; exits non-zero on failure.

**D04 — hello embed + query**

```bash
npm run hello:embed
```

Embeds 3 fixture strings with `nomic-embed-text`, upserts them into the `corpus_v1` **cosine** collection (created on first run), queries *"How many days do I have to return an item?"* and asserts top-1 is the refund-window doc. Re-running is safe (upsert overwrites by id).

**D02/D05 — project + corpus note**

This folder itself is the D02 artifact (strict TS, pinned deps, Vitest). The D05 corpus choice (≥3 doc types for the later capstone) is in [docs/corpus-choice.md](./docs/corpus-choice.md); the `ai-rag-capstone` repo itself is created at Module 4.

**Tests**

```bash
npm test                 # unit tests (no services needed)
npm run typecheck
npm run test:integration # live Ollama + Chroma (needs both running)
```

## Layout

```
src/config/env.ts   # Zod-validated env
src/ollama.ts       # list models, chat once, embed (raw fetch)
src/chroma.ts       # heartbeat, ensure cosine collection, upsert, query
src/hello.ts        # D04 fixture + runHelloEmbed()
scripts/check-env.ts
scripts/hello-embed.ts
docker-compose.yml  # Chroma, localhost-only
```

## Checklist (D01–D05)

| # | Exercise | Done when… |
|---|----------|------------|
| D01 | Ollama + models | `npm run check:env` PASS on models + chat ping |
| D02 | Node/TS project | strict `tsconfig`, `npm test` passing |
| D03 | Chroma via Docker | heartbeat OK; `corpus_v1` cosine collection exists after D04 |
| D04 | Hello embed + query | `npm run hello:embed` top-1 = `refund-window` |
| D05 | Corpus choice | [docs/corpus-choice.md](./docs/corpus-choice.md) lists ≥3 doc types |

## References

- [Curriculum — Module 0](../../ai-learning-curriculum.md#module-0--environment--mental-models)
- [Weekly plan — Weeks 1–2](../../ai-learning-weekly-plan.md#week-1--ollama-chroma-repo-scaffold-module-0)
- [Hands-on INDEX](../INDEX.md)