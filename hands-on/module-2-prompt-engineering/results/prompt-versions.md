# D20 — prompt versions (id + version + sha256 of exact template)

Model: `llama3.2` · default temperature: 0

| Prompt id | Version | SHA-256 (full) |
|-----------|---------|----------------|
| fewshot-extract | 1 | `0c1781e15d41341f15170e9f5428ef37d19284cc81638f27bfc7c6ae27f4887c` |
| cot-scratchpad | 1 | `7bc7eb33cb77ff6818508b57b6b49d5163f8a1ec7734fef5bfe2b1a1ea10f701` |
| json-zod-retry | 1 | `5cab3882eb05c4398bd34b88ccbad4ec39fe84af3665ee78def13dd58c731710` |
| rubric-grader | 1 | `f9ee93b45bcc730b8985805bf7e0e76ea4106fb1866323845317c4ae5ff4aeb1` |

Any edit to a template changes its hash even if the version number is not bumped — log the hash with model + temperature on every call to make runs reproducible.
