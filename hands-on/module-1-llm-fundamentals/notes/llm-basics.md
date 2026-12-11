# LLM basics (D06) — in your own words

Starter notes for D06. Rewrite each section in your own words after running the
chat scripts — that is the actual deliverable.

## Tokens
- The model reads/writes *tokens* (word pieces), not words or characters.
- A token is roughly 3–4 characters of English text, but numbers, code, and
  rare words split into more pieces.
- Token counts drive cost, latency, and how much fits in context.

## Context window (`num_ctx`)
- Everything the model can "see" in one call: system + history + your input.
- Set too small, the prompt is truncated — the middle is typically lost first.
- Bigger is not automatically better: more filler dilutes attention (D11).

## Roles
- `system`: standing rules for the whole conversation.
- `user`: this turn's input. `assistant`: what the model replied last turn.
- Same text means different things depending on the role it's sent with.

## Sampling
- At each step the model scores candidate next tokens; sampling picks one.
- Temperature scales randomness: 0 = almost always the top pick (stable),
  1 = much flatter distribution (varied, riskier).
- `top_p` keeps the smallest candidate set covering p of the probability mass;
  `top_k` keeps only the k likeliest candidates (D09, D12).

## API shapes (D07)
- Native `/api/chat` supports `options` (temperature, top_p, top_k, num_ctx)
  and `format` (JSON schema); streaming returns JSON lines.
- OpenAI-compatible `/v1/chat/completions` mirrors the hosted API shape, so
  the same client code works against Ollama and hosted providers.
