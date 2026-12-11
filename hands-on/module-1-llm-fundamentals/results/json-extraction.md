# D14 — JSON extraction (Ollama `format` schema, temperature 0)

- Parse-success rate: **10/10** (100%) — reply satisfied the `format` schema shape
- Value accuracy: **9/10** (90%) — extracted value matches expected
- Numeric-window records: **7/7** correct
- Null-trap records: **2/3** correct (expected `null`)

## Misses (semantic, not syntax)

- **r3**: expected null, got 5 — "Standard shipping takes 3 to 5 business days."

Parse success = shape valid. Accuracy = value right. Misses are definition-boundary judgments — tighten the system prompt's field definition (e.g. durations/response-times → null) if a miss repeats.

| ID | Text | Expected days | Got | Parsed | Correct |
|----|------|---------------|-----|--------|---------|
| r1 | Customers may return items within 30 days of purchase. | 30 | 30 | yes | yes |
| r2 | Annual subscribers may cancel within 14 days for a full refund. | 14 | 14 | yes | yes |
| r3 | Standard shipping takes 3 to 5 business days. | null | 5 | yes | no |
| r4 | Trial users can extend their trial by 7 days once. | 7 | 7 | yes | yes |
| r5 | The warranty covers defects for 45 days after delivery. | 45 | 45 | yes | yes |
| r6 | Office hours are Monday to Friday, 9 to 5. | null | null | yes | yes |
| r7 | You may request a replacement within 90 days of receipt. | 90 | 90 | yes | yes |
| r8 | Support replies within 2 business days. | null | null | yes | yes |
| r9 | Pre-orders can be cancelled up to 21 days before release. | 21 | 21 | yes | yes |
| r10 | The event ticket is valid for 60 days after purchase. | 60 | 60 | yes | yes |
