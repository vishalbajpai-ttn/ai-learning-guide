# Module 3 — evidence (D21–D25)

Verified 2026-12-12 against local Ollama (`llama3.2`). Usage lines are the
`llm_usage` JSON the client logs to stderr (prompt/completion tokens, latency;
raw prompts are never logged).

## Unit tests + typecheck (no Ollama needed)

```text
npm test          # 22 passed, 2 skipped (live integration, opt-in)
npm run typecheck # clean
```

New in D22/D23 coverage:

- `tests/abortSignals.test.ts` — merged/timeout signal behaviour, plus a mock
  streaming model proving **no tokens are delivered after abort**.
- `tests/envSchema.test.ts` — same schema enforced at startup: defaults to
  Ollama, `openai` without a key is rejected, temperatures outside 0–2 rejected.

## D21 — streaming CLI chat

```bash
npm run chat -- "Say hi in one sentence."
```

```text
assistant: Hello!
{"type":"llm_usage","model":"llama3.2","promptTokens":31,"completionTokens":3,"latencyMs":25068}
```

## D22 — AbortSignal

- Interactive chat now uses **one controller per turn**: Ctrl-C cancels only
  the in-flight reply, then the chat continues. Ctrl-C at the prompt closes it.
- `tests/abortSignals.test.ts` proves with a delayed mock stream that after
  abort only the already-delivered token arrives — no further tokens.

## D23 — provider switch + typed env

Invalid env fails at startup before any model call:

```text
Error: Invalid environment:
  - OPENAI_API_KEY: OPENAI_API_KEY is required when LLM_PROVIDER=openai
```

## D24 — resume → skills (Zod + token/cost counter)

```bash
npm run extract:resume:fixture
```

```json
{
  "skills": ["Node.js", "TypeScript", "React", "PostgreSQL", "Docker"]
}
```

Usage line for that call: `promptTokens: 104, completionTokens: 23`.

Live integration (`npm run test:integration`): **2 passed** — skills found in
`fixtures/sample-resume.txt`, `[]` for `fixtures/empty-resume.txt`.

## D25 — error taxonomy

`TimeoutError`, `RateLimitError`, `InvalidOutputError`, `ProviderError`.
Retry policy (tested in `tests/errors.test.ts`): retry timeout/429 only,
with backoff; invalid output and provider errors are not retried.
