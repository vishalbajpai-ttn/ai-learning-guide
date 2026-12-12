# D35 — chunking comparison on seed set (recall@8, in-memory cosine)

| Strategy | Chunks | Avg tokens | Recall@8 | MRR |
|----------|--------|------------|----------|-----|
| fixed | 19 | 129 | 1.000 | 1.000 |
| recursive | 19 | 129 | 1.000 | 1.000 |

**Pick: `recursive`** (higher recall@8, then MRR; ties go to recursive, the default in `npm run ingest`, because it preserves paragraph boundaries on larger documents).
