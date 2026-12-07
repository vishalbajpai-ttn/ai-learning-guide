# AI Learning — 80 Weekday Plan (16 weeks)

> **Pace:** 4–5 hours per weekday (Mon–Fri), **80 days** total.
>
> **Stack:** Ollama (`llama3.2`, `nomic-embed-text`), **Chroma**, TypeScript (Node LTS), capstone repo **`ai-rag-capstone`**.
>
> **Syllabus:** [ai-learning-curriculum.md](./ai-learning-curriculum.md)

---

## How to read this plan

- Each row is one **weekday**. Skip weekends or use them for catch-up and optional Module 9 topics.
- **Resources** are topic-specific: read the first link before you build, keep the rest as reference.
- **Deliverable** is the "done when…" for the day. If you cannot demo it, the day is not finished.
- Adjust absolute dates; keep **order** stable so RAG dependencies stay valid.

### Catch-up rule (no slack otherwise)

- Reserve the **last 60–90 minutes of every Friday** for unfinished work from that week.
- If you are more than 2 days behind at the end of a week, use a weekend half-day or drop the optional courses first — never skip the eval days (D26, D35, D48–D50).
- Checkpoint days **D55, D70 and D80** double as slack: if you are behind, finish the outstanding work there instead of polishing.

### Eval tags (track scores over time)

Keep an eval CSV in the repo and tag a release each time you record scores:

| Tag | Day | What the scores show |
|-----|-----|----------------------|
| `v1.0` | D55 | Dense RAG baseline on ≥50 QAs |
| `v1.1` | D70 | After agents, MCP and memory work |
| `v2.0` | D80 | Final, after guardrails and hardening |

---

## Day 1 checklist

