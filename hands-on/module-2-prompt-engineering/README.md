# Module 2 — Prompt engineering (hands-on)

Goal: reliable prompts for extraction, classification, and grading in TypeScript. Covers **D16–D20** from the weekly plan.

Standalone lab (own `package.json`), mirroring [Module 3](../module-3-genai-stack/README.md). All patterns call Ollama via `src/llm/client.ts` (raw `fetch`, native `/api/chat`); each prompt module exports its system **template string** so `src/prompts/versions.ts` can hash exactly what was sent (D20).

## Prerequisites

- Node.js 22+ (24 LTS preferred), Ollama running with `llama3.2` (see [Module 0](../module-0-setup/) `check:env`)

## Setup

```bash
cd hands-on/module-2-prompt-engineering
npm install
cp .env.example .env   # optional; defaults work
```

| Variable | Default |
|----------|---------|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` |
| `CHAT_MODEL` | `llama3.2` |
| `LLM_TEMPERATURE` | `0` | Default when a call doesn't pin one (most Module 2 prompts pin T=0 explicitly) |

## Run (maps to D16–D20)

```bash
# D16 — few-shot extractor (3 examples in prompt incl. a null case)
npm run fewshot:extract

# D17 — CoT scratchpad: stdout = answer only, scratchpad to results/cot-scratchpad.md (logs section)
npm run cot:scratchpad

# D18 — JSON (schema in prompt) + Zod + capped repair retry
npm run json:retry

# D19 — role + rubric grader on 5 sample answers -> results/rubric-grader.md
npm run rubric:grade

# D20 — prompt registry: id + version + sha256 of exact templates
npm run prompts:versions
```

Every script first emits one `prompt_version` JSON line on **stderr** (id, version, hash, model, temperature) — that's the D20 logging pattern in action.

Tests:

```bash
npm test                 # unit tests (no Ollama): parsers, retry loop with mock, hashing
npm run typecheck
npm run test:integration # live Ollama: all four prompt patterns end-to-end
```

## Layout

```
src/config/env.ts
src/llm/client.ts            # nativeChat
src/prompts/fewShotExtractor.ts   # D16
src/prompts/cotScratchpad.ts      # D17
src/prompts/jsonZodRetry.ts       # D18 (strict Zod schema + retry)
src/prompts/rubricGrader.ts       # D19 (role + rubric, 5 samples)
src/prompts/versions.ts           # D20 (registry + sha256 + logging)
scripts/                     # one demo script per day (D16-D20)
results/                     # generated evidence tables
```

## Checklist (D16–D20)

| # | Exercise | Done when… |
|---|----------|------------|
| D16 | Few-shot extractor | `npm run fewshot:extract` correct on held-out texts; builder test covers the null example |
| D17 | CoT hidden scratchpad | stdout shows answer only; scratchpad exists only in `results/cot-scratchpad.md` logs section |
| D18 | JSON + Zod retry | valid records extracted; unit tests prove retry-then-succeed and cap-then-throw |
| D19 | Rubric grader prompt | `results/rubric-grader.md` scores 5 samples vs expected (score 1 iff correct days **and** cited chunk id) |
| D20 | Prompt version file v1 | `src/prompts/versions.ts` registry; `npm run prompts:versions` lists id/version/sha256 |

## References

- [Curriculum — Module 2](../../ai-learning-curriculum.md#module-2--prompt-engineering)
- [Weekly plan — Week 4](../../ai-learning-weekly-plan.md#week-4--patterns-zod-eval-prompts-module-2)
- [Hands-on INDEX](../INDEX.md)