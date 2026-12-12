# D62 — Supervisor design note

## Pattern

```text
question
  -> router (small model, T=0, JSON verdict)          [supervisor]
       |- rag  -> docs specialist agent  tools: searchDocs, getChunk
       |- tool -> action specialist agent tools: listCollections, createTicket, getChunk
       '- chat -> direct chat reply, no tools, no retrieval
```

The supervisor's job is decomposition and checking, not doing the
specialist's work itself. Each specialist receives a **bounded tool set** —
that scoping is the main safety and accuracy lever: the docs agent cannot
create tickets, the action agent cannot wander the corpus.

## Handoff contract

A handoff is a structured message, never "help this user":

```json
{
  "task": "answer from the indexed documents",
  "question": "What is the return window for the monthly plan?",
  "allowedTools": ["searchDocs", "getChunk"],
  "doneWhen": "final plain-text answer citing [chunk-id]s, or an explicit refusal"
}
```

What the specialist may see (task, inputs, tools, done-condition) is fixed
before delegation. Ambiguity pushed into the handoff reappears one hop down
at twice the token cost.

## Workflow vs agent

- **Workflow:** you write the steps; the model fills each step. Use when the
  path is known (route → search → answer).
- **Agent:** the model chooses the next step (ReAct loop). Use when the next
  action depends on an observation (search result points at a chunk to fetch).

This lab's supervisor is a workflow around two small agents: routing is
fixed code + a classifier, tool use inside each specialist is agentic.

## Loop safety rules (implemented in `src/agent/loop.ts`)

- **Stopping:** the model stops by replying with plain text and no tool
  calls, or the loop stops it: max steps **and** a wall-clock deadline.
- **Tool errors are observations**, not crashes: invalid Zod arguments and
  tool exceptions go back to the model, which can fix args or switch tools.
- **Parallel calls** in one turn execute sequentially, one observation each,
  before the next model turn.
- **Context hygiene:** older tool results are trimmed once the transcript
  passes the token budget; tool output is untrusted data (injection defence).
- **Human-in-the-loop:** write tools (`createTicket`) pause with a persisted
  checkpoint (`src/agent/checkpoint.ts`); resume executes the pending call
  exactly once after approval, or reports the rejection to the model.

## Evaluating agents (D60)

Grade the **trajectory**, not only the final sentence: which tools were
called, in which order, with valid arguments, within step/time limits, and
the right refusal/no-tool behaviour. `eval/agent-cases.jsonl` encodes
per-case expectations (required tools, no tools, refusal, required fact),
and `npm run agent:eval` writes the trace table to `results/agent-eval.csv`.

## Deliberate simplifications / next steps

- No reflection/critic step yet: a checker pass over the draft answer is the
  natural next specialist (reuse the Module 2 rubric pattern).
- No graph runtime (LangGraph.js): the loop + resume state machine is
  explicit TypeScript here so every transition is visible.
- Specialists share one model; splitting router (small) and synthesis
  (larger) models is a Module 8 cost/latency decision, measured from traces.
