# D1 — RAG anatomy and problem framing

Pipeline (each stage is one module in this lab):

```text
ingest:  load (D2) -> chunk (D3) -> embed (D4) -> upsert into Chroma (D5)
query:   embed question (D6) -> retrieve top-k (D6/D9) -> assemble prompt (D7)
         -> generate grounded answer with citations (D8) -> eval (D11)
ops:     incremental ingest, dead-letter, spans (D12); POST /ask + CLI (D13)
```

## When RAG beats fine-tuning

- Facts change (prices, policies, error codes): RAG swaps a chunk, fine-tuning
  needs a new training run and still cannot cite its source.
- Many documents, small team: indexing is a script; fine-tuning is a pipeline.
- Provenance matters: regulators and users can open the cited chunk.

Fine-tuning wins for stable style/format behaviour with many labelled
examples — e.g. making every answer match your support tone. It does not put
a missing page into the prompt.

## Baseline without RAG (LLM-only)

`npm run baseline` answers the 10 seed questions with **no retrieval** and
scores them against the expected answers. That number is the bar every later
configuration (chunking, k, hybrid) has to beat. Recorded in
`results/baseline-seed.md`.

## Failure budget

Retrieval misses are fixed in D2–D6/D9 (loaders, chunking, prefixes, hybrid).
Generation-only failures are fixed in D7/D8 (context order, budget, grounding
prompt). Measure retrieval (recall@k, MRR) before touching the prompt — if
the right chunk is not in the top-k, no prompt edit can save the answer.
