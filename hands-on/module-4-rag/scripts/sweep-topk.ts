#!/usr/bin/env node
import { estimateTokens } from "../src/ingest/chunking.js";
import { chunkMatchesSnippet, loadEvalQuestions } from "../src/eval/metrics.js";
import { denseRetrieve } from "../src/rag/retrieve.js";
import { evalPath, writeResult } from "./_shared.js";

/**
 * D36: top-k sweep (3/5/8/12) on the full set against the ingested Chroma
 * collection. Recall rises with k, but so does prompt size — both are
 * reported so the pick is about answer quality, not just recall.
 */
async function main(): Promise<void> {
  const answerable = (await loadEvalQuestions(evalPath)).filter((q) => q.expectedSnippet);
  const ks = [3, 5, 8, 12];
  const hitCounts = new Map(ks.map((k) => [k, 0]));
  const tokenTotals = new Map(ks.map((k) => [k, 0]));

  for (const q of answerable) {
    const hits = await denseRetrieve(q.question, { topK: 12 });
    for (const k of ks) {
      const slice = hits.slice(0, k);
      if (slice.some((h) => chunkMatchesSnippet(h.text, q.expectedSnippet!))) {
        hitCounts.set(k, (hitCounts.get(k) ?? 0) + 1);
      }
      tokenTotals.set(k, (tokenTotals.get(k) ?? 0) + slice.reduce((a, h) => a + estimateTokens(h.text), 0));
    }
  }

  const lines = [
    "# D36 — top-k sweep (dense retrieval, full set)",
    "",
    "| k | Recall@k | Avg context tokens |",
    "|---|----------|--------------------|",
    ...ks.map(
      (k) =>
        `| ${k} | ${((hitCounts.get(k) ?? 0) / answerable.length).toFixed(3)} | ${Math.round((tokenTotals.get(k) ?? 0) / answerable.length)} |`,
    ),
    "",
    "Pick the smallest k whose recall is within ~2 points of the best; larger k mainly buys prompt tokens and mid-context dilution.",
    "",
  ];
  await writeResult("topk-sweep.md", lines.join("\n"));
  for (const k of ks) {
    process.stdout.write(
      `k=${k} recall=${((hitCounts.get(k) ?? 0) / answerable.length).toFixed(3)} avgTokens=${Math.round((tokenTotals.get(k) ?? 0) / answerable.length)}\n`,
    );
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
