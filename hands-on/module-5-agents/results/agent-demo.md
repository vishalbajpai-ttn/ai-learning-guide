# Agent demo (D57-D59)

## 1. Retrieval question

Q: What is the return window for the monthly plan?

A: The return window for the monthly plan is 30 days from the purchase date. After 30 days, returns are accepted only as store credit.

```text
step 1: searchDocs({"query":"monthly plan return window","topK":"5"}) -> ok (160ms)
step 2: final answer
```

## 2. Write tool with human approval

Q: Create a support ticket titled 'Login page crash' with body 'Users cannot sign in since this morning'.

Paused before executing `createTicket` with args {"title":"Login page crash","body":"Users cannot sign in since this morning"} (checkpoint saved to results/checkpoint.json). Approving programmatically for the demo and resuming...

A: Ticket created and saved to /Users/vishalbajpai/Documents/projects/learning/AI-learning/hands-on/module-5-agents/results/tickets.jsonl: "Login page crash"

```text
step 1: createTicket({"title":"Login page crash","body":"Users cannot sign in since this morning"}) -> ok (4ms)
step 1: final answer
```
