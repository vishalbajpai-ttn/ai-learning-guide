# Corpus choice (D05)

The capstone corpus (Module 4, D26) will use at least three document types,
matching the loaders built in D27–D28:

| Type | Example source | Loader (Module 4) |
|------|----------------|-------------------|
| Markdown | Handbook / internal docs (`*.md`) | `loadMarkdown()` |
| PDF | Product manual (`*.pdf`) | `loadPdf()` |
| HTML | Help-center pages (`*.html`) | `loadHtml()` |

Seed-eval questions (10) and passages go in `eval/questions.jsonl` in the
`ai-rag-capstone` repo when Module 4 starts.
