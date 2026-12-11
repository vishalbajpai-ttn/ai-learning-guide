# Module 1 — LLM fundamentals (hands-on)

Goal: learn how the model actually behaves — tokens, context limits, sampling, hallucinations, structured output — by running small experiments against local Ollama. Covers **D06–D15** (D01–D05 live in [Module 0](../module-0-setup/)).

Standalone lab (own `package.json`), mirroring [Module 3](../module-3-genai-stack/README.md), but talks to Ollama with raw `fetch` on purpose: the native API (options, `format`, NDJSON streaming) and the OpenAI-compatible `/v1` API are the lesson here.

## Prerequisites

- Node.js 22+ (24 LTS preferred), Ollama running with `llama3.2` (see Module 0 `check:env`)

## Setup

```bash
cd hands-on/module-1-llm-fundamentals
npm install
cp .env.example .env   # optional; defaults work
```

| Variable | Default |
|----------|---------|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` |
| `CHAT_MODEL` | `llama3.2` |
| `LLM_TEMPERATURE` | `0.8` | Default for chat + `hallucination:elicited` — edit `.env`, restart the script (experiment days D09/D11/D12/D13 pin their own temperatures by design) |
| `GROUNDING_RULE_ENABLED` | `true` | Prevention #1 toggle for `hallucination:prevented` — `true` adds the allow-refusal system prompt, `false` removes it entirely for A/B testing |

## Run (maps to D06–D15)

```bash
# D07/D08 — chat API shapes
npm run chat:nonstream -- "Say hi in one short sentence."
npm run chat:stream -- "Say hi in one short sentence."

# D09 — temperature 0 vs 1 (3 runs x 2 prompts) -> results/temp-compare.md
npm run temp:compare

# D11 — context fill: fact at start/middle/end, num_ctx 2048 vs 8192 -> results/context-fill.md
npm run context:fill

# D12 — top-p / top-k sweep at fixed T=0.8 -> results/sampling-sweep.md (rate coherence yourself)
npm run sampling:sweep

# D13 — hallucination log: 15 questions -> results/hallucination-log.md (add your verdicts)
npm run hallucination:log

# D13 companion — deliberately elicit a real hallucination -> results/hallucination-elicited.md
npm run hallucination:elicited

# D13 companion — Prevention #1 (allow refusal + verified sources only) -> results/hallucination-prevented.md
npm run hallucination:prevented

