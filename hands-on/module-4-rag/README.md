# Module 4 — RAG D1–D13 (hands-on)

Goal: build the full retrieval-augmented generation pipeline in TypeScript — ingest, chunk, embed, index in Chroma, retrieve (dense + hybrid), generate grounded answers with citations, evaluate, and ship it as CLI + HTTP API. Covers **D26–D55** from the weekly plan.

Standalone lab (own `package.json`) mirroring Modules 2–3. Ollama via native `fetch` (`src/llm/ollama.ts`), Chroma via its v2 REST API (`src/ingest/chroma.ts`, same pattern as Module 0 — collections are created with explicit **cosine** space because Chroma's default is squared L2).

## Prerequisites

- Node.js 22+ (24 LTS preferred)
- Ollama running with `llama3.2` and `nomic-embed-text`
- Chroma server on `127.0.0.1:8000` — reuse Module 0's compose file:

```bash
cd ../module-0-setup && docker compose up -d   # chromadb/chroma:1.5.3, localhost only
```

## Setup

```bash
cd hands-on/module-4-rag
npm install
cp .env.example .env   # optional; defaults work
npm run make:pdf       # regenerates fixtures/corpus/policy.pdf
```

| Variable | Default |
|----------|---------|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` |
| `CHAT_MODEL` / `EMBED_MODEL` | `llama3.2` / `nomic-embed-text` |
| `LLM_TEMPERATURE` | `0.2` (QA band; see the T=0 note below) |
| `CHROMA_URL` | `http://127.0.0.1:8000` |
| `COLLECTION_NAME` | `corpus_v1` |
| `API_PORT` | `3000` |

## Run (maps to D26–D55)

```bash
# D26 — LLM-only baseline on the seed set (no retrieval) -> results/baseline-seed.md
npm run baseline

# D26-D34 + D51/D52 — ingest corpus (MD+HTML+PDF) into Chroma, incremental + spans
npm run ingest            # add --fresh to drop and recreate the collection first
npm run ingest -- --tenant=acme

# D35 — fixed vs recursive chunking on the seed set -> results/chunking-compare.md
npm run eval:chunking

# D36 — top-k sweep 3/5/8/12 on the full set -> results/topk-sweep.md
npm run eval:topk

# D37 — l2 vs cosine collection space -> results/distance-compare.md
npm run eval:distance

# D40/D42 — CLI ask (dense, hybrid, rewrite, streaming)
npm run ask -- "What is the return window for the monthly plan?"
npm run ask -- --hybrid --rewrite "and what about the annual plan?"
npm run ask -- --stream "your question"

# D45 — per-stage latency profile (dense vs hybrid+rewrite) -> results/latency-profile.md
npm run profile

# D11/D48-D50 — full eval: recall@k + MRR + LLM-judge faithfulness + refusals
npm run eval              # writes results/eval-scores.json, eval-recall.md/.csv
npm run eval:gate         # records baseline first run; fails on regression after

# D13 — HTTP API (POST /ask, Appendix-C shape) + health check
npm run server
curl -s localhost:3000/health
curl -s -X POST localhost:3000/ask -H 'content-type: application/json' \
  -d '{"question":"What is the return window for the monthly plan?"}'

# Tests
npm test                  # unit tests (no network): loaders, chunking, BM25/RRF,
                          # prompt assembly, embedding cache, metrics, ingest, server
npm run test:integration  # live Ollama + Chroma: end-to-end ask, tenant isolation, injection
npm run typecheck
```

## Layout

```
fixtures/corpus/         # handbook.md, billing-guide.html, policy.pdf (generated)
eval/questions.jsonl     # 58 questions: 10 seed + 42 full + 6 negative-refusal
docs/                    # rag-anatomy.md (D1), corpus-manifest.md, ethics-log.md
src/config/env.ts        # typed env (zod)
src/llm/ollama.ts        # native chat + streaming + /api/embed
src/ingest/loaders.ts    # D2: markdown / HTML / PDF loaders + normalization
src/ingest/chunking.ts   # D3: fixed + recursive, stable ids, stats
src/ingest/embeddings.ts # D4: search_document:/search_query: prefixes, hash cache
src/ingest/chroma.ts     # D5: v2 REST client, cosine collections, upsert/query/get
src/rag/ingest.ts        # D12: incremental ingest, dead-letter, spans
src/rag/retrieve.ts      # D6/D10: dense retrieval + tenant where-filter
src/rag/hybrid.ts        # D9: BM25 index, RRF fusion, query rewriting
src/rag/prompt.ts        # D7/D8: context assembly, budget, citations, grounded system prompt
src/rag/generate.ts      # D8: ask (dense/hybrid, refusal, citation repair) + streaming
src/eval/metrics.ts      # D11: recall@k, MRR, deterministic answer check
src/eval/judge.ts        # D11: LLM-as-judge faithfulness (D19 rubric reused)
src/api/server.ts        # D13: POST /ask (node:http, zod-validated)
src/obs/trace.ts         # D12: per-stage span recorder (OTEL-shaped JSON)
scripts/                 # one demo/eval script per stage (see Run above)
results/                 # generated evidence tables/CSV/JSON from live runs
```

## Architecture

```mermaid
flowchart LR
    DOCS[Corpus: MD / HTML / PDF] --> LOAD[Loaders D2]
    LOAD --> CHUNK[Chunking D3]
    CHUNK --> EMB[Embed + cache D4]
    EMB --> CHR[(Chroma cosine D5)]
    Q[Question] --> QE[Embed query D6]
    QE --> RET[Retrieve top-k D6]
    CHR --> RET
    CHR --> BM25[BM25 D9]
    Q --> BM25
    RET --> RRF[RRF fusion + rewrite D9]
    BM25 --> RRF
    RRF --> PROMPT[Prompt assembly D7]
    PROMPT --> GEN[Generate grounded D8]
    GEN --> ANS[Answer + citations]
    EVAL[Eval: recall/MRR/judge D11] -.->|measures| RET
    EVAL -.->|measures| GEN
```

## Checklist (D26–D55)

| Stage | Exercise | Done when… |
|-------|----------|------------|
| D1 | Framing + seed eval | Corpus chosen (3 doc types); 10 seed questions; LLM-only baseline recorded (0/10 strict — the model hedges without context); `docs/rag-anatomy.md`, `docs/ethics-log.md` started |
| D2 | Loaders | Markdown (headings→metadata), HTML (boilerplate stripped), PDF (text layer) loaders + tests |
| D3 | Chunking | Fixed + recursive implemented with offsets/stats; choice made with eval evidence (D35) |
| D4 | Embeddings | Batched `/api/embed` with `search_document:`/`search_query:` prefixes; content-hash cache — re-run makes 0 embed calls (test) |
| D5 | Chroma | Cosine collection created explicitly; stable `doc:section:offset` ids; re-ingest creates no duplicates |
| D6 | Dense retrieval | Top-k sweep + l2-vs-cosine comparison recorded (D36/D37) |
| D7 | Prompt assembly | `[doc_id:chunk]` citations, token budget, refusal when retrieval is empty/weak |
| D8 | Generation | Grounded system prompt (context = untrusted data), T=0.2 QA band, citation validation + one repair retry, streaming path |
| D9 | Hybrid | BM25 + RRF prototype; query-rewrite spike chosen over a local cross-encoder; per-stage latency profile (D45) |
| D10 | Filters/tenants | Metadata `where` filter; tenant isolation test (tenant A never retrieves B) |
| D11 | Eval harness | ≥50 QA pairs (58 here: 52 answerable + 6 negative); recall@k/MRR script + CSV; LLM-judge faithfulness; CI gate records baseline and fails on regression beyond tolerance |
| D12 | Ingest ops | Incremental ingest (hash skip), dead-letter list for poison files, per-stage spans |
| D13 | API + CLI | `POST /ask` (answer, sources, model, latencyMs), CLI `ingest`/`ask`, this README |

## Measured results (live run, 2026-12-12)

| Metric | Result | Source |
|---|---|---|
| LLM-only baseline (seed, strict substring) | **0/10** | `results/baseline-seed.md` |
| Recall@5 / Recall@8 (dense, 52 answerable) | **0.962 / 0.981** | `results/eval-scores.json` |
| MRR | **0.945** | same |
| Deterministic answer pass rate (15 judged subset) | **0.933** | same |
| LLM-as-judge faithfulness (15 subset) | **0.467** (varies 0.33–0.47 across runs) | same — see Limitations |
| Negative-question refusal rate | **6/6** | same |
| Ingest | 19 chunks, 3 doc types, 0 dead-letter; fresh re-ingest = 19 cache hits, 0 embed calls | `results/ingest-report.md` |
| Top-k sweep | k=3: 0.962 · k=5: 0.962 · k=8: 0.981 · k=12: 1.000 (avg context 403→1620 tokens) | `results/topk-sweep.md` |
| Latency profile | Retrieve 54–630ms; generation 12–20s dominates locally | `results/latency-profile.md` |

## Limitations and honest findings

- **LLM-as-judge noise:** with local `llama3.2` as judge, faithfulness scored 0.33–0.47 across identical runs while the same answers pass deterministically at 0.933. Judge reasons included false "chunk id not present" claims. The deterministic answer check is the stable signal; treat the judge score as a lower bound and calibrate against human labels before trusting it (Module 2, D19 lesson, confirmed live).
- **Temperature 0 refusal trap:** at T=0 the greedy path deterministically outputs the exact refusal sentence quoted in the system prompt, even with the answer chunk ranked first (distance 0.28). The QA band (0.2) answers correctly. This is why the curriculum puts QA at 0.2–0.5, not 0.
- **Chunking/distance ties on this corpus:** sections are small (<512 tokens), so fixed and recursive produce identical chunks (recall@8 = 1.000 both, seed set); l2 vs cosine also tied on the seed set (embeddings are near-normalized). Ties are reported as ties; defaults follow the larger-docs argument (recursive, cosine).
- **Prompt injection:** delimiters + anti-injection system wording stopped the poison test after strengthening, but a small local model obeyed a poisoned chunk in an earlier run. Delimiters are a first control, not a guarantee — see `docs/ethics-log.md`.
- **Spans:** `src/obs/trace.ts` emits OTEL-shaped JSON spans without the SDK; real OpenTelemetry wiring is Module 8.
- **Token counting** is the chars/4 estimate, used for budgets and stats; provider usage counts are logged in Module 3's client.
- **Capstone port:** the separate `ai-rag-capstone` repo (Module 4 integration target per INDEX) can adopt this lab's `src/` tree wholesale; this folder stays the experiment lab.

## References

- [Curriculum — Module 4](../../ai-learning-curriculum.md#module-4--retrieval-augmented-generation-rag-d1d13)
- [Weekly plan — Weeks 6–11](../../ai-learning-weekly-plan.md#week-6--corpus-loaders-chunking-baseline-module-4)
- [Hands-on INDEX](../INDEX.md)
- [Module 0 — Chroma setup](../module-0-setup/)
