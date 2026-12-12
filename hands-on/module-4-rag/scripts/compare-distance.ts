#!/usr/bin/env node
import { deleteCollectionByName, ensureCollection, queryTop, upsert } from "../src/ingest/chroma.js";
import { chunkLoadedDocs } from "../src/ingest/chunking.js";
import { embedChunks, embedQuery } from "../src/ingest/embeddings.js";
import { loadDocument } from "../src/ingest/loaders.js";
import { evaluateRetrieval, loadEvalQuestions } from "../src/eval/metrics.js";
import { defaultCorpusFiles, embeddingCache, evalPath, writeResult } from "./_shared.js";

/**
 * D37: same vectors, two collections — Chroma default l2 vs explicit cosine.
 * Proves the creation-time space choice changes ranking, then cleans up.
 */
async function main(): Promise<void> {
  const files = await defaultCorpusFiles();
  const docs = (await Promise.all(files.map((f) => loadDocument(f)))).flat();
  const chunks = chunkLoadedDocs(docs, "recursive", 512);
  const cache = embeddingCache();
  await cache.load();
  const { vectors } = await embedChunks(chunks, { cache });
  const seed = await loadEvalQuestions(evalPath, "seed");
  const names = { l2: "corpus_l2_test", cosine: "corpus_cos_test" } as const;

  const rows: { space: string; recall8: number; mrr: number; firstId: string }[] = [];
  for (const space of ["l2", "cosine"] as const) {
    await deleteCollectionByName(names[space]);
    const collection = await ensureCollection(names[space], space);
    for (let start = 0; start < chunks.length; start += 64) {
      const batch = chunks.slice(start, start + 64);
      await upsert(collection.id, {
        ids: batch.map((c) => c.id),
        documents: batch.map((c) => c.text),
        embeddings: vectors.slice(start, start + 64),
        metadatas: batch.map((c) => ({ ...c.metadata })),
      });
    }
    const summary = await evaluateRetrieval(
      seed,
      async (question, k) => {
        const qv = await embedQuery(question);
        const hits = await queryTop(collection.id, qv, k);
        return hits.map((h) => ({ text: h.document }));
      },
      [8],
    );
    const firstQ = seed[0]!;
    const firstHits = await queryTop(collection.id, await embedQuery(firstQ.question), 3);
    rows.push({ space, recall8: summary.recallAt[8] ?? 0, mrr: summary.mrr, firstId: firstHits[0]?.id ?? "" });
    process.stdout.write(
      `${space}: recall@8=${(summary.recallAt[8] ?? 0).toFixed(3)} mrr=${summary.mrr.toFixed(3)} top1ForSeed01=${firstHits[0]?.id ?? ""}\n`,
    );
    await deleteCollectionByName(names[space]);
  }

  const lines = [
    "# D37 — l2 vs cosine collection space (seed set, same vectors)",
    "",
    "| Space | Recall@8 | MRR | Top-1 for seed-01 |",
    "|-------|----------|-----|-------------------|",
    ...rows.map((r) => `| ${r.space} | ${r.recall8.toFixed(3)} | ${r.mrr.toFixed(3)} | ${r.firstId} |`),
    "",
    "Chroma's default space is squared L2; this track creates collections with explicit `cosine`. Test collections were deleted after the run.",
    "",
  ];
  await writeResult("distance-compare.md", lines.join("\n"));
  process.stdout.write("Wrote results/distance-compare.md (test collections deleted)\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
