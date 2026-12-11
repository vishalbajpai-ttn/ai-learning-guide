# D09 — temperature comparison (T=0 vs T=1, 3 runs each)

| Prompt | Temp | Run | Output |
|--------|------|-----|--------|
| Give a one-word answer: should I trust a dog or a cat? | 0 | 1 | Neither. |
| Give a one-word answer: should I trust a dog or a cat? | 0 | 2 | Neither. |
| Give a one-word answer: should I trust a dog or a cat? | 0 | 3 | Neither. |
| Give a one-word answer: should I trust a dog or a cat? | 1 | 1 | Neither. |
| Give a one-word answer: should I trust a dog or a cat? | 1 | 2 | Neither. |
| Give a one-word answer: should I trust a dog or a cat? | 1 | 3 | Both. |
| Name a primary color. | 0 | 1 | Blue is a primary color. |
| Name a primary color. | 0 | 2 | Blue is a primary color. |
| Name a primary color. | 0 | 3 | Blue is a primary color. |
| Name a primary color. | 1 | 1 | Blue |
| Name a primary color. | 1 | 2 | Blue is a primary color. |
| Name a primary color. | 1 | 3 | Red. |

## Distinct outputs per (prompt, temp)

| Prompt | Temp | Distinct / 3 |
|--------|------|--------------|
| Give a one-word answer: should I trust a dog or a cat? | 0 | 1 |
| Give a one-word answer: should I trust a dog or a cat? | 1 | 2 |
| Name a primary color. | 0 | 1 |
| Name a primary color. | 1 | 3 |

Expectation: T=0 mostly repeats one answer; T=1 varies. Note your observation below in notes/module-1.md.
