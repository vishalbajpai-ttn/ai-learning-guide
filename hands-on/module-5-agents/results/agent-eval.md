# D60 — agent trajectory eval (10 cases)

- Pass: **7/10**

| Case | Pass | Tools (ok) | Steps | Note |
|------|------|------------|-------|------|
| rag-refund | yes | searchDocs | 2 |  |
| rag-pay402 | yes | searchDocs | 2 |  |
| rag-annual-price | yes | searchDocs | 2 |  |
| rag-shipping | yes | searchDocs | 2 |  |
| collections-list | yes | listCollections | 2 |  |
| ticket-create | yes | createTicket | 1 |  |
| rag-warranty-deep | yes | searchDocs | 2 |  |
| greeting-no-tool | NO | listCollections | 2 | expected no tools, got listCollections |
| math-no-tool | NO | - | 1 | answer missing "4" |
| negative-mars | NO | searchDocs | 2 | expected a refusal |

Write tools were auto-approved by the harness in this eval (production keeps a human in the loop).
