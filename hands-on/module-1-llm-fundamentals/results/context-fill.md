# D11 — context-fill recall experiment

Fact planted: vault code 7391. Prompt ≈14,000 chars (~3,000 tokens) — overflows num_ctx=2048, fits 8192.

| num_ctx | Fact position | Prompt chars | Answer | Recalled? |
|---------|---------------|--------------|--------|-----------|
| 2048 | start | 14096 | There is no vault code mentioned in the passage. | NO |
| 2048 | middle | 14097 | There is no vault code mentioned in the passage. | NO |
| 2048 | end | 14096 | 7391 | yes |
| 8192 | start | 14096 | 7391 | yes |
| 8192 | middle | 14097 | 7391 | yes |
| 8192 | end | 14096 | 7391 | yes |

Record what surprised you in notes/module-1.md (middle facts are usually weakest).