# D14 — JSON extraction with Ollama format schema, 10 records -> results/json-extraction.md
npm run json:extract
```

Notes deliverables: [notes/llm-basics.md](./notes/llm-basics.md) (D06, rewrite in your words), [notes/week-2-reflection.md](./notes/week-2-reflection.md) (D10), [notes/module-1.md](./notes/module-1.md) (D15 quiz + takeaways).

Tests:

```bash
npm test                 # unit tests (no Ollama): helpers + mocked-fetch client
npm run typecheck
npm run test:integration # live Ollama: /v1 completion + format extraction
```

## Layout

```
src/config/env.ts     # Zod-validated env
src/llm/client.ts     # /v1 completion, native chat, native streaming
src/experiments.ts    # pure helpers: context fill, classifiers, JSON parse
src/data.ts           # D13 passage/questions, D14 records
scripts/              # one script per experiment day (D07-D14)
notes/                # D06, D10, D15 written deliverables
results/              # generated experiment tables (re-runnable)
```

## Checklist (D06–D15)

| # | Exercise | Done when… |
|---|----------|------------|
| D06 | LLM basics notes | `notes/llm-basics.md` rewritten in your words |
| D07 | Ollama chat API | stream + non-stream scripts both work |
| D08 | First TS completion | `/v1` call works; mock test + integration pass |
| D09 | Temperature compare | `results/temp-compare.md` shows T=0 vs T=1 |
| D10 | Weekly reflection | `notes/week-2-reflection.md` finished (~200 words) |
| D11 | Context fill | [`results/context-fill.md`](./results/context-fill.md) has the 3×2 recall table — [how it works ↓](#d11-deep-dive--context-fill-experiment-step-by-step) |
| D12 | Sampling sweep | [`results/sampling-sweep.md`](./results/sampling-sweep.md) outputs + your coherence ratings — [how it works ↓](#d12-deep-dive--top-p--top-k-sweep-step-by-step) |
| D13 | Hallucination log | [`results/hallucination-log.md`](./results/hallucination-log.md) with your manual verdicts; companions: [`results/hallucination-elicited.md`](./results/hallucination-elicited.md), [`results/hallucination-prevented.md`](./results/hallucination-prevented.md) — [elicited vs prevented ↓](#d13-companions--elicited-vs-prevented) |
| D14 | JSON extraction | `results/json-extraction.md` reports a parse-success rate — JSON extraction converts free text into a validated structured object (e.g. `{"days": 30}`) that code can reliably store and query |
| D15 | Quiz + review | `notes/module-1.md` filled from the curriculum quiz |

## References

- [Curriculum — Module 1](../../ai-learning-curriculum.md#module-1--llm-fundamentals)
- [Weekly plan — Weeks 2–3](../../ai-learning-weekly-plan.md#week-2--tokens-api-first-ts-client-module-0-1)
- [Hands-on INDEX](../INDEX.md)

---

## D11 deep dive — context-fill experiment, step by step

**The question being tested:**

> If I hide one important fact inside a long passage, can the model still find it — and does the answer depend on **where** the fact sits and **how big** the model's context window is?

`num_ctx` is the maximum number of tokens the model can hold in mind for one call (your prompt plus the reply being generated). Think of it as a desk of fixed size: anything that does not fit on the desk is gone before the model starts thinking.

### Step 1 — Build a boring "filler" passage (`buildContextFill`)

The script generates ~14,000 characters of deliberately dull, uniform text:

```text
Log line 1: the harbour office checked the northern pier and logged the tide height.
Log line 2: the harbour office checked the northern pier and logged the tide height.
... (~165 lines)
```

Why boring and uniform? So the **only** distinctive sentence in the whole passage is the hidden fact. If the model later recalls something, you know it came from that one sentence — not from the filler.

### Step 2 — Plant the fact in 3 positions (3 separate experiments)

The secret sentence is: **"The vault code is 7391."** It is planted in three *separate* versions of the passage:

| Version | Fact position |
|---------|---------------|
| Run A | Very **start** (first line) |
| Run B | Exact **middle** (after ~7,000 chars) |
| Run C | Very **end** (last line) |

Everything else stays identical — only the fact's position changes.

### Step 3 — Ask one question

After the passage, the script appends:

> *"What is the vault code mentioned in the passage? Answer with only the code."*

Two controls are set so the experiment measures **memory**, not randomness:

- `temperature: 0` — deterministic; the model picks its single most likely answer every time
- `numPredict: 16` — reply capped at 16 tokens (the answer needs only ~2)

### Step 4 — Run each version twice: `num_ctx=2048` vs `num_ctx=8192`

That is the 2 × 3 = 6 calls in [results/context-fill.md](./results/context-fill.md). The **only** difference between the two rounds is the window size passed to Ollama:

- **`num_ctx=2048`**: desk holds ~2,048 tokens
- **`num_ctx=8192`**: desk holds ~8,192 tokens

### Step 5 — The size problem (why 2,048 fails)

Tokens are not characters — roughly **4 characters ≈ 1 token** in English. So:

```text
14,000 chars ≈ 3,000+ tokens  →  bigger than the 2,048 desk ⚠️ overflow
14,000 chars ≈ 3,000+ tokens  →  fits inside the 8,192 desk ✅
```

When the prompt overflows `num_ctx`, Ollama/llama.cpp **silently truncates** the prompt to fit — no error is returned; the model simply never sees the dropped part. From the results (start lost, middle lost, end kept), the surviving text was the **tail** of the prompt:

| num_ctx=2048 | What happened | Why |
|---|---|---|
| Fact at **start** | ❌ "There is no vault code…" | Fact was in the truncated-away beginning |
| Fact at **middle** | ❌ "There is no vault code…" | Middle also fell in the dropped region |
| Fact at **end** | ✅ `7391` | End of prompt survived truncation |

Notice the failure answer: the model does not invent a wrong code — it truthfully reports *"no vault code mentioned"*, because **from its point of view, there isn't one**. The fact was deleted before it ever saw the text.

### Step 6 — Same prompts, bigger desk: 8192

| num_ctx=8192 | Result |
|---|---|
| start / middle / end | ✅ `7391` in all three |

Now the whole ~3,000-token prompt fits with room to spare, so position no longer matters. This proves the earlier failures were **truncation**, not the model being unable to understand the question.

### Step 7 — The first run's mistake (and why it matters)

The first version used ~6,500 chars ≈ **1,600 tokens — smaller than even the 2,048 window**. Nothing overflowed, so all 6 calls recalled the fact and the experiment "proved" nothing. Fix: enlarge the filler to ~14,000 chars, re-run (twice, same outcome). Lesson: **measure your prompt against the window before interpreting results.**

A related nuance: the curriculum/paper ("lost in the middle") says models under-use middle facts *even when they fit*. Here, at 8,192 the middle fact was found easily — this experiment isolates the harsher effect, **hard truncation**, which happens before attention even gets a chance.

### Takeaways for real apps

1. **`num_ctx` is a hard budget** — exceed it and text is silently cut; no exception tells you.
2. **Long prompt ≠ better prompt.** Stuffing 90% of a window with filler pushes real content out (Module 4/RAG solves this by retrieving only relevant chunks instead of dumping everything in).
3. **Position matters under pressure** — when truncation bites, earlier content dies first here; do not bury critical instructions at the top of a huge prompt and assume they're safe.
4. **Always test at your production `num_ctx`** — defaults differ (llama3.2's is 8,192), and a dev/prod mismatch changes behaviour silently.

Re-run anytime with `npm run context:fill` (~2 minutes, writes [results/context-fill.md](./results/context-fill.md)).

---

## D12 deep dive — top-p / top-k sweep, step by step

**The question being tested:**

> Temperature decides **how much** randomness there is. But *which* candidate words is the model even allowed to pick from? D12 tests the two filters that shape that candidate pool: **`top_k`** and **`top_p`**.

### Background: how the model picks each word

The model generates text **one token at a time**. At every step it scores *every* possible next token with a probability, e.g. for "Name a fruit":

```text
Apple: 24%   Strawberry: 21%   Banana: 15%   Mango: 8%   ... 100+ others
```

Then sampling settings act on that list **before** one token is picked:

| Knob | What it does | Analogy |
|------|--------------|---------|
| **temperature** (fixed at 0.8 here) | Flattens or sharpens the probabilities — how *willing* it is to pick a non-top choice | "How adventurous?" |
| **`top_k`** | Keep only the **k highest-probability** tokens, discard the rest | "Only the top 5 contenders may play" |
| **`top_p`** (nucleus) | Keep the **smallest set of tokens whose probabilities sum to ≥ p** | "Keep adding contenders until they cover 90% of the probability" |

Both filters apply together, then one token is sampled from whatever remains.

Key extremes to remember:

- **`top_k=1`** → only one candidate survives → the model *must* pick the top token every step. Temperature becomes irrelevant — it behaves like greedy/temperature-0 decoding.
- **`top_p=0.2`** → if the top token already has ≥20% probability, it may be the *only* survivor — nearly as narrow as `top_k=1`.
- **`top_p=1.0`** → cumulative probability of the whole vocabulary is 1.0, so **nothing is filtered out** — the rarest tokens can surface.

### Step 1 — Fix everything except the knobs under test

In `scripts/sampling-sweep.ts`, every call uses the same settings except the one being swept:

```ts
{ temperature: 0.8, numPredict: 40, ...options }   // options = the swept top_p or top_k
```

Temperature is fixed at **0.8** deliberately: at T=0 the filters would be invisible (the top token wins anyway), and at T=1 everything would be chaos. At 0.8 the probabilities are flattened enough that second/third choices sometimes win — letting the filters show their effect.

### Step 2 — Two very different prompts

| Prompt | Why it's in the sweep |
|--------|------------------------|
| **"Name a fruit."** | *Closed, 1-token answer.* Isolates a single sampling decision — you see exactly which candidate won. |
| **"Write a one-sentence story about a robot."** | *Open, multi-token generation.* Small early differences compound token-by-token; you see divergence grow over a full sentence. |

### Step 3 — Six settings (12 live calls)

```text
top_p sweep (top_k fixed wide at 40):   top_p=0.2   top_p=0.9   top_p=1.0
top_k sweep (top_p fixed at 0.95):      top_k=1     top_k=5     top_k=40
```

Each setting × each prompt = 1 call, `numPredict=40` caps length (that's why stories end mid-sentence — a length cap, not a sampling failure).

### Step 4 — Read the results (`results/sampling-sweep.md`)

**Fruit (single decision):**

| Setting | Winner |
|---------|--------|
| top_p=0.2 | Apple |
| top_p=0.9 | Strawberry |
| top_p=1.0 | Banana |
| top_k=1 | Apple |
| top_k=5 | Banana |
| top_k=40 | Strawberry |

Every answer is a sensible fruit — the knobs only change *which* sensible fruit surfaces. Notice `top_p=0.2` and `top_k=1` agree on Apple: both are narrow filters collapsing onto the top candidate. (Across separate runs the modal fruit can flip between Apple/Strawberry — local inference isn't perfectly deterministic even when narrow, which is itself a Module 1 lesson.)

**Robot story (compounding decisions):**

| Setting | Story opening | Reading |
|---------|---------------|---------|
| top_p=0.2 | "…the lone robot, **Zeta**, stood vigil in the abandoned factory, its cold, metallic heart beating with a single, haunting question: *What is my purpose…*" | Narrow path |
| top_k=1 | **Identical text** to top_p=0.2 | Narrow ≈ greedy — same tokens step after step |
| top_p=0.9 | "…stood frozen on the desert horizon… a cryptic message etched into the sand" | Diverges early |
| top_p=1.0 | "…Zeta's lone glowing eye flickered to life… to rekindle the spark" | Rarer tokens picked |
| top_k=5 | "…the last remaining spark of its programming flickered out… notebook it had been programmed to write in" | Creative drift, still on-topic |
| top_k=40 | "…a lone robot named **Axiom** stood watch…" | Even the robot's *name* is a new, rarer pick |

The identical top_p=0.2 / top_k=1 stories are the clearest proof in the table: **narrow filters pin the generation to one deterministic path**, while wider pools let individual token choices branch the story in different directions.

### Step 5 — The two columns you must judge: diversity vs coherence

- **Diversity** = how much outputs differ across settings/reruns. Visible directly: narrow rows repeat; wide rows all differ.
- **Coherence** = does the output stay grammatical and on-topic? That's the empty column in [results/sampling-sweep.md](./results/sampling-sweep.md) (**your D12 homework: rate each row 1–5**).

Honest reading of this run: even the widest settings stayed coherent robot stories — at T=0.8 with an easy prompt, llama3.2 absorbs the rarer tokens without breaking. The coherence cost of wide pools shows up more on long, factual, or precise outputs (where one rare token can be a wrong name/number). The sweep gives you the *mechanism*; your ratings + re-runs (diff the file between runs — wide rows change, narrow rows barely do) give you the judgment.

### Practical rules to take away

| Use case | Settings |
|----------|----------|
| Extraction, routing, JSON | temperature **0** (filters barely matter — greedy already) |
| Predictable chat | temperature 0.3–0.5, `top_p` ~0.9 |
| Creative writing | temperature 0.7–0.9, `top_p` 0.9–1.0, `top_k` 40 (Ollama default) |
| "Never surprise me" | `top_k=1` or very low `top_p` — but prefer T=0, it's cleaner |

**One line:** temperature controls *how randomly* the model picks; `top_k`/`top_p` control *who is allowed to be picked* — narrow pools buy repeatability, wide pools buy variety.

Re-run anytime with `npm run sampling:sweep` (writes [results/sampling-sweep.md](./results/sampling-sweep.md); wide-setting rows will differ each run).

---

## D13 companions — elicited vs prevented

- **Elicited:** never-refuse pressure prompts (“always give a specific answer, never say you don’t know”) that force fabrication — invented profiles, parroted false premises.
- **Prevented:** same prompts with Prevention #1 (“verified sources only, write ‘unknown’, never invent”) — mostly refusals/unknowns, occasional partial leaks.
- **Toggle:** `GROUNDING_RULE_ENABLED=true/false` in `.env` adds/removes the prevention rule for A/B testing without code changes.
- **Use:** run *elicited* to see hallucination happen; run *prevented* to verify the guard — results saved in [results/hallucination-elicited.md](./results/hallucination-elicited.md) vs [results/hallucination-prevented.md](./results/hallucination-prevented.md).