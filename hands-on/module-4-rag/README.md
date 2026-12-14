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
| D1 | Framing + seed eval | Corpus chosen (3 doc types); 10 seed questions; LLM-only baseline recorded (0/10 strict — the model hedges without context); `docs/rag-anatomy.md`, `docs/ethics-log.md` started ([details](#d1--framing-and-seed-eval)) |
| D2 | Loaders | Markdown (headings→metadata), HTML (boilerplate stripped), PDF (text layer) loaders + tests ([details](#d2--loaders-and-normalization)) |
| D3 | Chunking | Fixed + recursive implemented with offsets/stats; choice made with eval evidence (D35) ([details](#d3--chunking-strategies)) |
| D4 | Embeddings | Batched `/api/embed` with `search_document:`/`search_query:` prefixes; content-hash cache — re-run makes 0 embed calls (test) ([details](#d4--embeddings-with-ollama)) |
| D5 | Chroma | Cosine collection created explicitly; stable `doc:section:offset` ids; re-ingest creates no duplicates ([details](#d5--chroma-collections-and-metadata)) |
| D6 | Dense retrieval | Top-k sweep + l2-vs-cosine comparison recorded (D36/D37) ([details](#d6--dense-retrieval)) |
| D7 | Prompt assembly | `[doc_id:chunk]` citations, token budget, refusal when retrieval is empty/weak ([details](#d7--prompt-assembly-and-citations)) |
| D8 | Generation | Grounded system prompt (context = untrusted data), T=0.2 QA band, citation validation + one repair retry, streaming path ([details](#d8--generation-parameters)) |
| D9 | Hybrid | BM25 + RRF prototype; query-rewrite spike chosen over a local cross-encoder; per-stage latency profile (D45) ([details](#d9--hybrid-search-and-reranking)) |
| D10 | Filters/tenants | Metadata `where` filter; tenant isolation test (tenant A never retrieves B) ([details](#d10--metadata-filters-and-multi-tenancy)) |
| D11 | Eval harness | ≥50 QA pairs (58 here: 52 answerable + 6 negative); recall@k/MRR script + CSV; LLM-judge faithfulness; CI gate records baseline and fails on regression beyond tolerance ([details](#d11--evaluation-harness-and-ci-gate)) |
| D12 | Ingest ops | Incremental ingest (hash skip), dead-letter list for poison files, per-stage spans ([details](#d12--ingest-pipeline-and-ops)) |
| D13 | API + CLI | `POST /ask` (answer, sources, model, latencyMs), CLI `ingest`/`ask`, this README ([details](#d13--api-cli-and-capstone-integration)) |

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

---

## Stage details (D1–D13)

Implementation notes and evidence behind each checklist row above.

### D1 — Framing and seed eval

Decides RAG-vs-fine-tuning before any pipeline code: changing facts, many documents, or provenance requirements point to RAG; stable style/format with many labels is where fine-tuning earns its cost. Picks a corpus of three doc types (`fixtures/corpus/`: Markdown handbook, HTML billing guide, generated PDF policy — see `docs/corpus-manifest.md`) and writes 10 seed questions with known source passages into `eval/questions.jsonl`. Runs the LLM-only baseline (`npm run baseline`, no retrieval, strict substring scoring): **0/10** — without context the model hedges instead of answering. That zero, plus `docs/rag-anatomy.md` (pipeline map) and the started `docs/ethics-log.md`, is the D1 deliverable set every later stage is measured against.

### D2 — Loaders and normalization

One loader per doc type in `src/ingest/loaders.ts`, each returning section-level documents with metadata (`source`, `title`, `section`, `docType`, `tenantId`, `corpusVersion`):

- **Markdown:** split on `#`/`##`/`###` headings; heading text becomes section metadata; the H1 title is the document title.
- **HTML:** cheerio removes `script/style/nav/header/footer/aside/form` and cookie-banner elements, then splits on `h1/h2/h3` with paragraph/list text accumulated per section — boilerplate never reaches the index.
- **PDF:** `pdf-parse` v2 text extraction, one document per page (the fixture PDF is generated by `scripts/make-pdf-fixture.mjs`). Scanned/image PDFs without a text layer are the known failure mode — the loader returns empty text rather than pretending.
- Unsupported extensions throw a clear error; ingest routes those files to the dead-letter list (D12).

Normalization is shared: CRLF→LF, trailing-spacetrim, and collapsing 3+ blank lines. Tests in `tests/loaders.test.ts` assert heading metadata, boilerplate absence, and real PDF text extraction.

### D3 — Chunking strategies

Implemented in `src/ingest/chunking.ts`. Loaders already split structurally (headings/pages), and chunking runs inside each section at a 512 estimated-token target (chars/4 estimate):

- **Fixed** (`chunkFixed`): sliding windows with 64-token overlap; simple, cuts mid-sentence.
- **Recursive** (`chunkRecursive`, ingest default): pack paragraphs, split oversize paragraphs into sentences, hard-split only a single oversize piece. Packing happens in one pass across the whole section.
- **Contextual:** embedding adds the `Title - Section` heading above the chunk body (see D4).
- **Semantic** chunking from the curriculum table is deliberately not implemented (per-boundary embedding cost; no measured need).

Every chunk gets a stable id `basename:section-slug:startOffset` plus `chunkIndex`/`startOffset` metadata, so re-ingest upserts instead of duplicating. `chunkStats` reports count and token-size distribution. The D35 comparison (`npm run eval:chunking`, seed-set recall@8) tied at 1.000 for both strategies on this small corpus; the tie-break keeps recursive for larger documents.

### D4 — Embeddings with Ollama

`src/ingest/embeddings.ts` + `embedBatch()` in `src/llm/ollama.ts`. Model: `nomic-embed-text` (768-dim), called via native `/api/embed` in batches of 16. Two rules carry most of the quality:

- **Task prefixes:** documents embed as `search_document: <Title - Section>\n<body>`, queries as `search_query: <question>`. Skipping either silently degrades ranking.
- **Content-hash cache:** vectors are cached in `.cache/embeddings.json` keyed by SHA-256 of the exact prefixed string (heading included). Unchanged text re-ingests with 0 embed calls (measured: 19 hits, 0 calls on a fresh run); a chunker or prefix change correctly misses because the string changed.

One collection = one embedding model + one dimension + one distance function; changing models means a new collection, never mixed vectors. Chunks are kept far inside the embed model's context so truncation cannot silently drop the fact being indexed. Cache behaviour is unit-tested with a counting mock embedder.

### D5 — Chroma collections and metadata

`src/ingest/chroma.ts` is a minimal Chroma v2 REST client (same pattern as Module 0). Collections are created with explicit `configuration: { hnsw: { space: "cosine" } }` — Chroma's default is squared L2, and the space cannot be changed after creation. Upserts use the stable chunk ids from D3 with string metadata (`source`, `title`, `section`, `docType`, `tenantId`, `corpusVersion`, `chunkIndex`, `startOffset`). Persistence comes from the Module 0 Docker volume (`/data` in current images; the running server here predates that path change and persists via its compose volume). Query/get responses are flattened from Chroma's nested (query) and flat (get) shapes — the two differ, and confusing them was a real bug caught live. Collection deletion is by name in the v2 API (verified against the local server).

### D6 — Dense retrieval

`denseRetrieve()` in `src/rag/retrieve.ts`: embed the question with the `search_query:` prefix (same model as the index — mandatory), query the cosine collection for top-k (default 8), return chunks with distances. Two measurements back the defaults:

- **Top-k sweep** (`npm run eval:topk`, full set): recall@3 = 0.962, @5 = 0.962, @8 = 0.981, @12 = 1.000, while average context grows 403 → 1620 tokens. k=8 is the knee.
- **l2 vs cosine** (`npm run eval:distance`, same vectors in two collections): tied at recall@8 = 1.000 on the seed set. Cosine stays the default because it matches how text embeddings are trained; the tie is reported, not hidden.

A distance cutoff on the best hit (default 0.85, heuristic) feeds the refusal path in D8: retrieval that far away is treated as no retrieval.

### D7 — Prompt assembly and citations

`src/rag/prompt.ts` builds the generator's prompt from retrieved chunks:

- **Context block:** chunks rendered as `[chunk-id] (Title - Section)\n<text>`, best-ranked first (models under-use the middle of long prompts), wrapped in `<context>` tags inside the user message.
- **Token budget:** chunks are admitted greedily in rank order until the estimated-token budget (default 2500) fills, always keeping at least the first chunk and leaving room for the answer inside `num_ctx`.
- **Citations:** the system template requires `[chunk-id]` citations copied exactly; `extractCitations`/`validateCitations` then check every cited id against the retrieved set — invented ids are flagged, and generation retries once with the validator error (D8).
- **Refusal shape:** `assembleMessages` is only called when retrieval is non-empty and trusted; the empty/weak case refuses before generation (D8).

Unit tests cover block formatting, budget truncation order, poison-text containment inside `<context>`, and invented-citation detection.

### D8 — Generation parameters

`src/rag/generate.ts` (`askQuestion`, `streamAsk`):

- **Grounded system prompt** (`ASK_SYSTEM_TEMPLATE`): answer only from `<context>`, treat retrieved text as untrusted data (explicit anti-injection wording naming common attack patterns), cite chunk ids, and reply with the exact refusal sentence when the passages don't answer.
- **Temperature:** QA band via `LLM_TEMPERATURE` (default 0.2, range 0–2 in env). Measured trap: at T=0 greedy decoding deterministically emits the quoted refusal sentence even with the answer chunk ranked first (distance 0.28), while 0.2 answers correctly — the band exists for a reason.
- **Post-checks:** refusal is also detected from answer text (`looksLikeRefusal`), so a model that refuses despite hits is flagged `refused: true`; missing/invented citations trigger exactly one repair retry with the validator error and the allowed id list.
- **Streaming:** `streamAsk` yields Ollama NDJSON deltas for the CLI `--stream` path; refusals yield whole.
- **Injection reality check:** an early poisoned-chunk test obeyed the poison despite delimiters; after the strengthened system wording plus a legitimate chunk alongside, the live test passes. Delimiters are a first control, not a guarantee (see ethics log).

### D9 — Hybrid search and reranking

`src/rag/hybrid.ts`:

- **BM25:** in-memory index over tenant-scoped chunks. Tokenisation is `[a-z0-9]+`; scoring is textbook BM25 (k1=1.5, b=0.75, `log(1 + (N-df+0.5)/(df+0.5))` IDF). Exact tokens (`PAY-402`, SKUs) are where it beats dense search.
- **RRF fusion:** dense pool (`max(3k, 20)`) and BM25 pool merge by reciprocal rank `1/(60+rank)` — rank-only, never adding BM25 scores to cosine distances (different units).
- **Query rewriting (the chosen spike):** temperature-0 LLM rewrite of follow-ups into standalone queries, with the original question as fallback on any failure. A local cross-encoder was deliberately not adopted: it needs a second model/runtime locally, and the rewrite covers the vague-query failure mode measured here. Rerank-the-top-20 remains the documented alternative in the curriculum.
- **Latency (D45):** `npm run profile` records per-stage spans — dense retrieve 54–630ms, hybrid+rewrite similar, generation 12–20s dominating locally. Retrieval sophistication is nearly free next to generation; profile before optimising either.

Unit tests cover BM25 exact-token ranking and hand-computed RRF scores.

### D10 — Metadata filters and multi-tenancy

Every chunk carries `tenantId` and `corpusVersion` metadata (D5 schema). All query paths — dense, hybrid (including its in-memory BM25 scope), CLI, agent tools, and `POST /ask` — apply the tenant filter through the single `whereForTenant()` helper in `src/rag/retrieve.ts`, so no entry point can forget it. The live integration test ingests Acme (42-day) and Globex (99-day) documents into one collection and asserts Acme queries return only Acme chunks; this caught a real `tenant_id` vs `tenantId` key mismatch during development, now unit-tested. Re-indexing follows the build-beside-live pattern: stamp `corpusVersion`, gate with D11 eval, flip `COLLECTION_NAME`/version, keep the old version for rollback. Time decay is intentionally not a global boost — recency is not relevance for policy facts.

### D11 — Evaluation harness and CI gate

Dataset (`eval/questions.jsonl`, 58 items): 10 seed (D1) grown to 52 answerable (fact, comparison, multi-hop, citation) plus 6 negative/refusal items, each answerable item carrying a verbatim `expectedSnippet` for mechanical retrieval scoring.

- **Retrieval:** `evaluateRetrieval()` computes recall@5/@8 and MRR. Measured: **0.962 / 0.981 / 0.945**.
- **Generation:** LLM-as-judge faithfulness reusing the Module 2 rubric (`src/eval/judge.ts`, score 1 only if supported *and* citations exist) — measured **0.467** on 15 items, varying 0.33–0.47 across identical runs: the small local judge is noisy (false "chunk id not present" verdicts on correct answers). The deterministic `answerLooksCorrect` token-overlap check (**0.933**) is the stable signal reported beside it.
- **Refusals:** negative questions measured through the real ask path — **6/6** after refusal detection was derived from answer text.
- **Gate:** `scripts/eval-gate.ts` records `baseline-scores.json` on first run, then fails (exit 1) when any metric drops beyond tolerance (0.02 retrieval/refusal, 0.10 faithfulness/answer-pass for small-sample variance). It fired live during development (faithfulness 0.333 vs 0.467 baseline), which is the point. Outputs: `results/eval-scores.json`, `eval-recall.md/.csv`.

Fix order the metrics enforce: retrieval first (recall/MRR), generation second (judge/pass rate).

### D12 — Ingest pipeline and ops

`src/rag/ingest.ts` (`ingestFiles`) orchestrates load → chunk → embed → upsert with per-stage spans from `src/obs/trace.ts`:

- **Incremental:** the D4 hash cache makes unchanged chunks free; stable D3 ids make upserts idempotent (no duplicates on re-run). Stats are reported per run (`embedded`, `cacheHits`, `embedCalls`).
- **Dead-letter:** each file is loaded independently; failures (unsupported type, corrupt PDF) are collected into `deadLetter[]` and written to `results/dead-letter.jsonl` by the CLI while the rest of the batch commits. Unit-tested with a poison `.txt` file.
- **Observability:** spans per stage (`load`, `embed`, `upsert`, `retrieve`, `generate`, `rewrite`) with trace id, durations, and attributes (chunk counts, k) — OTEL-shaped JSON records (`results/ingest-spans.json`); the real OpenTelemetry SDK wiring is Module 8 work, the span boundaries are already where they belong.
- **Failure modes measured live:** a stale pre-existing collection polluted retrieval until `--fresh` recreated it — ingest now supports that flag and reports collection identity up front.

### D13 — API, CLI, and capstone integration

`src/api/server.ts` (Node built-in HTTP, no framework dependency) serves:

- `POST /ask` — zod-validated `{question, topK?, tenantId?|filter?}` → Appendix-C shape `{answer, sources[{id, snippet, metadata}], model, latencyMs}` plus `refused`. Invalid bodies get 400 with per-field issues; bodies over 1 MB get 413.
- `GET /health` — `{ok: true}`.
- Listen errors (port in use) print an actionable message instead of a stack trace.

CLI equivalents in `scripts/`: `ingest` (with `--fresh`, `--tenant=`, `--corpus-version=`), `ask` (flags `--stream`, `--hybrid`, `--rewrite`, `--tenant=`, `--topk=`), plus the eval/comparison scripts per stage. Smoke-verified live with curl against a free port (port 3000 was occupied on this machine by another service). For the capstone: this lab's `src/` tree drops into `ai-rag-capstone` wholesale; the lab folder remains the experiment space per the hands-on INDEX convention.
