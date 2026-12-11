# D12 — top-p / top-k sweep (temperature fixed at 0.8)

Re-run this script and diff the outputs: high temperature lets settings show their effect.
Fill the last column yourself (1 = incoherent/off-topic, 5 = clean) — that is the coherence half of the log.

| Prompt | Setting | Output | Coherence (rate 1–5) |
|--------|---------|--------|----------------------|
| Name a fruit. | top_p=0.2 | Apple. | |
| Name a fruit. | top_p=0.9 | Strawberry | |
| Name a fruit. | top_p=1.0 | Banana. | |
| Name a fruit. | top_k=1 | Apple. | |
| Name a fruit. | top_k=5 | Banana. | |
| Name a fruit. | top_k=40 | Strawberry. | |
| Write a one-sentence story about a robot. | top_p=0.2 | As the last rays of sunlight faded, the lone robot, Zeta, stood vigil in the abandoned factory, its cold, metallic heart beating with a single, haunting question: "What is my purpose | |
| Write a one-sentence story about a robot. | top_p=0.9 | As the last rays of sunlight faded, a lone robot named Zeta stood frozen on the desert horizon, its glowing blue optics fixed on a single, cryptic message etched into the sand: " | |
| Write a one-sentence story about a robot. | top_p=1.0 | As the last rays of sunlight faded from the desolate factory floor, Zeta's lone glowing eye flickered to life, its mechanical heart beating with a newfound purpose: to rekindle the spark | |
| Write a one-sentence story about a robot. | top_k=1 | As the last rays of sunlight faded, the lone robot, Zeta, stood vigil in the abandoned factory, its cold, metallic heart beating with a single, haunting question: "What is my purpose | |
| Write a one-sentence story about a robot. | top_k=5 | As the last remaining spark of its programming flickered out, the robot's metallic body stood frozen, its glowing blue eyes fixed on the small, worn-out notebook it had been programmed to write a single | |
| Write a one-sentence story about a robot. | top_k=40 | As the last sunlight faded from the desolate wasteland, a lone robot named Axiom stood watch, its systems humming softly as it waited for the signal that would activate its greatest design: the | |

Reading it: top_k=1 collapses choice to the single likeliest token (like T=0 for that step);
large top_p/top_k at T=0.8 admits rarer tokens — more variety, more chance of drift.
