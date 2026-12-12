# D37 — l2 vs cosine collection space (seed set, same vectors)

| Space | Recall@8 | MRR | Top-1 for seed-01 |
|-------|----------|-----|-------------------|
| l2 | 1.000 | 1.000 | handbook.md:refunds-and-returns:0 |
| cosine | 1.000 | 1.000 | handbook.md:refunds-and-returns:0 |

Chroma's default space is squared L2; this track creates collections with explicit `cosine`. Test collections were deleted after the run.
