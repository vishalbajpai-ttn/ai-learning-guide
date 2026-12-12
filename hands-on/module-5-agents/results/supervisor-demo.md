# Supervisor demo (D62)

## intent=rag

Q: How much does the annual plan cost, and what is the cancellation window?

Router reason: Annual plan cost is $X per year, and cancellation window is Y days before billing cycle ends.

Tools used: searchDocs

A: The annual plan costs $120 per year, and the cancellation window is before the renewal date.

## intent=tool

Q: Which vector collections exist right now?

Router reason: Listing vector collection, no need to look up in documents

Tools used: listCollections

A: The current vector collections are:

1. secure-knowledge-google-gemini-embedding-001
2. corpus_v1
3. secure-knowledge-ollama-nomic-embed-text
4. corpus_test_int

## intent=chat

Q: Hi! What can you help me with today?

Router reason: Hello! How can I assist you today?

Tools used: (none)

A: I can help with a wide range of topics, from general knowledge and information to language translation, writing, and more. What's on your mind? Do you have a specific question, problem, or topic you'd like to discuss? I'm here to help!
