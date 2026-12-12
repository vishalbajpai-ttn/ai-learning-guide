#!/usr/bin/env node
import { chunkLoadedDocs, chunkStats, type ChunkStrategy } from "../src/ingest/chunking.js";
import { embedChunks, embedQuery } from "../src/ingest/embeddings.js";
import { loadDocument } from "../src/ingest/loaders.js";
import { embedBatch } from "../src/llm/ollama.js";
import { evaluateRetrieval, loadEvalQuestions } from "../src/eval/metrics.js";
import { defaultCorpusFiles, embeddingCache, evalPath, writeResult } from "./_shared.js";

/**
 * D35: fixed vs recursive chunking, chosen on the seed set — recall@8 with
 * in-memory cosine search over the embedded chunks (no Chroma needed).
 */
function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

async function main(): Promise<void> {
  const files = await defaultCorpusFiles();
  const docs = (await Promise.all(files.map((f) => loadDocument(f)))).flat();
  const seed = await loadEvalQuestions(evalPath, "seed");
  const cache = embeddingCache();
  await cache.load();

  const rows: { strategy: ChunkStrategy; chunks: number; avgTokens: number; recall8: number; mrr: number }[] = [];
  for (const strategy of ["fixed", "recursive"] as ChunkStrategy[]) {
    const chunks = chunkLoadedDocs(docs, strategy, 512);
    const { vectors } = await embedChunks(chunks, { cache, embedFn: embedBatch });
    const summary = await evaluateRetrieval(
      seed,
      async (question, k) => {
        const qv = await embedQuery(question);
        return chunks
          .map((c, i) => ({ text: c.text, score: cosine(qv, vectors[i]!) }))
          .sort((x, y) => y.score - x.score)
          .slice(0, k);
      },
      [8],
    );
    const stats = chunkStats(chunks);
    rows.push({ strategy, chunks: stats.count, avgTokens: stats.avgTokens, recall8: summary.recallAt[8] ?? 0, mrr: summary.mrr });
    process.stdout.write(
      `${strategy}: chunks=${stats.count} avgTokens=${stats.avgTokens} recall@8=${(summary.recallAt[8] ?? 0).toFixed(3)} mrr=${summary.mrr.toFixed(3)}\n`,
    );
  }

  // Tie-break: recursive. With small sections both strategies produce the
  // same chunks; recursive preserves paragraph boundaries on larger docs.
  const winner =
    rows.find((r) => r.strategy === "recursive" && r.recall8 === Math.max(...rows.map((x) => x.recall8))) ??
    rows.reduce((best, r) => (r.recall8 > best.recall8 || (r.recall8 === best.recall8 && r.mrr > best.mrr) ? r : best));
  const lines = [
    "# D35 — chunking comparison on seed set (recall@8, in-memory cosine)",
    "",
    "| Strategy | Chunks | Avg tokens | Recall@8 | MRR |",
    "|----------|--------|------------|----------|-----|",
    ...rows.map((r) => `| ${r.strategy} | ${r.chunks} | ${r.avgTokens} | ${r.recall8.toFixed(3)} | ${r.mrr.toFixed(3)} |`),
    "",
    `**Pick: \`${winner.strategy}\`** (higher recall@8, then MRR; ties go to recursive, the default in \`npm run ingest\`, because it preserves paragraph boundaries on larger documents).`,
    "",
  ];
  await writeResult("chunking-compare.md", lines.join("\n"));
  process.stdout.write(`Wrote results/chunking-compare.md — pick: ${winner.strategy}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
