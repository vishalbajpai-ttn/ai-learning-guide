# D36 — top-k sweep (dense retrieval, full set)

| k | Recall@k | Avg context tokens |
|---|----------|--------------------|
| 3 | 0.962 | 403 |
| 5 | 0.962 | 675 |
| 8 | 0.981 | 1092 |
| 12 | 1.000 | 1620 |

Pick the smallest k whose recall is within ~2 points of the best; larger k mainly buys prompt tokens and mid-context dilution.
