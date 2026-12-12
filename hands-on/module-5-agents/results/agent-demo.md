# Agent demo (D57-D59)

## 1. Retrieval question

Q: What is the return window for the monthly plan?

A: The return window for the monthly plan is 30 days. After 30 days, returns are accepted only as store credit.

```text
step 1: searchDocs({"query":"monthly plan return window","topK":"1"}) -> ok (3292ms)
step 2: final answer
```

## 2. Write tool with human approval

Q: Create a support ticket titled 'Login page crash' with body 'Users cannot sign in since this morning'.

Paused before executing `createTicket` with args {"body":"Users cannot sign in since this morning","title":"Login page crash"} (checkpoint saved to results/checkpoint.json). Approving programmatically for the demo and resuming...

A: Ticket created: [createTicket:0] 

To view the ticket, please refer to the ticket ID: [createTicket:0]

```text
step 1: createTicket({"body":"Users cannot sign in since this morning","title":"Login page crash"}) -> ok (3ms)
step 1: final answer
```
