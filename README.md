# AI Developer Learning Track (JavaScript / TypeScript)

This folder holds a self-paced **Generative AI developer** curriculum for engineers who build with **Node.js and TypeScript**. The stack is **Ollama-first** (local models), **Chroma** for vectors, and a capstone repo **`ai-rag-capstone`**.

## What's here

| File | Purpose |
|------|---------|
| [ai-learning-curriculum.md](./ai-learning-curriculum.md) | Full syllabus: modules 0–9, RAG deep-dive (D1–D13), agents, MCP, production, capstones, stack reference, a short definition and example for each term, and an interview-style quiz with answers in every module |
| [ai-learning-weekly-plan.md](./ai-learning-weekly-plan.md) | **80 weekday** schedule (~4–5 h/day, 16 weeks): daily focus, deliverables, and linked resources |

## Prerequisites

| Requirement | Notes |
|-------------|-------|
| Node.js | Current **LTS** (24 or newer). Node 20 is end-of-life |
| Docker | Runs the Chroma server |
| Hardware | ~8 GB free RAM and ~5 GB disk for `llama3.2` + `nomic-embed-text`; more RAM/VRAM allows longer context |
| Git + GitHub account | Capstone is committed daily and tagged (`v1.0`, `v1.1`, `v2.0`) |
| Optional hosted API key | Only for the hosted-vs-local comparison; keep it in `.env`, never commit it |

## How to use it

1. Complete **Module 0** in the curriculum (Ollama, `llama3.2`, `nomic-embed-text`, Chroma).
2. Follow the [weekly plan](./ai-learning-weekly-plan.md) day by day, or map modules to your own pace.
3. Build **module labs** under [`hands-on/`](./hands-on/) (e.g. [Module 3](./hands-on/module-3-genai-stack/)).
4. Finish with the **RAG capstone** documented in the curriculum (`ai-rag-capstone` — create separately when you start Module 4).

## Tracking progress

- Tick the **Day 1 checklist** in the weekly plan, then keep a `notes/week-NN.md` file per week (what you built, what broke, what you'd change).
- Treat each day's **Hands-on deliverable** as "done when…": if you can't demo it, carry it into Friday's catch-up block.
- Record eval scores in a CSV and tag releases at D55, D70 and D80.

## Quick start (Day 1)

The capstone repo is **not** part of this folder — create it locally and push it to your own GitHub when ready.

```bash
# Ollama models (see weekly plan Day 1 checklist)
ollama pull llama3.2
ollama pull nomic-embed-text

# Capstone scaffold: create it locally (Module 0 / Day 5)
mkdir ai-rag-capstone && cd ai-rag-capstone && git init
```

Questions or gaps: extend the curriculum's **Learning resources** section and log notes in your own `notes/` folder alongside this track.