| ✓ | Task |
|---|------|
| ☐ | Install [Ollama](https://ollama.com/download) |
| ☐ | `ollama pull llama3.2` |
| ☐ | `ollama pull nomic-embed-text` |
| ☐ | Install the current **Node LTS** (24 or newer — Node 20 is end-of-life) and enable `corepack` / your package manager |
| ☐ | Install Docker (needed for Chroma) |
| ☐ | Create **`ai-rag-capstone`** locally (`git init`; empty scaffold OK) — see [README](./README.md) |
| ☐ | Run Chroma in Docker: port **8000** reachable on `127.0.0.1` only |
| ☐ | Read curriculum **Module 0** + skim [milestones](#milestones) |
| ☐ | Block 4–5 h on calendar for Mon–Fri for 16 weeks (plus Friday catch-up time) |
| ☐ | Create a `notes/` folder next to this track; add a `.env.example` (never commit real keys) |

---

## Parallel courses (optional — run alongside weeks 2–11)

> **Cap these at 30–45 min/day.** Five courses on top of 4–5 h of hands-on work is too much; pick one or two.
> The DeepLearning.AI and most Coursera examples use **Python**; the concepts transfer, but you build everything in TypeScript. For JS equivalents see LangChain.js / LangGraph.js docs in the curriculum.

| Course | Platform | Suggested weeks | URL |
|--------|----------|-----------------|-----|
| Generative AI with LLMs | Coursera | 2–8 | https://www.coursera.org/learn/generative-ai-with-llms |
| Prompt Engineering (verify course title on enrolment) | Coursera | 3–5 | https://www.coursera.org/learn/prompt-engineering |
| LangChain for LLM Application Development | DeepLearning.AI | 2–5 | https://www.deeplearning.ai/courses/langchain |
| Building Applications with Vector Databases | DeepLearning.AI | 6–9 | https://www.deeplearning.ai/courses/building-applications-vector-databases |
| Functions, Tools and Agents with LangChain | DeepLearning.AI | 11–13 | https://www.deeplearning.ai/courses/functions-tools-agents-langchain |

---

## Milestones

| Week | Milestone | Done when |
|------|-----------|-----------|
| 1 | Local stack live | Ollama + Chroma + TS repo; one embed → query round trip |
| 4 | Prompt library | Versioned prompts + Zod validators |
| 5 | Streaming app | CLI or minimal web chat with abort + provider switch |
| 6 | Corpus + seed eval | ≥3 doc types chosen; 10 seed questions; LLM-only baseline recorded |
| 8 | Cited answers | CLI `ask` returns a cited answer from the corpus (non-streaming) |
| 10 | Eval gate | ≥50 QAs; recall@k, MRR and faithfulness scored; CI fails on regression |
| 11 | Capstone v1 | HTTP `POST /ask` + CLI; eval ≥ baseline (target ≥70% pass); tag `v1.0` |
| 13 | First MCP server | Your stdio MCP server is attached in Cursor and its tool is listed |
| 14 | Chroma MCP tool | Read-only Chroma `query` tool exposed via MCP; memory eval run |
| 15 | Guardrails | PII redaction, rate limit, injection test suite and k6 report |
| 16 | Ship | Demo video + production checklist signed |

---

## 3-month compression (≈60 weekdays)

If you have **12 weeks** instead of 16, merge days as follows (still 4–5 h/day, higher intensity):

| Original weeks | Compressed | Notes |
|----------------|------------|-------|
| 1–2 | Week A | Setup + LLM basics combined |
| 3–4 | Week B | Prompting intensive |
| 5 | Week C | TS stack (keep full) |
| 6–8 | Weeks D–F | RAG D1–D8, no pauses; keep the seed eval (D26, D35) |
| 9–11 | Weeks G–H | D9–D13 + eval + capstone v1 |
| 12–13 | Week I | Agents + first MCP server |
| 14 | Week J | Chroma MCP + memory |
| 15 | Week K | Guardrails |
| 16 | Week L | Production + ship |

That is 12 weeks (60 weekdays). Drop optional Module 9 and parallel courses first; keep the **eval harness (D11)**.

---

## Daily schedule (80 weekdays)

### Week 1 — Ollama, Chroma, repo scaffold (Module 0)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D01** | 0 | Install Ollama + models | `ollama list` shows `llama3.2` + `nomic-embed-text`; a `curl` to `/api/chat` returns text | https://docs.ollama.com/api/introduction ; https://docs.ollama.com/context-length |
| **D02** | 0 | Node/TS project init | `package.json` (pinned versions), `tsconfig` with `strict`, ESLint, Vitest with one passing test | https://www.typescriptlang.org/tsconfig/#strict ; https://vitest.dev/ |
| **D03** | 0 | Chroma via Docker | Container up on `127.0.0.1:8000`; collection `corpus_v1` created with **cosine** space; survives a restart | https://docs.trychroma.com/docs/run-chroma/client-server ; https://docs.trychroma.com/docs/collections/configure |
| **D04** | 0 | Hello embed + query | Script: embed 3 strings, upsert, query returns the expected top-1 | https://docs.ollama.com/capabilities/embeddings ; https://docs.trychroma.com/docs/querying-collections/query-and-get |
| **D05** | 0 | Scaffold `ai-rag-capstone` | README, folder layout, `.env.example` committed; short note choosing your **corpus** (≥3 doc types) | Curriculum Module 0 ; https://docs.docker.com/compose/ |

### Week 2 — Tokens, API, first TS client (Module 0-1)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D06** | 0-1 | What is an LLM | `notes/llm-basics.md`: tokens, context window, roles, sampling in your own words | https://www.youtube.com/watch?v=zjkBMFhNj_g |
| **D07** | 0-1 | Ollama chat API | `curl` and `fetch` examples (stream and non-stream) saved in `notes/` | https://docs.ollama.com/api/chat ; https://docs.ollama.com/capabilities/streaming |
| **D08** | 0-1 | First TS completion | `src/llm/client.ts` non-streaming call through the OpenAI-compatible `/v1` base URL, with a Vitest test | https://docs.ollama.com/api/openai-compatibility ; https://github.com/openai/openai-node |
| **D09** | 0-1 | Compare temperatures | Log 3 outputs at T=0 vs T=1 for 2 prompts; write what changed | https://docs.ollama.com/modelfile |
| **D10** | 0-1 | Weekly reflection | 200-word blog/notes draft: what surprised you this week | https://simonwillison.net/ |

### Week 3 — Context, sampling, failures (Module 1)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D11** | 1 | Context fill experiment | Script that fills context to ~80% with a hidden fact at start/middle/end; table of recall. Run once with default `num_ctx`, once raised | https://docs.ollama.com/context-length ; https://arxiv.org/abs/2307.03172 |
| **D12** | 1 | Top-p / top-k sweep | Sweep `top_p` (and `top_k`) at fixed temperature; log diversity vs coherence | https://docs.ollama.com/modelfile ; https://www.coursera.org/learn/generative-ai-with-llms |
| **D13** | 1 | Hallucination log | 15 questions (answerable + unanswerable); mark each right / wrong / invented | https://www.coursera.org/learn/generative-ai-with-llms |
| **D14** | 1 | JSON extraction task | Extract 10 records to JSON with `llama3.2` using the Ollama `format` schema; report parse-success rate | https://docs.ollama.com/capabilities/structured-outputs |
| **D15** | 1 | Module 1 quiz + review | Answer the curriculum quiz from memory, then check; file `notes/module-1.md` | Curriculum Module 1 |

### Week 4 — Patterns, Zod, eval prompts (Module 2)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D16** | 2 | Few-shot extractor | `src/prompts/fewShotExtractor.ts` + test with 3 examples | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview ; https://www.coursera.org/learn/prompt-engineering |
| **D17** | 2 | CoT with hidden scratchpad | `src/prompts/cotScratchpad.ts` — reasoning stripped from the user-visible output | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview |
| **D18** | 2 | JSON + Zod retry | `src/prompts/jsonZodRetry.ts`: validate with Zod, retry on failure, cap attempts | https://zod.dev/ ; https://docs.ollama.com/capabilities/structured-outputs |
| **D19** | 2 | Rubric grader prompt | `src/prompts/rubricGrader.ts` scoring 5 sample answers against a rubric (reused later for LLM-as-judge) | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview |
| **D20** | 2 | Prompt version file v1 | `src/prompts/versions.ts` with prompt id + version + hash logged with model params | Curriculum Module 2 |

### Week 5 — Streaming, providers, CLI (Module 3)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D21** | 3 | Streaming CLI chat | CLI streams tokens from Ollama through the AI SDK | https://ai-sdk.dev/docs/introduction ; https://ai-sdk.dev/docs/ai-sdk-core/generating-text |
| **D22** | 3 | AbortSignal handling | Ctrl-C / timeout cancels the in-flight request; test proves no further tokens | https://developer.mozilla.org/en-US/docs/Web/API/AbortController |
| **D23** | 3 | Provider switch env | `LLM_PROVIDER=ollama\|openai` (default `ollama`) switches clients; typed env module; no keys in code | https://ai-sdk.dev/providers/openai-compatible-providers |
| **D24** | 3 | Structured resume parser | `resume → { skills: string[] }` with Zod validation and a token / cost counter | https://zod.dev/ ; https://ai-sdk.dev/docs/ai-sdk-core/generating-text |
| **D25** | 3 | Error taxonomy types | `LlmError` types (timeout, rate-limit, invalid-output, provider) with retry policy + tests | https://ai-sdk.dev/docs/ai-sdk-core/error-handling |

### Week 6 — Corpus, loaders, chunking baseline (Module 4)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D26** | 4 | D1 framing + **seed eval** | `docs/rag-anatomy.md`; corpus manifest (MD + PDF + HTML); **10 seed questions** with source passages in `eval/questions.jsonl`; LLM-only baseline answers recorded; start `docs/ethics-log.md` | https://docs.trychroma.com/docs/overview/getting-started ; https://www.pinecone.io/learn/retrieval-augmented-generation/ |
| **D27** | 4 | D2 loaders — Markdown | `loadMarkdown()` keeping headings as metadata + tests | Curriculum D2 |
| **D28** | 4 | D2 loaders — PDF + HTML | `loadPdf()` and `loadHtml()` (strip nav/ads) + tests; ≥3 doc types now load | Curriculum D2 |
| **D29** | 4 | D3 fixed-size chunks | `chunkFixed()` with offsets; chunk stats (count, token size distribution) | https://www.pinecone.io/learn/chunking-strategies/ |
| **D30** | 4 | D3 recursive chunks | `chunkRecursive()` + structure-aware option; compare to fixed on stats | https://www.pinecone.io/learn/chunking-strategies/ ; https://www.anthropic.com/news/contextual-retrieval |

### Week 7 — Embed + Chroma index (Module 4)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D31** | 4 | D4 embed batch | Batched embedding via Ollama `/api/embed`; use `search_document:` / `search_query:` prefixes for `nomic-embed-text`; batch-size note | https://docs.ollama.com/capabilities/embeddings ; https://docs.ollama.com/api/embed |
| **D32** | 4 | D4 cache by content hash | Re-run skips unchanged chunks (test shows 0 embed calls on second run) | Curriculum D4 |
| **D33** | 4 | D5 metadata schema | Zod metadata schema (source, title, section, url, `corpus_version`); collection created with cosine | https://docs.trychroma.com/docs/collections/configure ; https://docs.trychroma.com/docs/collections/add-data |
| **D34** | 4 | D5 idempotent upsert | Stable ids `source:offset`; re-ingest yields no duplicates (test) | https://docs.trychroma.com/docs/collections/add-data |
| **D35** | 4 | D5 query smoke + **mini eval** | `recall@k` on the 10 seed questions for **fixed vs recursive** chunking; pick one with evidence | https://docs.trychroma.com/docs/querying-collections/query-and-get |

### Week 8 — Retrieve + prompt assembly (Module 4)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D36** | 4 | D6 top-k sweep | Sweep k = 3, 5, 8, 12 using the mini eval; record recall vs prompt size | https://docs.trychroma.com/docs/querying-collections/query-and-get |
| **D37** | 4 | D6 distance metrics | Compare `l2` vs `cosine` collections on the same data; document the default and your choice | https://docs.trychroma.com/docs/collections/configure |
| **D38** | 4 | D7 citation template | Context block with `[doc_id:chunk]` ids; parser that maps citations back to sources | Curriculum D7 |
| **D39** | 4 | D7 token budget | Truncate chunks to fit a budget; refuse with "unknown" when retrieval is empty | Curriculum D7 ; https://docs.ollama.com/context-length |
| **D40** | 4 | CLI `ask` end-to-end + integration test | `ask "question"` → retrieve → cited answer (non-streaming); integration test with a fixture corpus | https://vitest.dev/ |

### Week 9 — Generate + hybrid intro (Module 4)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D41** | 4 | D8 grounded system prompt + injection basics | System prompt that bans outside knowledge; retrieved text delimited as untrusted data; 5 basic injection cases in tests; add notes to `docs/ethics-log.md` | https://genai.owasp.org/llm-top-10/ |
| **D42** | 4 | D8 streaming answer | Streaming generator for `ask` (SSE-ready) with abort support; temperature 0.2–0.5 | https://ai-sdk.dev/docs/ai-sdk-core/generating-text |
| **D43** | 4 | D9 BM25 | BM25 index over the same chunks; list queries where BM25 beats dense (names, ids) | https://docs.pinecone.io/guides/search/hybrid-search |
| **D44** | 4 | D9 RRF prototype | Reciprocal Rank Fusion of dense + BM25; compare recall on the eval set | https://docs.pinecone.io/guides/search/hybrid-search |
| **D45** | 4 | D9 rerank / query rewrite spike + latency profile | One of: cross-encoder rerank (top 20 → 5) or multi-query rewrite; per-stage p50/p95 latency table | https://www.anthropic.com/news/contextual-retrieval ; Curriculum D9 |

### Week 10 — Filters + eval harness (Module 4)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D46** | 4 | D10 metadata filter | `where` filter by product / doc type; test filtered recall | https://docs.trychroma.com/docs/querying-collections/metadata-filtering |
| **D47** | 4 | D10 tenant metadata + isolation test | `tenant_id` in metadata; test proves tenant A never sees tenant B | https://docs.trychroma.com/docs/querying-collections/metadata-filtering ; https://genai.owasp.org/llm-top-10/ |
| **D48** | 4 | D11 grow QA dataset to ≥50 | `eval/questions.jsonl` ≥50 items: fact, multi-hop, negative (expect refusal), citation, comparison | Curriculum Appendix D |
| **D49** | 4 | D11 retrieval metrics | `recall@k` and MRR script printing a table; stores a CSV | https://docs.ragas.io/en/stable/concepts/metrics/ |
| **D50** | 4 | D11 generation metrics + CI gate | LLM-as-judge faithfulness (reuse the D19 rubric); CI job fails when scores drop below the recorded baseline | https://docs.ragas.io/en/stable/concepts/metrics/ ; https://www.promptfoo.dev/docs/intro/ |

### Week 11 — Ops + capstone API v1 (Module 4)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D51** | 4 | D12 incremental ingest | Cron/queue-driven ingest with hash-based skip and a dead-letter list for poison docs | Curriculum D12 |
| **D52** | 4 | D12 OTEL spans | Spans per stage (load, chunk, embed, retrieve, generate) with trace ids | https://opentelemetry.io/docs/languages/js/ |
| **D53** | 4 | D13 `POST /ask` | HTTP endpoint matching Appendix C (answer, sources, model, latencyMs) + request validation | Curriculum Appendix C |
| **D54** | 4 | D13 CLI demo | `ingest` and `ask` commands; README quick-start works from a clean clone | Curriculum D13 |
| **D55** | 4 | Capstone tag `v1.0` (checkpoint / slack) | Eval CSV committed; tag `v1.0`; finish anything outstanding | Curriculum Capstone projects |

### Week 12 — ReAct loop, tools (Module 5)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D56** | 5 | Tool schema (Zod) | Tool registry with Zod arg schemas; try Ollama native tool calling with `llama3.2` | https://docs.ollama.com/capabilities/tool-calling ; https://zod.dev/ |
| **D57** | 5 | ReAct loop | Reason → act → observe loop with tool results fed back | https://ai-sdk.dev/docs/agents/overview |
| **D58** | 5 | Max steps guard | Step and wall-clock limits; test that a looping tool call stops with a clear error | https://ai-sdk.dev/docs/agents/overview |
| **D59** | 5 | Retrieve tool | `searchDocs(query)` tool over Chroma returning cited chunks | Curriculum Module 5 |
| **D60** | 5 | Agent integration test + agent eval | 10 agent test cases (right tool, no tool, refusal); added to eval CSV | https://docs.langchain.com/oss/javascript/langgraph/overview |

### Week 13 — Supervisor, first MCP server (Module 5-6)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D61** | 5-6 | Router prompt | Router classifies intent (rag / chat / tool) at temperature 0; accuracy on 20 samples | Curriculum Module 5 |
| **D62** | 5-6 | Supervisor sketch | Supervisor delegating to two specialists with structured handoff; design note | https://docs.langchain.com/oss/javascript/langgraph/overview |
| **D63** | 5-6 | MCP intro read | One-page note: host / client / server, tools vs resources, stdio vs HTTP | https://modelcontextprotocol.io/docs/learn/architecture |
| **D64** | 5-6 | stdio MCP server | `@modelcontextprotocol/sdk` server with one read-only tool and a test client | https://github.com/modelcontextprotocol/typescript-sdk |
| **D65** | 5-6 | Cursor attaches MCP | Cursor lists and calls your tool (screenshot in `docs/`) | https://modelcontextprotocol.io/ |

### Week 14 — Chroma MCP, summarization (Module 6-7)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D66** | 6 | Chroma MCP query tool | Read-only `query` + `list_collections` tools over Chroma | https://github.com/modelcontextprotocol/typescript-sdk ; https://simonwillison.net/tags/model-context-protocol/ |
| **D67** | 6 | Path / collection allowlist | Allowlist enforced; tests for rejected paths and collections; no secrets in responses | https://modelcontextprotocol.io/docs/learn/architecture |
| **D68** | 7 | Session summary | Rolling summary every N turns; test that facts survive summarization | Curriculum Module 7 |
| **D69** | 7 | Long-term retrieve | Store and retrieve past facts through the same embed pipeline, scoped per user | Curriculum Module 7 |
| **D70** | 7 | Memory eval + tag `v1.1` (checkpoint / slack) | 10 memory questions scored; eval CSV committed; tag `v1.1` | Curriculum Module 7 |

### Week 15 — Guardrails, OTEL, load test (Module 8)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D71** | 8 | PII redaction | Redact before embed and before logging; tests with emails / phones / ids | https://genai.owasp.org/llm-top-10/ |
| **D72** | 8 | Rate limit middleware | Per-user token bucket on `POST /ask` with 429 + `Retry-After` | Curriculum Module 8 |
| **D73** | 8 | Prompt-injection red-team suite | ≥20 injection / jailbreak cases (including poisoned documents) run in CI | https://genai.owasp.org/llm-top-10/ ; https://www.promptfoo.dev/docs/intro/ |
| **D74** | 8 | Load test with k6 | k6 script; report p95 latency vs the capstone target | https://grafana.com/docs/k6/latest/ |
| **D75** | 8 | Dashboard metrics | Latency, retrieval k, model id, error rate visible from OTEL data | https://opentelemetry.io/docs/languages/js/ |

### Week 16 — Demo, docs, retro (Module 8)

| Day | Module | Focus | Hands-on deliverable | Resources |
|-----|--------|-------|----------------------|-----------|
| **D76** | 8 | README polish | Clean-clone quick start verified by a fresh run | Curriculum D13 |
| **D77** | 8 | Architecture diagram | Mermaid diagram of ingest → retrieve → generate → eval in the README | https://mermaid.js.org/ |
| **D78** | 8 | 3-minute demo video | Local Ollama + grounded answer with citations | Curriculum Capstone projects |
| **D79** | 8 | Ethics + production checklist | Finish `docs/ethics-log.md`; signed production checklist from Module 8 | https://www.nist.gov/itl/ai-risk-management-framework |
| **D80** | 8 | Retro + tag `v2.0` | Final eval CSV; tag `v2.0`; written retro and next steps | Curriculum Module 9 |

---

## Resource quick links (by topic)

| Topic | Docs | Video / course | Blog |
|-------|------|----------------|------|
| Ollama | https://docs.ollama.com/api/introduction | https://www.youtube.com/results?search_query=ollama+tutorial | https://ollama.com/blog |
| Chroma | https://docs.trychroma.com/ | https://www.youtube.com/@trychroma | https://www.trychroma.com/blog |
| RAG | Curriculum D1–D13 | DeepLearning.AI Vector DB course | https://www.pinecone.io/learn/retrieval-augmented-generation/ |
| MCP | https://modelcontextprotocol.io/ | https://www.youtube.com/results?search_query=model+context+protocol | https://simonwillison.net/tags/model-context-protocol/ |
| Production | https://ai-sdk.dev/docs | Coursera GenAI LLMs | https://huyenchip.com/ |

---

## End-of-track deliverables

1. **`ai-rag-capstone`** on GitHub with ingest, query, eval, and README architecture.
2. Optional **MCP server** exposing read-only Chroma query.
3. **Eval CSV** + scores tracked across at least 3 git tags (`v1.0`, `v1.1`, `v2.0`).
4. **Demo** (3 minutes) showing local Ollama + grounded answer with citations.

Return to [README.md](./README.md) for folder overview.
