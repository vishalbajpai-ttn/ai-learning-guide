# Module 3 — TypeScript GenAI stack (hands-on)

Module 3 code lives **in this folder**. Later modules get sibling folders under `hands-on/`. The RAG **capstone** repo (`ai-rag-capstone`) is separate when you start Module 4.

## Prerequisites

- Node.js **22+**
- [Ollama](https://ollama.com/) with `llama3.2`:

```bash
ollama pull llama3.2
```

## Setup

```bash
cd hands-on/module-3-genai-stack
npm install
cp .env.example .env   # optional; Ollama defaults work without a file
```

| Variable | Default | Notes |
|----------|---------|--------|
| `LLM_PROVIDER` | `ollama` | `openai` needs `OPENAI_API_KEY` |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | |
| `OLLAMA_MODEL` | `llama3.2` | |
| `LLM_REQUEST_TIMEOUT_MS` | `120000` | |
| `LLM_CHAT_TEMPERATURE` | `0.7` | Streaming CLI (`npm run chat`) |
| `LLM_COMPLETE_TEMPERATURE` | `0` | Structured calls (`extract:resume`) |

## Run

**Streaming chat (D21–D22)**

```bash
npm run chat
npm run chat -- "What is 2+2? One sentence."
```

Ctrl-C cancels the in-flight reply. Usage logs on stderr: `{"type":"llm_usage",...}`.

**Resume → skills (D24)**

```bash
npm run extract:resume:fixture
# or
npm run extract:resume -- fixtures/sample-resume.txt
npm run extract:resume -- fixtures/empty-resume.txt
cat fixtures/sample-resume.txt | npm run extract:resume
```

Expect pretty-printed JSON on **stdout** and one `llm_usage` line on **stderr**.

**OpenAI provider (D23)**

```bash
export LLM_PROVIDER=openai
export OPENAI_API_KEY=your-key-here
npm run chat -- "Hello"
```

**Tests (D25)**

```bash
npm test                 # unit tests (no Ollama)
npm run typecheck
```

**Resume extractor tests**

| Layer | Command | Needs Ollama |
|-------|---------|--------------|
| Zod + JSON parser | `npm test` → `resumeExtractor.test.ts`, `resumeSchema.test.ts` | No |
| AbortSignal (merge + mock stream) | `npm test` → `abortSignals.test.ts` | No |
| Env schema (startup validation) | `npm test` → `envSchema.test.ts` | No |
| End-to-end extract | `npm run extract:resume:fixture` | Yes |
| Integration in Vitest | `npm run test:integration` | Yes |

Set `RUN_LLM_INTEGRATION=1` only when Ollama is running with `llama3.2`.

## Layout

```
src/config/env.ts
src/llm/client.ts
src/llm/errors.ts
src/llm/usage.ts
src/llm/resumeExtractor.ts
src/prompts/resumeSkills.ts
scripts/chat-cli.ts
scripts/extract-resume.ts
tests/                     # unit (mock/no network) + opt-in live integration
results/                   # verified run evidence (module-3-evidence.md)
```

## Checklist (D21–D25)

| # | Exercise | Done when… |
|---|----------|------------|
| D21 | Streaming CLI chat | `npm run chat` streams tokens (usage line on stderr) |
| D22 | AbortSignal | Ctrl-C cancels the current reply only (chat continues); `tests/abortSignals.test.ts` proves no tokens arrive after abort on a delayed mock stream |
| D23 | Typed env + provider | `LLM_PROVIDER` switch; `tests/envSchema.test.ts` proves openai-without-key and out-of-range temperatures are rejected at startup |
| D24 | Resume extractor | Zod skills array (trim, dedupe, allow `[]`); `llm_usage` stderr line per call, no raw prompts |
| D25 | Error taxonomy | Retries on timeout/429 only; `npm test` passes |

Verified outputs: [results/module-3-evidence.md](./results/module-3-evidence.md).

## References

- [Curriculum — Module 3](../../ai-learning-curriculum.md#module-3--typescript-genai-stack)
- [Weekly plan — Week 5](../../ai-learning-weekly-plan.md)