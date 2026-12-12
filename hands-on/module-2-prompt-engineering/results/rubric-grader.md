# D19 — rubric grader (score 1 iff correct days AND cited chunk id exists)

- Agreement with expected labels: **4/5**

| Sample | Answer | Expected | Got | Reason | Agree |
|--------|--------|----------|-----|--------|-------|
| s1-correct-cited | You can return items within 30 days (chunk_monthly). | 1 | 1 | Correct number of days and cites chunk id | yes |
| s2-correct-no-citation | The refund window is 30 days. | 0 | 1 | Correct number of days and cites chunk id [chunk_monthly] | NO |
| s3-wrong-days-cited | The refund window is 14 days (chunk_annual). | 0 | 0 | Incorrect number of days for the plan asked about | yes |
| s4-fluent-vague | Annual plans give you a generous month to change your mind (chunk_annual) — plenty of time to decide. | 0 | 0 | Answer does not state the correct number of days for the plan. | yes |
| s5-correct-fake-citation | The refund window is 14 days (chunk_unknown). | 0 | 0 | Incorrect chunk id | yes |
