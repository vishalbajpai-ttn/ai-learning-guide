# Module 5 — Agents & orchestration (hands-on)

Goal: multi-step workflows with tool calls — a Zod-typed tool registry, Ollama native tool calling, a bounded ReAct loop (plan → act → observe) with human approval checkpoints, a router, and a supervisor that delegates to specialists. Covers **D56–D62** from the weekly plan.

Standalone lab (own `package.json`), mirroring Modules 2–4. The retrieve tool searches the Module 4 corpus in Chroma (`corpus_v1`), so run Module 4 ingest first if the collection is empty.

## Prerequisites

- Node.js 22+ (24 LTS preferred)
- Ollama running with `llama3.2` (native tool calling) and `nomic-embed-text`
- Chroma on `127.0.0.1:8000` with the Module 4 corpus ingested:

```bash
cd ../module-0-setup && docker compose up -d     # Chroma, if not already running
cd ../module-4-rag && npm run ingest -- --fresh  # corpus_v1 with 19 chunks
```

## Setup

```bash
cd hands-on/module-5-agents
npm install
cp .env.example .env   # optional; defaults work
```

| Variable | Default |
|----------|---------|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` |
| `CHAT_MODEL` / `EMBED_MODEL` | `llama3.2` / `nomic-embed-text` |
| `CHROMA_URL` / `COLLECTION_NAME` | `http://127.0.0.1:8000` / `corpus_v1` |
| `AGENT_MAX_STEPS` | `8` |
| `AGENT_TIMEOUT_MS` | `180000` (wall-clock deadline per run) |
| `AGENT_CONTEXT_BUDGET_TOKENS` | `6000` (older tool results trimmed past this) |

## Run (maps to D56–D62)

```bash
# D57-D59 — ReAct demo: retrieval question, then a write tool that pauses
# for approval and resumes from the persisted checkpoint
npm run agent:demo

# D60 — trajectory eval: 10 cases graded on tools/steps/refusals, not just text
npm run agent:eval       # -> results/agent-eval.csv + agent-eval.md

# D61 — router accuracy on 20 labeled samples (T=0)
npm run router:eval      # -> results/router-accuracy.md/.csv

# D62 — supervisor sketch: router delegates rag/tool/chat specialists
npm run supervisor:demo  # -> results/supervisor-demo.md

# Tests
npm test                 # unit (mock model): registry, loop, guards, approval, router, supervisor
npm run test:integration # live Ollama native tools + Chroma searchDocs
npm run typecheck
```

## Layout

```
src/config/env.ts            # typed env (zod)
src/llm/ollama.ts            # native chat + chatWithTools (structured tool_calls) + embeds
src/ingest/chroma.ts         # Chroma v2 REST read client (query by vector, get by id, list)
src/agent/tools.ts           # D56/D59: ToolRegistry + Zod schemas; searchDocs, getChunk,
                             #            listCollections reads; createTicket (approval write)
src/agent/loop.ts            # D57/D58: ReAct loop, max-steps + wall-clock guards,
                             #            tool errors as observations, context trimming,
                             #            approval pause; resumeAgent()
src/agent/checkpoint.ts      # persisted pause state (messages + pending call + trace)
src/agent/router.ts          # D61: rag/tool/chat classifier (JSON verdict, T=0)
src/agent/supervisor.ts      # D62: router delegates to tool-scoped specialists
src/agent/errors.ts          # typed errors: max-steps, timeout, tool-not-found, invalid-args
scripts/agent-demo.ts        # D57-D59 demo incl. approval pause/resume
scripts/agent-eval.ts        # D60 trajectory eval over eval/agent-cases.jsonl
scripts/router-eval.ts       # D61 accuracy over fixtures/router-samples.jsonl
scripts/supervisor-demo.ts   # D62 one question per intent
fixtures/router-samples.jsonl  # 20 labeled router samples (8 rag / 6 tool / 6 chat)
eval/agent-cases.jsonl         # 10 agent cases with tool/refusal/fact expectations
docs/supervisor-design.md      # D62 design note: handoff contract, workflow vs agent, safety rules
results/                       # generated evidence (agent-eval.csv, router-accuracy, demos)
```

## How the loop works

