# D45 — latency profile (per-stage spans, local Ollama)

| Question | Dense retrieve | Hybrid+rewrite retrieve | Generate | Max total |
|----------|---------------|------------------------|----------|-----------|
| seed-01 | 131ms | 60ms | 12063ms | 13438ms |
| seed-02 | 54ms | 183ms | 20091ms | 22283ms |
| seed-03 | 591ms | 179ms | 13235ms | 16004ms |
| seed-04 | 370ms | 434ms | 15720ms | 19180ms |
| seed-05 | 630ms | 259ms | 12012ms | 15511ms |

- Averages: dense retrieve 355ms · hybrid+rewrite 223ms · generate 14624ms
- Generation dominates locally; hybrid retrieval (BM25 is in-memory) costs little, the rewrite LLM call is the extra stage to watch.
