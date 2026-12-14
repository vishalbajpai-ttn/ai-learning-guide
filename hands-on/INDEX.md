# Hands-on index — per module

Single map of **every module's hands-on work**: which days to do, what to build, where code should live, and links to the source-of-truth schedule and syllabus.

| Source | Role |
|--------|------|
| [Weekly plan](../ai-learning-weekly-plan.md) | **Schedule of record** — full day-by-day deliverables + resources (D01–D80) |
| [Curriculum](../ai-learning-curriculum.md) | Concepts, definitions, exercises, quizzes per module |
| This file | **Index only** — mirrors the weekly plan in short form; tick `☐` → `☑` here or in your own notes |

> Topics, resources, and exact "done when…" wording live in the weekly plan. If this index and the weekly plan disagree, the weekly plan wins.

## Status legend

| Mark | Meaning |
|------|---------|
| 🟢 | Lab folder + code exists in this repo |
| ⚪ | Planned only — folder not created yet (name shown is the agreed future path) |
| 🏁 | Integrates into the separate `ai-rag-capstone` repo (Module 4 onwards) |

## Summary

| Module | Lab folder | Days | Weeks | Status |
|--------|------------|------|-------|--------|
| 0 — Environment & mental models | [module-0-setup](./module-0-setup/) | D01–D10 | [Week 1](../ai-learning-weekly-plan.md#week-1--ollama-chroma-repo-scaffold-module-0), [Week 2](../ai-learning-weekly-plan.md#week-2--tokens-api-first-ts-client-module-0-1) | 🟢 |
| 1 — LLM fundamentals | [module-1-llm-fundamentals](./module-1-llm-fundamentals/) | D06–D15 | [Week 2](../ai-learning-weekly-plan.md#week-2--tokens-api-first-ts-client-module-0-1), [Week 3](../ai-learning-weekly-plan.md#week-3--context-sampling-failures-module-1) | 🟢 |
| 2 — Prompt engineering | [module-2-prompt-engineering](./module-2-prompt-engineering/) | D16–D20 | [Week 4](../ai-learning-weekly-plan.md#week-4--patterns-zod-eval-prompts-module-2) | 🟢 |
| 3 — TypeScript GenAI stack | [module-3-genai-stack](./module-3-genai-stack/) | D21–D25 | [Week 5](../ai-learning-weekly-plan.md#week-5--streaming-providers-cli-module-3) | 🟢 |
| 4 — RAG (D1–D13) | [module-4-rag](./module-4-rag/) → 🏁 `ai-rag-capstone` | D26–D55 | Weeks 6–11 | 🟢 🏁 |
| 5 — Agents & orchestration | [module-5-agents](./module-5-agents/) | D56–D62 | [Week 12](../ai-learning-weekly-plan.md#week-12--react-loop-tools-module-5), [Week 13](../ai-learning-weekly-plan.md#week-13--supervisor-first-mcp-server-module-5-6) | 🟢 🏁 |
| 6 — Model Context Protocol (MCP) | [module-6-mcp](./module-6-mcp/) | D63–D67 | [Week 13](../ai-learning-weekly-plan.md#week-13--supervisor-first-mcp-server-module-5-6), [Week 14](../ai-learning-weekly-plan.md#week-14--chroma-mcp-summarization-module-6-7) | 🟢 |
| 7 — Memory, context & local-first | `module-7-memory` | D68–D70 | [Week 14](../ai-learning-weekly-plan.md#week-14--chroma-mcp-summarization-module-6-7) | ⚪ 🏁 |
| 8 — Production, observability & ethics | `module-8-production` | D71–D80 | [Week 15](../ai-learning-weekly-plan.md#week-15--guardrails-otel-load-test-module-8), [Week 16](../ai-learning-weekly-plan.md#week-16--demo-docs-retro-module-8) | ⚪ 🏁 |
| 9 — Optional extensions | `module-9-extensions` | — (weekends / optional) | — | ⚪ |

**Folder convention:** `hands-on/module-<n>-<slug>/` with its own `README.md` checklist (like Module 3). Create the folder when you start that module; don't pre-create empty folders.

---

## Module 0 — Environment & mental models 🟢

Folder: [module-0-setup](./module-0-setup/) (D01–D05; D06–D10 shared with Module 1) · Syllabus: [Module 0](../ai-learning-curriculum.md#module-0--environment--mental-models) · Schedule: [Weeks 1–2](../ai-learning-weekly-plan.md#week-1--ollama-chroma-repo-scaffold-module-0)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D01 | Ollama + `llama3.2` + `nomic-embed-text`; `curl /api/chat` returns text |
| ☐ | D02 | Node/TS project: pinned `package.json`, strict `tsconfig`, ESLint, Vitest passing |
| ☐ | D03 | Chroma in Docker on `127.0.0.1:8000`; `corpus_v1` cosine collection survives restart |
| ☐ | D04 | Hello embed + query: embed 3 strings, upsert, top-1 correct |
| ☐ | D05 | `ai-rag-capstone` scaffold note; choose corpus (≥3 doc types) |
| ☐ | D06 | `notes/llm-basics.md` — tokens, context window, roles, sampling |
| ☐ | D07 | Ollama chat API examples (`curl` + `fetch`, stream/non-stream) in `notes/` |
| ☐ | D08 | First TS completion via `/v1` base URL + Vitest test |
| ☐ | D09 | Compare T=0 vs T=1 on 2 prompts; log what changed |
| ☐ | D10 | Weekly reflection note (~200 words) |

## Module 1 — LLM fundamentals 🟢

Folder: [module-1-llm-fundamentals](./module-1-llm-fundamentals/) · Syllabus: [Module 1](../ai-learning-curriculum.md#module-1--llm-fundamentals) · Schedule: [Weeks 2–3](../ai-learning-weekly-plan.md#week-3--context-sampling-failures-module-1)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D11 | Context-fill experiment (~80% fill, fact at start/middle/end); recall table |
| ☐ | D12 | Top-p / top-k sweep at fixed temperature; diversity vs coherence log |
| ☐ | D13 | Hallucination log: 15 answerable + unanswerable questions, right/wrong/invented |
| ☐ | D14 | JSON extraction of 10 records via Ollama `format` schema; parse-success rate |
| ☐ | D15 | Module 1 quiz from memory; `notes/module-1.md` |

(D06–D10 above are shared with Module 0.)

## Module 2 — Prompt engineering 🟢

Folder: [module-2-prompt-engineering](./module-2-prompt-engineering/) · Syllabus: [Module 2](../ai-learning-curriculum.md#module-2--prompt-engineering) · Schedule: [Week 4](../ai-learning-weekly-plan.md#week-4--patterns-zod-eval-prompts-module-2)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D16 | Few-shot extractor `src/prompts/fewShotExtractor.ts` + test (3 examples) |
| ☐ | D17 | CoT with hidden scratchpad `src/prompts/cotScratchpad.ts` |
| ☐ | D18 | JSON + Zod retry `src/prompts/jsonZodRetry.ts` (capped attempts) |
| ☐ | D19 | Rubric grader `src/prompts/rubricGrader.ts` on 5 sample answers (reused at D50) |
| ☐ | D20 | Prompt versions `src/prompts/versions.ts` — id + version + hash logged |

## Module 3 — TypeScript GenAI stack 🟢

Folder: [module-3-genai-stack](./module-3-genai-stack/) · Syllabus: [Module 3](../ai-learning-curriculum.md#module-3--typescript-genai-stack) · Schedule: [Week 5](../ai-learning-weekly-plan.md#week-5--streaming-providers-cli-module-3) · Run guide: [module README](./module-3-genai-stack/README.md)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D21 | Streaming CLI chat via AI SDK |
| ☐ | D22 | AbortSignal: Ctrl-C / timeout cancels; test proves no further tokens |
| ☐ | D23 | `LLM_PROVIDER=ollama\|openai` switch; typed env; no keys in code |
| ☐ | D24 | Resume → `{ skills: string[] }` with Zod + token/cost counter (`extract:resume`) |
| ☐ | D25 | `LlmError` taxonomy + retry policy + tests |

Code exists for all five days; tick a day only after you can demo it (`npm run chat`, `npm test`, `npm run test:integration`).

## Module 4 — RAG (D1–D13) 🟢 🏁

Folder: [module-4-rag](./module-4-rag/) for experiments, integrating into 🏁 **`ai-rag-capstone`** · Run guide: [module README](./module-4-rag/README.md) · Syllabus: [Module 4](../ai-learning-curriculum.md#module-4--retrieval-augmented-generation-rag-d1d13) · Schedule: Weeks 6–11 ([W6](../ai-learning-weekly-plan.md#week-6--corpus-loaders-chunking-baseline-module-4), [W7](../ai-learning-weekly-plan.md#week-7--embed--chroma-index-module-4), [W8](../ai-learning-weekly-plan.md#week-8--retrieve--prompt-assembly-module-4), [W9](../ai-learning-weekly-plan.md#week-9--generate--hybrid-intro-module-4), [W10](../ai-learning-weekly-plan.md#week-10--filters--eval-harness-module-4), [W11](../ai-learning-weekly-plan.md#week-11--ops--capstone-api-v1-module-4))

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D26 | D1 framing + seed eval: corpus manifest (MD+PDF+HTML), 10 seed questions, LLM-only baseline, `ethics-log.md` |
| ☐ | D27 | D2 `loadMarkdown()` (headings as metadata) + tests |
| ☐ | D28 | D2 `loadPdf()` + `loadHtml()` + tests |
| ☐ | D29 | D3 `chunkFixed()` with offsets + chunk stats |
| ☐ | D30 | D3 `chunkRecursive()`; compare with fixed on stats |
| ☐ | D31 | D4 batched embed via `/api/embed` (`search_document:` / `search_query:` prefixes) |
| ☐ | D32 | D4 content-hash cache — 0 embed calls on unchanged re-run (test) |
| ☐ | D33 | D5 Zod metadata schema; cosine collection |
| ☐ | D34 | D5 idempotent upsert (`source:offset` ids; no duplicates on re-ingest) |
| ☐ | D35 | D5 mini eval: `recall@k` on seed set, fixed vs recursive — pick with evidence |
| ☐ | D36 | D6 top-k sweep (3/5/8/12): recall vs prompt size |
| ☐ | D37 | D6 `l2` vs `cosine` comparison; document the choice |
| ☐ | D38 | D7 citation template `[doc_id:chunk]` + parser back to sources |
| ☐ | D39 | D7 token budget truncation; "unknown" when retrieval is empty |
| ☐ | D40 | CLI `ask` end-to-end (non-streaming, cited) + integration test |
| ☐ | D41 | D8 grounded system prompt + delimited untrusted chunks; 5 injection tests |
| ☐ | D42 | D8 streaming `ask` (SSE-ready) with abort |
| ☐ | D43 | D9 BM25 index; list queries where BM25 beats dense |
| ☐ | D44 | D9 RRF (dense + BM25); compare recall |
| ☐ | D45 | D9 rerank **or** query-rewrite spike + per-stage latency table |
| ☐ | D46 | D10 metadata `where` filter test |
| ☐ | D47 | D10 `tenant_id` isolation test (A never retrieves B) |
| ☐ | D48 | D11 grow QA set to ≥50 items |
| ☐ | D49 | D11 `recall@k` + MRR script + CSV |
| ☐ | D50 | D11 LLM-as-judge faithfulness (reuse D19 rubric) + CI gate |
| ☐ | D51 | D12 incremental ingest (hash skip, dead-letter list) |
| ☐ | D52 | D12 OTEL spans per stage with trace ids |
| ☐ | D53 | D13 `POST /ask` (answer, sources, model, `latencyMs`) + validation |
| ☐ | D54 | D13 CLI `ingest` / `ask`; clean-clone quick start |
| ☐ | D55 | Tag `v1.0`; eval CSV committed (checkpoint/slack) |

## Module 5 — Agents & orchestration 🟢 🏁

Folder: [module-5-agents](./module-5-agents/) → 🏁 capstone · Run guide: [module README](./module-5-agents/README.md) · Syllabus: [Module 5](../ai-learning-curriculum.md#module-5--agents--orchestration) · Schedule: [Weeks 12–13](../ai-learning-weekly-plan.md#week-12--react-loop-tools-module-5)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D56 | Tool registry with Zod arg schemas; Ollama native tool calling |
| ☐ | D57 | ReAct loop (reason → act → observe) |
| ☐ | D58 | Max-steps + wall-clock guards; looping-call test stops cleanly |
| ☐ | D59 | `searchDocs(query)` retrieve tool over Chroma (cited chunks) |
| ☐ | D60 | Agent integration test + 10-case agent eval in CSV |
| ☐ | D61 | Router prompt (rag/chat/tool, T=0); accuracy on 20 samples |
| ☐ | D62 | Supervisor sketch delegating to two specialists (design note) |

## Module 6 — Model Context Protocol (MCP) 🟢

Folder: [module-6-mcp](./module-6-mcp/) · Run guide: [module README](./module-6-mcp/README.md) · Syllabus: [Module 6](../ai-learning-curriculum.md#module-6--model-context-protocol-mcp) · Schedule: [Weeks 13–14](../ai-learning-weekly-plan.md#week-13--supervisor-first-mcp-server-module-5-6)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D63 | MCP intro note: host/client/server, tools vs resources, stdio vs HTTP |
| ☐ | D64 | stdio MCP server with one read-only tool + test client |
| ☐ | D65 | Cursor attaches MCP; tool call screenshot in `docs/` |
| ☐ | D66 | Chroma MCP: read-only `query` + `list_collections` |
| ☐ | D67 | Path/collection allowlist + rejection tests; no secrets in responses |

## Module 7 — Memory, context & local-first ⚪ 🏁

Folder: `module-7-memory/` → 🏁 capstone · Syllabus: [Module 7](../ai-learning-curriculum.md#module-7--memory-context--local-first) · Schedule: [Week 14](../ai-learning-weekly-plan.md#week-14--chroma-mcp-summarization-module-6-7)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D68 | Rolling session summary every N turns; facts-survive test |
| ☐ | D69 | Long-term fact retrieve via embed pipeline, scoped per user |
| ☐ | D70 | Memory eval (10 questions); tag `v1.1` (checkpoint/slack) |

## Module 8 — Production, observability & ethics ⚪ 🏁

Folder: `module-8-production/` → 🏁 capstone · Syllabus: [Module 8](../ai-learning-curriculum.md#module-8--production-observability--ethics) · Schedule: [Weeks 15–16](../ai-learning-weekly-plan.md#week-15--guardrails-otel-load-test-module-8)

| ☐ | Day | Hands-on deliverable (short) |
|---|-----|------------------------------|
| ☐ | D71 | PII redaction before embed/log + tests |
| ☐ | D72 | Per-user token-bucket rate limit on `POST /ask` (429 + `Retry-After`) |
| ☐ | D73 | Prompt-injection red-team suite (≥20 cases) in CI |
| ☐ | D74 | k6 load test; p95 vs target report |
| ☐ | D75 | Dashboard metrics from OTEL (latency, k, model, error rate) |
| ☐ | D76 | README clean-clone quick start verified |
| ☐ | D77 | Mermaid architecture diagram in README |
| ☐ | D78 | 3-minute demo video (grounded, cited answer) |
| ☐ | D79 | Finish `ethics-log.md`; signed production checklist |
| ☐ | D80 | Retro + final eval CSV; tag `v2.0` |

## Module 9 — Optional extensions ⚪

Folder: `module-9-extensions/` · Syllabus: [Module 9](../ai-learning-curriculum.md#module-9--optional-extensions) · Schedule: none — weekends / catch-up only

No D-rows in the 80-day plan. Pick topics from the curriculum if time remains after D80; do not let these displace eval days (D26, D35, D48–D50).

---

## How to add a new lab

1. Create `hands-on/module-<n>-<slug>/` when you start that module.
2. Give it a `README.md` like Module 3's: prerequisites, setup, run commands, checklist mapped to D-days.
3. Update the status (`⚪` → `🟢`) and folder link for that module above.
4. From Module 4, also integrate into `ai-rag-capstone` (separate repo) — the lab folder keeps module experiments isolated until then.