```text
runAgent:  system + user -> model (native tool calling)
             |- no tool calls      -> final answer (done)
             |- tool calls         -> validate args (Zod) -> execute
             |                        |- write tool -> needs_approval + checkpoint file
             |                        '- read tool  -> observation appended
             '- errors (bad args, tool exception, unknown tool)
                                     -> error observation appended, loop continues
loop stops at: final answer | max steps | wall-clock timeout (typed errors with trace)
resumeAgent(checkpoint, approved): executes the pending write exactly once
  (or reports the rejection to the model), then continues the loop.
```

Tool results are untrusted data (the system prompt says so explicitly), read
tools are idempotent, and the only write (`createTicket`) appends to a local
`results/tickets.jsonl` log — there is no external side effect in this lab.

## Checklist (D56–D62)

| Day | Exercise | Done when… |
|-----|----------|------------|
| D56 | Tool registry + native tool calling | Zod schemas exported as JSON Schema to the model; `llama3.2` emits structured `tool_calls`; invalid arguments are rejected before execution (tests) |
| D57 | ReAct loop | Reason → act → observe loop runs live (`agent:demo` step 1) |
| D58 | Guards | Max-steps test stops a looping tool caller cleanly (unit test proves the call count); wall-clock timeout test with a hanging mock model; approval pause/resume tested with persisted checkpoint |
| D59 | Retrieve tool | `searchDocs` over Chroma returns cited chunks; demo answer cites the refunds chunk |
| D60 | Agent eval | 10-case trajectory eval in CSV (`results/agent-eval.csv`): right tools, no-tool greeting, refusal behaviour, required facts |
| D61 | Router | rag/tool/chat classifier at T=0; accuracy measured on 20 labeled samples (`results/router-accuracy.md`) |
| D62 | Supervisor | Router delegates to two tool-scoped specialists + direct chat; design note with handoff contract (`docs/supervisor-design.md`, `results/supervisor-demo.md`) |

## Measured results (live runs, 2026-12-12)

| Check | Result | Source |
|---|---|---|
| Agent trajectory eval | **7/10 pass** — all 7 tool/fact cases pass; failures are model behaviour detailed below | `results/agent-eval.md` |
| Router accuracy (20 samples) | **19/20** (rag 7/8, tool 6/6, chat 6/6; sole miss: `getChunk`-style fetch classified rag) | `results/router-accuracy.md` |
| Supervisor demo | rag → searchDocs ✓, tool → listCollections ✓, chat → no tools ✓ | `results/supervisor-demo.md` |
| Approval flow | `createTicket` pauses, checkpoint persists, resume executes exactly once (unit tests + live demo) | `results/agent-demo.md` |
| Guard tests | Max-steps stops at exactly N calls; hanging model times out (unit tests) | `tests/loop.test.ts` |

## Limitations and honest findings

- **Native tool-call types are shaky on `llama3.2`:** the model emitted `topK: "10"` as a string live. The loop's Zod validation caught it as an observation (by design), and `topK` now coerces numeric strings — measured fix, unit-tested.
- **Without the router, the bare agent overuses tools:** in the D60 eval a plain greeting triggered a `listCollections` call, and a math question produced pseudo tool-call JSON as prose. The router exists precisely to keep the expensive path for requests that need it.
- **Refusal wording varies:** the out-of-corpus Mars question searched, then answered "I couldn't find any information..." instead of the exact refusal template, so the eval's refusal check failed it despite near-refusal behaviour.
- **Router prompt trade-offs are measurable:** adding "listing items is a tool" fixed the collections misroute but initially flipped documented-fact listings (providers, prices) to tool; the final wording distinguishes system listings (tool) from documented facts (rag) and scored 19/20.
- **Eval harness auto-approves writes** so cases run unattended; production keeps the human approval pause (the demo shows the real pause/resume path).
- **No reflection/critic step and no graph runtime** — by design for this lab; the loop state machine and checkpoint format are explicit so LangGraph.js adoption later is a translation, not a rewrite (see `docs/supervisor-design.md`).

## References

- [Curriculum — Module 5](../../ai-learning-curriculum.md#module-5--agents--orchestration)
- [Weekly plan — Weeks 12–13](../../ai-learning-weekly-plan.md#week-12--react-loop-tools-module-5)
- [Hands-on INDEX](../INDEX.md)
- [Module 4 — RAG lab](../module-4-rag/) (the corpus `searchDocs` searches)
